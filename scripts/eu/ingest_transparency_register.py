#!/usr/bin/env python3
"""Ingest EU Transparency Register organisations (June 2026 XML) & EP accredited passes into out/eu-lobbying.json.

Sources:
  - Organisations in Transparency Register (2026-06-30 XML, data.europa.eu, CC BY 4.0)
  - Accredited persons for access to the European Parliament (XML, transparency-register.europa.eu)

Methodological & privacy rules:
  - Stream-parsed with XML 1.1 control-character sanitization so Python stdlib Expat parses cleanly.
  - Strictly aggregate/organisation level: ZERO street addresses, postcodes, phone numbers, or
    individual accredited lobbyist names are ever stored or emitted.
  - Lobbying spend brackets (`costs` for companies/associations, `totalAnnualRevenue` for
    consultancies/law firms) stay separate from `totalBudget` declared by NGOs/think tanks/universities,
    and cost intervals keep explicit `cost_min_eur` and `cost_mid_eur` bounds.
"""

from __future__ import annotations

import hashlib
import io
import json
import re
import unicodedata
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import urlparse

import requests

REPO = Path(__file__).resolve().parents[2]
PROBE = REPO / ".eu-probe"
OUT = REPO / "out" / "eu-lobbying.json"

TR_ORGS_URL = "https://data.europa.eu/data-management/store/api/data/sg/01M323JV693WY8VP2989DA0ZR2"
TR_ACC_URL = "https://transparency-register.europa.eu/odplastaccreditedxml_en"
TR_ORGS_FILE = PROBE / "tr_organisations_2026_jun.xml"
TR_ACC_FILE = PROBE / "tr_accredited_persons.xml"
TR_ORG_DETAIL_BASE = "https://transparency-register.europa.eu/searchregister-or-update/organisation-detail_en?id="

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"}
BAD_REF = re.compile(rb"&#(?:0|[1-8]|1[12]|1[4-9]|2\d|3[01]|x0*[0-8bBcCeEfF]|x1[0-9a-fA-F]);")

EMPTY_CHAN = {
    "", "none", "n/a", "na", "-", "no", "not applicable", "nil",
    "non applicable", "geen", "aucun", "aucune", "keine", "ninguno", "nessuno", "/",
}

CAMP_ORDER = [
    "Business & Corporate",
    "NGOs & Civic",
    "Consultancies & Law",
    "Trade Unions",
    "Think Tanks & Academia",
    "Public, Faith & Other",
]

POLICY_BATTLEGROUNDS = [
    {
        "id": "green_deal",
        "label": "Green Deal & Climate (Fit for 55 / ETS / CBAM)",
        "label_nl": "Green Deal & Klimaat (Fit for 55 / ETS / CBAM)",
        "keywords_summary": "Green Deal, Fit for 55, ETS, CBAM, Clean Industrial Deal, Climate Law",
        "oeil_url": "https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2021/0211(COD)",
        "rx": re.compile(r"green deal|fit for 55|\bets\b|cbam|climate law|net[- ]zero|carbon border|clean industrial deal|2040 climate", re.I),
    },
    {
        "id": "digital_ai",
        "label": "Digital & AI Regulation (AI Act / DSA / DMA / Data)",
        "label_nl": "Digitaal & AI-regulering (AI Act / DSA / DMA / Data)",
        "keywords_summary": "AI Act, DSA, DMA, GDPR, Data Act, Cyber Resilience Act",
        "oeil_url": "https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2021/0106(COD)",
        "rx": re.compile(r"\bai act\b|artificial intelligence|\bdsa\b|digital services act|\bdma\b|digital markets act|\bgdpr\b|data act|cyber resilience|\bcybersecurity\b|digital decade", re.I),
    },
    {
        "id": "csrd_omnibus",
        "label": "Sustainability Reporting & Simplification (CSRD / CSDDD / Omnibus)",
        "label_nl": "Duurzaamheidsrapportage & Omnibus (CSRD / CSDDD)",
        "keywords_summary": "CSRD, CSDDD, Due Diligence, Omnibus, Taxonomy Regulation",
        "oeil_url": "https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2022/0051(COD)",
        "rx": re.compile(r"\bcsrd\b|\bcsddd\b|due diligence|sustainability reporting|omnibus|taxonomy regulation|simplification package", re.I),
    },
    {
        "id": "mff_industrial",
        "label": "EU Budget & Industrial Policy (MFF 2028–2034 / FP10 / Competitiveness)",
        "label_nl": "EU-begroting & Industriebeleid (MFK 2028–2034 / FP10)",
        "keywords_summary": "MFF, Horizon Europe, FP10, Competitiveness Fund, State Aid, Draghi",
        "oeil_url": "https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2023/0081(COD)",
        "rx": re.compile(r"\bmff\b|multiannual financial framework|horizon europe|\bfp10\b|competitiveness fund|nextgenerationeu|\brrf\b|state aid|single market strategy|draghi", re.I),
    },
    {
        "id": "health_pharma",
        "label": "Health, Pharma & Chemicals (Pharma Package / EHDS / REACH)",
        "label_nl": "Gezondheid, Farma & Chemie (Pharma Package / EHDS / REACH)",
        "keywords_summary": "Pharma Package, EHDS, REACH, PFAS, Critical Medicines",
        "oeil_url": "https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2023/0131(COD)",
        "rx": re.compile(r"pharmaceutical|pharma package|\behds\b|european health data|\breach\b|\bpfas\b|critical medicines|medical device|tobacco|beating cancer", re.I),
    },
    {
        "id": "energy",
        "label": "Energy & Transition (RED III / Electricity / Hydrogen / Nuclear)",
        "label_nl": "Energie & Transitie (RED III / Elektriciteit / Waterstof / Kernenergie)",
        "keywords_summary": "RED III, Electricity Market, REPowerEU, Hydrogen, Nuclear, EPBD",
        "oeil_url": "https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2021/0218(COD)",
        "rx": re.compile(r"renewable energy directive|\bred\s*iii\b|electricity market|repowereu|hydrogen|nuclear|epbd|energy performance of buildings|methane|energy efficiency", re.I),
    },
    {
        "id": "agri_nature",
        "label": "Agriculture, Food & Nature (CAP / Farm to Fork / EUDR)",
        "label_nl": "Landbouw, Voedsel & Natuur (GLB / Farm to Fork / EUDR)",
        "keywords_summary": "CAP, Farm to Fork, Nature Restoration, EUDR, Pesticides, Biodiversity",
        "oeil_url": "https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2022/0195(COD)",
        "rx": re.compile(r"\bcap\b|common agricultural policy|farm to fork|nature restoration|deforestation|\beudr\b|pesticide|new genomic|\bngt\b|biodiversity", re.I),
    },
    {
        "id": "finance_cmu",
        "label": "Finance & Capital Markets (CMU / SIU / Basel / AML)",
        "label_nl": "Financiën & Kapitaalmarkten (CMU / SIU / Bazel / AML)",
        "keywords_summary": "Capital Markets Union, SIU, Basel/CRR, MiFID, Digital Euro, AML",
        "oeil_url": "https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2021/0342(COD)",
        "rx": re.compile(r"capital markets union|savings and investments union|\bbasel\b|\bcrr\b|\bcrd\b|mifid|solvency|digital euro|psd3|retail investment|anti-money laundering|\baml\b|sustainable finance", re.I),
    },
    {
        "id": "transport",
        "label": "Transport & Mobility (CO₂ Vehicles / Aviation / Rail / TEN-T)",
        "label_nl": "Transport & Mobiliteit (CO₂-normen / Luchtvaart / Spoor / TEN-T)",
        "keywords_summary": "Vehicle CO₂, Euro 7, ReFuelEU, FuelEU, TEN-T, Aviation, Rail",
        "oeil_url": "https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2021/0420(COD)",
        "rx": re.compile(r"co2.*vehicle|euro\s*7|automotive|refueleu|fueleu|ten-t|single european sky|aviation|maritime|rail|alternative fuels|\bafir\b", re.I),
    },
    {
        "id": "trade_geopolitics",
        "label": "Trade & Economic Security (Mercosur / WTO / Raw Materials)",
        "label_nl": "Handel & Economische Veiligheid (Mercosur / WTO / Grondstoffen)",
        "keywords_summary": "Mercosur, Trade Agreements, WTO, Foreign Subsidies, Critical Raw Materials",
        "oeil_url": "https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2023/0079(COD)",
        "rx": re.compile(r"mercosur|trade agreement|\bwto\b|economic security|foreign subsidies|export control|critical raw materials|customs reform|anti-coercion", re.I),
    },
    {
        "id": "defence_migration",
        "label": "Security, Defence & Migration (EDF / EDIP / Asylum Pact)",
        "label_nl": "Veiligheid, Defensie & Migratie (EDF / EDIP / Asielpact)",
        "keywords_summary": "European Defence Fund, EDIP, Readiness 2030, Migration Pact, Schengen",
        "oeil_url": "https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2024/0061(COD)",
        "rx": re.compile(r"european defence|defence fund|\bedip\b|readiness 2030|asylum|migration pact|schengen|border management|frontex|csam|child sexual abuse", re.I),
    },
    {
        "id": "labour_social",
        "label": "Labour & Social Rights (Minimum Wage / Platform Work / Equality)",
        "label_nl": "Arbeid & Sociale Rechten (Minimumloon / Platformwerk / Gelijkheid)",
        "keywords_summary": "Minimum Wage, Platform Work, Collective Bargaining, Pay Transparency",
        "oeil_url": "https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2021/0414(COD)",
        "rx": re.compile(r"minimum wage|platform work|collective bargaining|social rights|pay transparency|working conditions|just transition|european works council", re.I),
    },
    {
        "id": "csam_encryption",
        "label": "CSAM, Encryption & Online Safety (COM(2022) 209 / Chat Control)",
        "label_nl": "CSAM, Encryptie & Online Veiligheid (COM(2022) 209 / Chat Control)",
        "keywords_summary": "COM(2022) 209, 2022/0155(COD), CSAM, CSAR, End-to-End Encryption, Age Verification",
        "oeil_url": "https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2022/0155(COD)",
        "match_goals": True,
        "rx": re.compile(r"\bcsam\b|\bcsar\b|child sexual abuse|chat control|2022/0155|com\(?2022\)?\s*209|end-to-end encryption|client[- ]side scanning|encryption|age verification", re.I),
    },
]

CODEX_EURLEX_URL = "https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:52022PC0209"
CHILD_SAFETY_RX = re.compile(
    r"missing children|sexually exploited children|children['’]s (?:needs and )?rights|rights of the child|"
    r"child online|safer digital world for children|protecting children|child protection|child sexual abuse|"
    r"online sexual|combat.*child sexual|defend children|ecpat|child helpline",
    re.I,
)
DIGITAL_RIGHTS_RX = re.compile(
    r"digital rights|privacy|mass surveillance|free knowledge|data protection|eprivacy|internet health|"
    r"open internet|freedom of expression|cryptograph|end-to-end encryption|bars and law societies",
    re.I,
)

APPF_TR_NEEDLES = {
    "WMCES": ("wilfried martens",),
    "FEPS": ("foundation for european progressive studies",),
    "ELF": ("european liberal forum",),
    "IED": ("institute of european democrats",),
    "GEF": ("green european foundation",),
    "Coppieters": ("coppieters foundation",),
    "PfE": ("patriots for europe foundation", "identity and democracy foundation"),
    "ND": ("new direction",),
    "TE": ("transform! europe", "transform europe"),
    "Sallux": ("sallux",),
}


def clip(text: str | None, limit: int = 180) -> str | None:
    s = " ".join((text or "").split())
    if not s:
        return None
    if len(s) <= limit:
        return s
    return s[: max(1, limit - 1)].rstrip(" ,;:-") + "…"


def tr_org_url(oid: str) -> str:
    return f"{TR_ORG_DETAIL_BASE}{oid}"


def normalize_website_url(raw: str | None) -> str | None:
    """Normalize a TR <webSiteURL> to http(s)://... or return None if empty or unsafe."""
    if not raw:
        return None
    s = " ".join(raw.split()).strip()
    if not s or s.lower() in ("none", "n/a", "na", "-", "no", "nil", "http://", "https://", "http://none", "https://none"):
        return None
    if " " in s:
        first = s.split()[0]
        if "://" not in first and not re.match(r"^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:/.*)?$", first):
            return None
        s = first
    if "@" in s.split("/")[0]:
        return None
    if "://" not in s:
        if re.match(r"^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:/.*)?$", s):
            s = "https://" + s
        else:
            return None
    if any(c in s for c in ('"', "'", "<", ">", "\\")):
        return None
    p = urlparse(s)
    scheme = p.scheme.lower()
    if scheme not in ("http", "https") or not p.netloc or "." not in p.netloc:
        return None
    return f"{scheme}://{p.netloc}{p.path or ''}{('?' + p.query) if p.query else ''}"


def norm_org_name(name: str | None) -> str:
    """Exact-normalised organisation name key for cross-dataset TR lookup."""
    s = unicodedata.normalize("NFKD", name or "").encode("ascii", "ignore").decode("ascii").lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def is_nonempty_channel(text: str | None) -> bool:
    s = " ".join((text or "").split())
    if len(s) <= 3:
        return False
    return s.lower() not in EMPTY_CHAN


def camp_of(cat: str) -> str:
    if cat in ("Companies & groups", "Trade and business associations"):
        return "Business & Corporate"
    if cat == "Non-governmental organisations, platforms and networks and similar":
        return "NGOs & Civic"
    if cat in ("Professional consultancies", "Law firms", "Self-employed individuals"):
        return "Consultancies & Law"
    if cat == "Trade unions and professional associations":
        return "Trade Unions"
    if cat in ("Think tanks and research institutions", "Academic institutions"):
        return "Think Tanks & Academia"
    return "Public, Faith & Other"


def interest_short_key(ir: str) -> str:
    low = (ir or "").lower()
    if "does not represent commercial" in low:
        return "non_commercial"
    if "advances interests of their clients" in low:
        return "client_advocacy"
    return "commercial_member"


def classify_tt_focus(name: str, ir: str, goals: str, leg: str) -> str:
    """Deterministically bucket Category IV think tanks by primary self-declared mission."""
    mission = f"{name} {goals}".lower()
    full_blob = f"{mission} {leg.lower()}"
    if any(k in mission for k in (
        "political foundation", "political party", "martens", "progressive studies",
        "liberal forum", "green european foundation", "new direction", "transform! europe",
        "coppieters", "sallux", "patriots for europe", "adenauer", "ebert", "naudmann",
        "naumann", "luxemburg", "seidel", "böll",
    )):
        return "Political / Party Foundation"
    for target in (mission, full_blob):
        if any(k in target for k in ("climate", "green deal", "energy", "decarbon", "renewable", "hydrogen", "sustainability", "circular economy", "biodiversity")):
            return "Climate & Energy Policy"
        if any(k in target for k in ("foreign", "security", "defence", "defense", "geopolit", "transatlantic", "nato", "international affairs", "global governance", "migration")):
            return "Foreign Policy & Security"
        if any(k in target for k in ("artificial intelligence", "digital", "cyber", "open source", "data act", "platform", "telecom", "semiconductor", "quantum", "media policy")):
            return "Digital, Tech & Media Policy"
        if any(k in target for k in ("macroeconom", "capital markets", "single market", "competitiveness", "better regulation", "fiscal", "taxation", "trade", "economic policy", "monetary")):
            return "Economic & Regulatory Policy"
        if any(k in target for k in ("democracy", "human rights", "rule of law", "citizens", "civil society", "populism", "electoral", "transparency", "constitutional", "social rights", "equality")):
            return "Democracy, Rights & Governance"
        if any(k in target for k in ("horizon europe", "fp10", "r&d", "applied research", "innovation", "scientific", "engineering", "aerospace", "medical", "health", "agricultural", "forest")):
            return "Applied Science & Public R&D"
    if ir == "Promotes their own interests or the collective interests of their members":
        return "Sectoral / Member-Interest Institute"
    return "General / Multi-Policy Research"


class CleanXmlStream(io.RawIOBase):
    """Downgrade XML 1.1 declaration to 1.0 and blank XML 1.0-disallowed control char refs."""

    def __init__(self, path: Path) -> None:
        self.f = path.open("rb")
        self.first = True

    def read(self, n: int = -1) -> bytes:
        chunk = self.f.read(n if n and n > 0 else 262144)
        if not chunk:
            return b""
        if self.first:
            chunk = chunk.replace(b"version='1.1'", b"version='1.0'").replace(b'version="1.1"', b'version="1.0"')
            self.first = False
        return BAD_REF.sub(b" ", chunk)

    def close(self) -> None:
        self.f.close()


def local(tag: str) -> str:
    return tag.split("}", 1)[-1]


def ensure_file(dest: Path, url: str) -> str:
    PROBE.mkdir(parents=True, exist_ok=True)
    if not dest.exists():
        with requests.get(url, headers=UA, stream=True, timeout=90) as r:
            r.raise_for_status()
            with dest.open("wb") as f:
                for chunk in r.iter_content(262144):
                    if chunk:
                        f.write(chunk)
    h = hashlib.sha256()
    with dest.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def num_val(text: str | None) -> float | None:
    if not text:
        return None
    s = text.strip().replace(",", "")
    if not s:
        return None
    try:
        return float(s)
    except ValueError:
        return None


def parse_range(elem: ET.Element | None) -> tuple[float | None, float | None, float | None]:
    """Return (min_eur, max_eur, mid_eur) from a CostRange element."""
    if elem is None:
        return None, None, None
    cmin = cmax = cab = None
    for ch in elem.iter():
        lt = local(ch.tag)
        if lt == "min":
            cmin = num_val(ch.text)
        elif lt == "max":
            cmax = num_val(ch.text)
        elif lt == "absoluteCost":
            cab = num_val(ch.text)
    if cab is not None:
        return cab, cab, cab
    if cmin is not None and cmax is not None:
        return cmin, cmax, round((cmin + cmax) / 2.0, 2)
    if cmax is not None:
        return 0.0, cmax, round(cmax / 2.0, 2)
    if cmin is not None:
        return cmin, None, cmin
    return None, None, None


def parse_accredited(path: Path) -> tuple[str, int, Counter]:
    """Count active EP accredited badges per organisation ID without storing person names."""
    export_date = ""
    total = 0
    per_org: Counter = Counter()
    with CleanXmlStream(path) as fh:
        for _ev, elem in ET.iterparse(fh, events=("end",)):
            lt = local(elem.tag)
            if lt == "exportDate" and not export_date:
                export_date = (elem.text or "").strip()
            elif lt == "accreditedPerson":
                total += 1
                org_id = ""
                for ch in elem:
                    if local(ch.tag) == "orgIdentificationCode":
                        org_id = (ch.text or "").strip()
                        break
                if org_id:
                    per_org[org_id] += 1
                elem.clear()
    return export_date, total, per_org


def main() -> int:
    orgs_sha = ensure_file(TR_ORGS_FILE, TR_ORGS_URL)
    acc_sha = ensure_file(TR_ACC_FILE, TR_ACC_URL)
    acc_export_date, total_passes, passes_by_org = parse_accredited(TR_ACC_FILE)

    org_export_date = ""
    total_orgs = 0
    total_fte = 0.0
    cost_min_sum = 0.0
    cost_mid_sum = 0.0
    ngo_budget_sum = 0.0
    eu_grants_sum = 0.0
    orgs_with_eu_grants = 0
    orgs_with_passes = 0
    grant_outliers = []

    by_cat = defaultdict(lambda: {
        "category": "", "organisations": 0, "fte": 0.0, "ep_passes": 0,
        "cost_min_eur": 0.0, "cost_mid_eur": 0.0, "declared_budget_eur": 0.0, "eu_grants_eur": 0.0,
    })
    by_country = defaultdict(lambda: {
        "country": "", "organisations": 0, "ep_passes": 0, "cost_min_eur": 0.0, "cost_mid_eur": 0.0,
    })
    by_interest: Counter = Counter()
    by_ir = defaultdict(lambda: {
        "interest_represented": "", "short_key": "", "organisations": 0, "fte": 0.0,
        "ep_passes": 0, "cost_min_eur": 0.0, "cost_mid_eur": 0.0, "declared_budget_eur": 0.0,
        "forums_orgs": 0, "intergroup_orgs": 0,
    })
    channels_camp = {
        camp: {
            "camp": camp, "organisations": 0, "fte": 0.0, "ep_passes": 0, "orgs_with_passes": 0,
            "cost_min_eur": 0.0, "cost_mid_eur": 0.0, "forums_orgs": 0, "intergroup_orgs": 0, "grants_orgs": 0,
        }
        for camp in CAMP_ORDER
    }
    bg_state = {
        bg["id"]: {
            "total_orgs": 0, "total_passes": 0, "total_fte": 0.0, "total_cost_mid_eur": 0.0,
            "by_camp": {c: {"camp": c, "orgs": 0, "fte": 0.0, "ep_passes": 0, "cost_mid_eur": 0.0, "forums_orgs": 0, "intergroup_orgs": 0} for c in CAMP_ORDER},
            "by_ir": {"commercial_member": 0, "non_commercial": 0, "client_advocacy": 0},
            "biz": [], "civic": [], "tt": [],
        }
        for bg in POLICY_BATTLEGROUNDS
    }

    all_spenders = []
    consultancies = []
    think_tanks = []
    codex_matches = []
    tr_name_index: dict[str, list] = {}
    tt_by_ir: Counter = Counter()
    tt_by_focus = defaultdict(lambda: {"policy_focus": "", "organisations": 0, "ep_passes": 0, "fte": 0.0, "eu_grants_eur": 0.0})
    affiliated_foundations_in_tr = {}
    tt_countries = defaultdict(lambda: {
        "country": "", "organisations": 0, "ep_passes": 0, "eu_grants_eur": 0.0, "declared_budget_eur": 0.0,
    })

    with CleanXmlStream(TR_ORGS_FILE) as fh:
        for _ev, elem in ET.iterparse(fh, events=("end",)):
            lt = local(elem.tag)
            if lt == "exportDate" and not org_export_date:
                org_export_date = (elem.text or "").strip()
                continue
            if lt != "interestRepresentative":
                continue

            total_orgs += 1
            oid = name = acronym = cat = city = country = ""
            ir = goals = leg = ig = forums = ""
            website_url = None
            fte = 0.0
            interests = []
            c_min = c_max = c_mid = None
            t_budget = None
            grants_eur = 0.0
            contributors = []

            for ch in elem:
                ct = local(ch.tag)
                if ct == "identificationCode":
                    oid = (ch.text or "").strip()
                elif ct == "name":
                    for sub in ch:
                        if local(sub.tag) == "originalName" and sub.text:
                            name = " ".join(sub.text.split())
                            break
                    if not name and ch.text:
                        name = " ".join(ch.text.split())
                elif ct == "acronym" and ch.text:
                    acronym = ch.text.strip()
                elif ct == "webSiteURL" and ch.text:
                    website_url = normalize_website_url(ch.text)
                elif ct == "registrationCategory" and ch.text:
                    cat = " ".join(ch.text.split())
                elif ct == "interestRepresented" and ch.text:
                    ir = " ".join(ch.text.split())
                elif ct == "goals" and ch.text:
                    goals = " ".join(ch.text.split())
                elif ct == "EULegislativeProposals" and ch.text:
                    leg = " ".join(ch.text.split())
                elif ct == "interOrUnofficalGroupings" and ch.text:
                    ig = " ".join(ch.text.split())
                elif ct == "EUSupportedForumsAndPlatforms" and ch.text:
                    forums = " ".join(ch.text.split())
                elif ct == "headOffice":
                    # Explicitly skip address, postCode, phone
                    for sub in ch:
                        st = local(sub.tag)
                        if st == "city" and sub.text:
                            city = " ".join(sub.text.split())
                        elif st == "country" and sub.text:
                            country = " ".join(sub.text.split())
                elif ct == "members":
                    for sub in ch:
                        if local(sub.tag) == "members":
                            fv = num_val(sub.text)
                            if fv is not None:
                                fte = round(fv, 2)
                            break
                elif ct == "interests":
                    for sub in ch:
                        if local(sub.tag) == "interest":
                            it_txt = ""
                            for gc in sub:
                                if local(gc.tag) == "name" and gc.text:
                                    it_txt = " ".join(gc.text.split())
                                    break
                            if not it_txt and sub.text:
                                it_txt = " ".join(sub.text.split())
                            if it_txt:
                                interests.append(it_txt)
                                by_interest[it_txt] += 1
                elif ct == "financialData":
                    for fch in ch:
                        if local(fch.tag) != "closedYear":
                            continue
                        for sub in fch:
                            st = local(sub.tag)
                            if st in ("costs", "totalAnnualRevenue"):
                                mn, mx, md = parse_range(sub)
                                if md is not None:
                                    c_min, c_max, c_mid = mn, mx, md
                            elif st == "totalBudget":
                                _, _, tb = parse_range(sub)
                                if tb is not None:
                                    t_budget = tb
                            elif st == "grants":
                                for g in sub:
                                    if local(g.tag) == "grant":
                                        for gc in g.iter():
                                            if local(gc.tag) == "absoluteCost":
                                                gv = num_val(gc.text)
                                                if gv:
                                                    grants_eur += gv
                            elif st == "contributions":
                                for cb in sub:
                                    if local(cb.tag) == "contributor":
                                        cname = ""
                                        camt = 0.0
                                        for csub in cb:
                                            cst = local(csub.tag)
                                            if cst == "name" and csub.text:
                                                cname = " ".join(csub.text.split())
                                            elif cst == "amount":
                                                for ac in csub.iter():
                                                    if local(ac.tag) == "absoluteCost":
                                                        av = num_val(ac.text)
                                                        if av:
                                                            camt = av
                                        if cname and camt > 0:
                                            contributors.append({"name": cname, "amount_eur": round(camt, 2)})

            ep_passes = passes_by_org.get(oid, 0)
            tr_url = tr_org_url(oid) if oid else None
            if oid and name:
                nk = norm_org_name(name)
                if nk and (nk not in tr_name_index or (website_url and not tr_name_index[nk][1])):
                    tr_name_index[nk] = [oid, website_url]
            if ep_passes > 0:
                orgs_with_passes += 1
            total_fte += fte
            if c_min is not None:
                cost_min_sum += c_min
            if c_mid is not None:
                cost_mid_sum += c_mid
            if t_budget is not None:
                ngo_budget_sum += t_budget
            if grants_eur > 0:
                eu_grants_sum += grants_eur
                orgs_with_eu_grants += 1
                if grants_eur >= 1_000_000_000:
                    grant_outliers.append({
                        "id": oid, "name": name, "category": cat, "country": country.title(),
                        "declared_grants_eur": round(grants_eur, 2),
                    })

            ca = by_cat[cat or "Unspecified"]
            ca["category"] = cat or "Unspecified"
            ca["organisations"] += 1
            ca["fte"] = round(ca["fte"] + fte, 1)
            ca["ep_passes"] += ep_passes
            ca["cost_min_eur"] = round(ca["cost_min_eur"] + (c_min or 0.0), 2)
            ca["cost_mid_eur"] = round(ca["cost_mid_eur"] + (c_mid or 0.0), 2)
            ca["declared_budget_eur"] = round(ca["declared_budget_eur"] + (t_budget or 0.0), 2)
            ca["eu_grants_eur"] = round(ca["eu_grants_eur"] + grants_eur, 2)

            ctry = (country or "UNKNOWN").title()
            if ctry == "Usa":
                ctry = "United States"
            elif ctry == "Uk":
                ctry = "United Kingdom"
            co = by_country[ctry]
            co["country"] = ctry
            co["organisations"] += 1
            co["ep_passes"] += ep_passes
            co["cost_min_eur"] = round(co["cost_min_eur"] + (c_min or 0.0), 2)
            co["cost_mid_eur"] = round(co["cost_mid_eur"] + (c_mid or 0.0), 2)

            ir_label = ir or "Unspecified"
            ir_key = interest_short_key(ir_label)
            has_forums = is_nonempty_channel(forums)
            has_ig = is_nonempty_channel(ig)
            ir_slot = by_ir[ir_label]
            ir_slot["interest_represented"] = ir_label
            ir_slot["short_key"] = ir_key
            ir_slot["organisations"] += 1
            ir_slot["fte"] = round(ir_slot["fte"] + fte, 1)
            ir_slot["ep_passes"] += ep_passes
            ir_slot["cost_min_eur"] = round(ir_slot["cost_min_eur"] + (c_min or 0.0), 2)
            ir_slot["cost_mid_eur"] = round(ir_slot["cost_mid_eur"] + (c_mid or 0.0), 2)
            ir_slot["declared_budget_eur"] = round(ir_slot["declared_budget_eur"] + (t_budget or 0.0), 2)
            if has_forums:
                ir_slot["forums_orgs"] += 1
            if has_ig:
                ir_slot["intergroup_orgs"] += 1

            camp = camp_of(cat)
            cc = channels_camp[camp]
            cc["organisations"] += 1
            cc["fte"] = round(cc["fte"] + fte, 1)
            cc["ep_passes"] += ep_passes
            if ep_passes > 0:
                cc["orgs_with_passes"] += 1
            cc["cost_min_eur"] = round(cc["cost_min_eur"] + (c_min or 0.0), 2)
            cc["cost_mid_eur"] = round(cc["cost_mid_eur"] + (c_mid or 0.0), 2)
            if has_forums:
                cc["forums_orgs"] += 1
            if has_ig:
                cc["intergroup_orgs"] += 1
            if grants_eur > 0:
                cc["grants_orgs"] += 1

            low_name = name.lower()
            for fam_abbr, needles in APPF_TR_NEEDLES.items():
                if fam_abbr not in affiliated_foundations_in_tr and any(nd in low_name for nd in needles):
                    affiliated_foundations_in_tr[fam_abbr] = {
                        "foundation_abbr": fam_abbr,
                        "tr_id": oid,
                        "tr_url": tr_url,
                        "website_url": website_url,
                        "tr_name": name,
                        "tr_category": cat,
                        "tr_ep_passes": ep_passes,
                        "tr_fte": fte,
                        "tr_has_forums": has_forums,
                        "tr_has_intergroups": has_ig,
                        "tr_interest_represented": ir_label,
                        "tr_goals": clip(goals, 260),
                        "tr_leg_excerpt": clip(leg, 200),
                    }

            if leg or goals:
                actor_snap = None
                for bg in POLICY_BATTLEGROUNDS:
                    hit = bool(leg and bg["rx"].search(leg)) or (bool(bg.get("match_goals")) and bool(goals and bg["rx"].search(goals)))
                    if not hit:
                        continue
                    bs = bg_state[bg["id"]]
                    bs["total_orgs"] += 1
                    bs["total_passes"] += ep_passes
                    bs["total_fte"] = round(bs["total_fte"] + fte, 1)
                    bs["total_cost_mid_eur"] = round(bs["total_cost_mid_eur"] + (c_mid or 0.0), 2)
                    bc = bs["by_camp"][camp]
                    bc["orgs"] += 1
                    bc["fte"] = round(bc["fte"] + fte, 1)
                    bc["ep_passes"] += ep_passes
                    bc["cost_mid_eur"] = round(bc["cost_mid_eur"] + (c_mid or 0.0), 2)
                    if has_forums:
                        bc["forums_orgs"] += 1
                    if has_ig:
                        bc["intergroup_orgs"] += 1
                    bs["by_ir"][ir_key] += 1

                    if bg["id"] == "csam_encryption":
                        codex_matches.append({
                            "id": oid,
                            "name": name,
                            "category": cat,
                            "country": ctry,
                            "ep_passes": ep_passes,
                            "fte": fte,
                            "cost_mid_eur": round(c_mid, 2) if c_mid is not None else None,
                            "interest_represented": ir_key,
                            "tr_url": tr_url,
                            "website_url": website_url,
                            "goals_excerpt": clip(goals, 200),
                            "leg_excerpt": clip(leg, 180),
                            "_goals_raw": goals,
                            "_leg_raw": leg,
                        })

                    # Keep only meaningful top examples per camp to cap payload size
                    if ep_passes > 0 or (c_mid or 0.0) >= 100_000 or camp == "Think Tanks & Academia":
                        if actor_snap is None:
                            actor_snap = {
                                "id": oid,
                                "name": name,
                                "category": cat,
                                "country": ctry,
                                "ep_passes": ep_passes,
                                "fte": fte,
                                "cost_mid_eur": round(c_mid, 2) if c_mid is not None else None,
                                "interest_represented": ir_key,
                                "tr_url": tr_url,
                                "website_url": website_url,
                                "goals_excerpt": clip(goals, 180),
                                "leg_excerpt": clip(leg, 150),
                            }
                        if camp == "Business & Corporate":
                            bs["biz"].append(actor_snap)
                        elif camp in ("NGOs & Civic", "Trade Unions"):
                            bs["civic"].append(actor_snap)
                        elif camp == "Think Tanks & Academia":
                            bs["tt"].append(actor_snap)

            if c_mid is not None and c_mid >= 200_000:
                all_spenders.append({
                    "id": oid,
                    "name": name,
                    "acronym": acronym or None,
                    "category": cat,
                    "country": ctry,
                    "city": city or None,
                    "cost_min_eur": round(c_min, 2) if c_min is not None else None,
                    "cost_max_eur": round(c_max, 2) if c_max is not None else None,
                    "cost_mid_eur": round(c_mid, 2),
                    "fte": fte,
                    "ep_passes": ep_passes,
                    "eu_grants_eur": round(grants_eur, 2),
                    "interest_represented": ir_key,
                    "has_forums": has_forums,
                    "has_intergroups": has_ig,
                    "tr_url": tr_url,
                    "website_url": website_url,
                    "goals_excerpt": clip(goals, 200),
                    "leg_excerpt": clip(leg, 160),
                    "interests": interests[:4],
                })

            if cat in ("Professional consultancies", "Law firms", "Self-employed individuals") and (c_mid or 0) > 0:
                consultancies.append({
                    "id": oid,
                    "name": name,
                    "acronym": acronym or None,
                    "category": cat,
                    "country": ctry,
                    "cost_min_eur": round(c_min, 2) if c_min is not None else None,
                    "cost_max_eur": round(c_max, 2) if c_max is not None else None,
                    "cost_mid_eur": round(c_mid, 2),
                    "fte": fte,
                    "ep_passes": ep_passes,
                    "interest_represented": ir_key,
                    "has_forums": has_forums,
                    "has_intergroups": has_ig,
                    "tr_url": tr_url,
                    "website_url": website_url,
                    "leg_excerpt": clip(leg, 140),
                })

            if cat == "Think tanks and research institutions":
                tc = tt_countries[ctry]
                tc["country"] = ctry
                tc["organisations"] += 1
                tc["ep_passes"] += ep_passes
                tc["eu_grants_eur"] = round(tc["eu_grants_eur"] + grants_eur, 2)
                tc["declared_budget_eur"] = round(tc["declared_budget_eur"] + (t_budget or 0.0), 2)
                tt_focus = classify_tt_focus(name, ir_label, goals, leg)
                tt_by_ir[ir_label] += 1
                tf = tt_by_focus[tt_focus]
                tf["policy_focus"] = tt_focus
                tf["organisations"] += 1
                tf["ep_passes"] += ep_passes
                tf["fte"] = round(tf["fte"] + fte, 1)
                tf["eu_grants_eur"] = round(tf["eu_grants_eur"] + grants_eur, 2)
                contributors.sort(key=lambda x: -x["amount_eur"])
                think_tanks.append({
                    "id": oid,
                    "name": name,
                    "acronym": acronym or None,
                    "country": ctry,
                    "city": city or None,
                    "cost_min_eur": round(c_min, 2) if c_min is not None else None,
                    "cost_max_eur": round(c_max, 2) if c_max is not None else None,
                    "cost_mid_eur": round(c_mid, 2) if c_mid is not None else None,
                    "declared_budget_eur": round(t_budget, 2) if t_budget is not None else None,
                    "eu_grants_eur": round(grants_eur, 2),
                    "fte": fte,
                    "ep_passes": ep_passes,
                    "interest_represented": ir_key,
                    "policy_focus": tt_focus,
                    "has_forums": has_forums,
                    "has_intergroups": has_ig,
                    "tr_url": tr_url,
                    "website_url": website_url,
                    "goals_excerpt": clip(goals, 210),
                    "leg_excerpt": clip(leg, 160),
                    "top_contributors": contributors[:5],
                    "interests": interests[:4],
                })

            elem.clear()

    all_spenders.sort(key=lambda x: (-(x["cost_min_eur"] or 0), -x["cost_mid_eur"], -x["ep_passes"], -x["fte"], x["name"]))
    consultancies.sort(key=lambda x: (-x["cost_mid_eur"], -x["ep_passes"], x["name"]))
    # Split Category IV Think tanks into policy-access ranking (EP passes & lobbying costs) and grants ranking
    think_tanks_by_access = sorted(
        think_tanks,
        key=lambda x: (-x["ep_passes"], -(x["cost_mid_eur"] or 0.0), -x["fte"], -x["eu_grants_eur"], x["name"]),
    )
    think_tanks_by_grants = sorted(
        think_tanks,
        key=lambda x: (-x["eu_grants_eur"], -(x["declared_budget_eur"] or 0.0), -x["ep_passes"], x["name"]),
    )
    seen_tt = set()
    think_tanks_merged = []
    for item in think_tanks_by_access[:25] + think_tanks_by_grants[:25]:
        if item["id"] not in seen_tt:
            seen_tt.add(item["id"])
            think_tanks_merged.append(item)

    grant_outliers.sort(key=lambda x: -x["declared_grants_eur"])
    top_outlier_sum = grant_outliers[0]["declared_grants_eur"] if grant_outliers and grant_outliers[0]["declared_grants_eur"] > 50_000_000_000 else 0.0

    tt_cat = by_cat.get("Think tanks and research institutions", {})
    channels_list = []
    for camp in CAMP_ORDER:
        c = channels_camp[camp]
        n = max(1, c["organisations"])
        channels_list.append({
            **c,
            "passes_per_100_orgs": round(100.0 * c["ep_passes"] / n, 1),
            "forums_pct": round(100.0 * c["forums_orgs"] / n, 1),
            "intergroup_pct": round(100.0 * c["intergroup_orgs"] / n, 1),
        })

    battlegrounds_out = []
    for bg in POLICY_BATTLEGROUNDS:
        bs = bg_state[bg["id"]]
        biz_top = sorted(bs["biz"], key=lambda x: (-(x["cost_mid_eur"] or 0.0), -x["ep_passes"], -x["fte"], x["name"]))[:4]
        civ_top = sorted(bs["civic"], key=lambda x: (-x["ep_passes"], -x["fte"], -(x["cost_mid_eur"] or 0.0), x["name"]))[:4]
        tt_top = sorted(bs["tt"], key=lambda x: (-x["ep_passes"], -x["fte"], x["name"]))[:4]
        battlegrounds_out.append({
            "id": bg["id"],
            "label": bg["label"],
            "label_nl": bg["label_nl"],
            "keywords_summary": bg["keywords_summary"],
            "oeil_url": bg["oeil_url"],
            "total_orgs": bs["total_orgs"],
            "total_passes": bs["total_passes"],
            "total_fte": bs["total_fte"],
            "total_cost_mid_eur": bs["total_cost_mid_eur"],
            "by_camp": [bs["by_camp"][c] for c in CAMP_ORDER],
            "by_interest_represented": bs["by_ir"],
            "top_business": biz_top,
            "top_civic_unions": civ_top,
            "top_think_tanks": tt_top,
        })
    battlegrounds_out.sort(key=lambda x: (-x["total_passes"], -x["total_orgs"]))

    codex_bg = next(b for b in battlegrounds_out if b["id"] == "csam_encryption")
    codex_sort_key = lambda x: (-x["ep_passes"], -(x["cost_mid_eur"] or 0.0), -x["fte"], x["name"])
    ngo_cat = "Non-governmental organisations, platforms and networks and similar"

    def strip_codex_raw(items: list[dict]) -> list[dict]:
        return [{k: v for k, v in item.items() if not k.startswith("_")} for item in items]

    all_child_safety = [
        r for r in codex_matches
        if r["category"] == ngo_cat and CHILD_SAFETY_RX.search(f"{r['name']} {r['_goals_raw']}")
    ]
    child_safety_ngos = sorted(all_child_safety, key=codex_sort_key)[:6]
    child_ids = {r["id"] for r in all_child_safety}
    digital_rights_privacy_ngos = sorted(
        [
            r for r in codex_matches
            if r["category"] == ngo_cat
            and r["id"] not in child_ids
            and DIGITAL_RIGHTS_RX.search(f"{r['name']} {r['_goals_raw']} {r['_leg_raw']}")
        ],
        key=codex_sort_key,
    )[:6]
    tech_telecom_industry = sorted(
        [r for r in codex_matches if r["category"] in ("Companies & groups", "Trade and business associations")],
        key=codex_sort_key,
    )[:8]
    think_tanks_research = sorted(
        [r for r in codex_matches if r["category"] in ("Think tanks and research institutions", "Academic institutions")],
        key=codex_sort_key,
    )[:6]

    codex_case_study = {
        "id": "csam_encryption",
        "reference": "2022/0155(COD)",
        "com_number": "COM(2022) 209",
        "title": "CSAM, Encryption & Online Safety (COM(2022) 209 / Chat Control)",
        "oeil_url": codex_bg["oeil_url"],
        "eurlex_url": CODEX_EURLEX_URL,
        "methodology_note": (
            "Actors are matched deterministically from self-declared EU Transparency Register "
            "<EULegislativeProposals> and <goals> entries; all excerpts are verbatim register quotes with zero inferred motives."
        ),
        "total_orgs": codex_bg["total_orgs"],
        "total_passes": codex_bg["total_passes"],
        "total_fte": codex_bg["total_fte"],
        "total_cost_mid_eur": codex_bg["total_cost_mid_eur"],
        "by_camp": codex_bg["by_camp"],
        "child_safety_ngos": strip_codex_raw(child_safety_ngos),
        "digital_rights_privacy_ngos": strip_codex_raw(digital_rights_privacy_ngos),
        "tech_telecom_industry": strip_codex_raw(tech_telecom_industry),
        "think_tanks_research": strip_codex_raw(think_tanks_research),
    }

    payload = {
        "generated_by": "scripts/eu/ingest_transparency_register.py",
        "sources": {
            "organisations": {
                "title": "EU Transparency Register organisations",
                "url": TR_ORGS_URL,
                "licence": "CC BY 4.0 (European Commission / data.europa.eu)",
                "export_date": org_export_date,
                "sha256": orgs_sha,
            },
            "accredited_persons": {
                "title": "Accredited persons for access to the European Parliament",
                "url": TR_ACC_URL,
                "licence": "CC BY 4.0 (Joint Transparency Register Secretariat)",
                "export_date": acc_export_date,
                "sha256": acc_sha,
            },
        },
        "privacy_note": "Organisation-level export only; street addresses, postcodes, phones, and individual lobbyist names are omitted.",
        "reporting_split_note": (
            "Organisations declaring 'Does not represent commercial interests' (5,065 of 17,424 registrants, including most NGOs and think tanks) "
            "report totalBudget rather than EU lobbying <costs>, so their commercial cost-bracket sum is EUR 0. "
            "EP accredited passes, FTE lobbyists, Commission Forum seats, and EP Intergroup participation provide the cross-camp comparison."
        ),
        "summary": {
            "total_organisations": total_orgs,
            "total_ep_passes": total_passes,
            "orgs_with_ep_passes": orgs_with_passes,
            "total_fte": round(total_fte, 1),
            "declared_cost_min_eur": round(cost_min_sum, 2),
            "declared_cost_mid_eur": round(cost_mid_sum, 2),
            "ngo_declared_budget_eur": round(ngo_budget_sum, 2),
            "orgs_declaring_eu_grants": orgs_with_eu_grants,
            "declared_eu_grants_eur": round(eu_grants_sum, 2),
            "declared_grants_excl_single_outlier_eur": round(eu_grants_sum - top_outlier_sum, 2),
            "grant_outliers": grant_outliers,
        },
        "by_category": sorted(by_cat.values(), key=lambda x: -x["organisations"]),
        "by_interest_represented": sorted(by_ir.values(), key=lambda x: -x["organisations"]),
        "channels_by_camp": channels_list,
        "policy_battlegrounds": battlegrounds_out,
        "codex_case_study": codex_case_study,
        "by_country": sorted(by_country.values(), key=lambda x: -x["organisations"])[:30],
        "by_policy_interest": [{"interest": k, "organisations": v} for k, v in by_interest.most_common(25)],
        "top_spenders": all_spenders[:40],
        "top_consultancies": consultancies[:25],
        "think_tanks": {
            "summary": {
                "organisations": tt_cat.get("organisations", 0),
                "fte": tt_cat.get("fte", 0.0),
                "ep_passes": tt_cat.get("ep_passes", 0),
                "cost_min_eur": tt_cat.get("cost_min_eur", 0.0),
                "cost_mid_eur": tt_cat.get("cost_mid_eur", 0.0),
                "declared_budget_eur": tt_cat.get("declared_budget_eur", 0.0),
                "eu_grants_eur": tt_cat.get("eu_grants_eur", 0.0),
                "orgs_with_eu_grants": sum(1 for t in think_tanks if t["eu_grants_eur"] > 0),
            },
            "by_interest_represented": [{"interest_represented": k, "short_key": interest_short_key(k), "organisations": v} for k, v in tt_by_ir.most_common()],
            "by_policy_focus": sorted(tt_by_focus.values(), key=lambda x: -x["organisations"]),
            "affiliated_foundations_in_tr": list(affiliated_foundations_in_tr.values()),
            "by_country": sorted(tt_countries.values(), key=lambda x: -x["organisations"])[:20],
            "top_by_access": think_tanks_by_access[:25],
            "top_by_grants": think_tanks_by_grants[:25],
            "top_organisations": think_tanks_merged,
        },
        "tr_name_index": tr_name_index,
    }
    OUT.write_text(json.dumps(payload, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    s = payload["summary"]
    tt = payload["think_tanks"]["summary"]
    print(f"wrote {OUT}: {s['total_organisations']} orgs, {s['total_ep_passes']} EP passes, "
          f"cost min EUR {s['declared_cost_min_eur']/1e6:,.1f}m / mid EUR {s['declared_cost_mid_eur']/1e6:,.1f}m, "
          f"grants EUR {s['declared_eu_grants_eur']/1e6:,.1f}m, {tt['organisations']} think tanks")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
