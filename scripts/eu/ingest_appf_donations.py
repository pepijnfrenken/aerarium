#!/usr/bin/env python3
"""Ingest APPF annual Contributions & Donations workbooks (2022-2026) into out/eu-party-donations.json.

Reads cached XLSX files from .eu-probe/appf/ (downloading only when missing) for:
  - Financial years 2022-2024: full annual summary totals (legal & natural contributions and donations)
    plus named legal-person donors and member-contributor lists per European political party and foundation.
  - Financial years 2025-2026: immediate disclosures of donations above EUR 12,000 as published by APPF.

Privacy rule:
  - For 2022-2024 per-entity sheets, only donors under "Donor (Legal Persons)" are extracted as named donors;
    natural-person donations remain aggregate totals only.
"""

from __future__ import annotations

import hashlib
import html as html_lib
import json
import re
from collections import defaultdict
from pathlib import Path

import openpyxl
import requests

REPO = Path(__file__).resolve().parents[2]
PROBE = REPO / ".eu-probe" / "appf"
OUT = REPO / "out" / "eu-party-donations.json"

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"}

APPF_SOURCES = [
    (2022, "parties", "annual", "2022_parties.xlsx",
     "https://www.appf.europa.eu/telastatic/cmsdata/297603/European%20Political%20Parties%20Contributions%20and%20Donations%202022_Redacted.xlsx"),
    (2022, "foundations", "annual", "2022_foundations.xlsx",
     "https://www.appf.europa.eu/telastatic/cmsdata/297602/European%20Political%20Foundations%20Contributions%20and%20Donations%202022_Redacted.xlsx"),
    (2023, "parties", "annual", "2023_parties.xlsx",
     "https://www.appf.europa.eu/telastatic/cmsdata/302877/2023%20PARTIES%20Contributions%20and%20Donations_redacted.xlsx"),
    (2023, "foundations", "annual", "2023_foundations.xlsx",
     "https://www.appf.europa.eu/telastatic/cmsdata/313027/2023_FOUNDATIONS_Contributions_and_Donations_redacted.xlsx"),
    (2024, "parties", "annual", "2024_parties.xlsx",
     "https://www.appf.europa.eu/telastatic/cmsdata/301299/2024%20PARTIES%20Contributions%20and%20Donations.xlsx"),
    (2024, "foundations", "annual", "2024_foundations.xlsx",
     "https://www.appf.europa.eu/telastatic/cmsdata/300387/2024%20FOUNDATIONS%20Contributions%20and%20Donations.xlsx"),
    (2025, "parties", "immediate", "2025_parties.xlsx",
     "https://www.appf.europa.eu/telastatic/cmsdata/307111/2025%20PARTIES%20Donations%20table%20as%20of%202026-05-28.xlsx"),
    (2025, "foundations", "immediate", "2025_foundations.xlsx",
     "https://www.appf.europa.eu/telastatic/cmsdata/307109/2025%20FOUNDATIONS%20Donations%20table%20as%20of%202026-05-28.xlsx"),
    (2026, "parties", "immediate", "2026_parties.xlsx",
     "https://www.appf.europa.eu/telastatic/cmsdata/311350/2026_PARTIES_Donations-table_2026-10-19.xlsx"),
    (2026, "foundations", "immediate", "2026_foundations.xlsx",
     "https://www.appf.europa.eu/telastatic/cmsdata/313120/2026_FOUNDATIONS_Donations_table_2026-11-13.xlsx"),
]

# Canonical party <-> foundation affiliations under Regulation 1141/2014
AFFILIATIONS = [
    {"party_abbr": "EPP", "party_name": "European People's Party", "foundation_abbr": "WMCES", "foundation_name": "Wilfried Martens Centre for European Studies"},
    {"party_abbr": "PES", "party_name": "Party of European Socialists", "foundation_abbr": "FEPS", "foundation_name": "Foundation for European Progressive Studies"},
    {"party_abbr": "ALDE", "party_name": "Alliance of Liberals and Democrats for Europe", "foundation_abbr": "ELF", "foundation_name": "European Liberal Forum"},
    {"party_abbr": "ECR", "party_name": "European Conservatives and Reformists Party", "foundation_abbr": "ND", "foundation_name": "New Direction - The Foundation for European Reform"},
    {"party_abbr": "EGP", "party_name": "European Green Party", "foundation_abbr": "GEF", "foundation_name": "Green European Foundation"},
    {"party_abbr": "Patriots.eu", "party_name": "Patriots.eu", "foundation_abbr": "PfE", "foundation_name": "Patriots for Europe Foundation"},
    {"party_abbr": "EL", "party_name": "Party of the European Left", "foundation_abbr": "TE", "foundation_name": "Transform Europe"},
    {"party_abbr": "EDP", "party_name": "European Democratic Party", "foundation_abbr": "IED", "foundation_name": "Institute of European Democrats"},
    {"party_abbr": "EFA", "party_name": "European Free Alliance", "foundation_abbr": "Coppieters", "foundation_name": "Coppieters Foundation"},
    {"party_abbr": "ECPP", "party_name": "European Christian Political Party", "foundation_abbr": "Sallux", "foundation_name": "Sallux"},
    {"party_abbr": "ELA", "party_name": "European Left Alliance for the People and the Planet", "foundation_abbr": "FEPS/For the People", "foundation_name": None},
    {"party_abbr": "ESN", "party_name": "Europe of Sovereign Nations", "foundation_abbr": None, "foundation_name": None},
]

ENTITY_ABBR_RULES = [
    ("european people", "EPP", "European People's Party"),
    ("socialists", "PES", "Party of European Socialists"),
    ("liberals and democrats", "ALDE", "Alliance of Liberals and Democrats for Europe"),
    ("european democratic party", "EDP", "European Democratic Party"),
    ("green party", "EGP", "European Green Party"),
    ("free alliance", "EFA", "European Free Alliance"),
    ("patriots.eu", "Patriots.eu", "Patriots.eu"),
    ("identité et démocratie parti", "Patriots.eu", "Patriots.eu (formerly IDP)"),
    ("european conservatives", "ECR", "European Conservatives and Reformists Party"),
    ("christian political", "ECPP", "European Christian Political Party"),
    ("european left alliance", "ELA", "European Left Alliance"),
    ("party of the european left", "EL", "Party of the European Left"),
    ("sovereign nations", "ESN", "Europe of Sovereign Nations"),
    ("martens", "WMCES", "Wilfried Martens Centre for European Studies"),
    ("progressive studies", "FEPS", "Foundation for European Progressive Studies"),
    ("liberal forum", "ELF", "European Liberal Forum"),
    ("european democrats", "IED", "Institute of European Democrats"),
    ("green european foundation", "GEF", "Green European Foundation"),
    ("coppieters", "Coppieters", "Coppieters Foundation"),
    ("patriots for europe foundation", "PfE", "Patriots for Europe Foundation"),
    ("identit", "PfE", "Patriots for Europe Foundation (formerly IDF)"),
    ("transform", "TE", "Transform Europe"),
    ("new direction", "ND", "New Direction - The Foundation for European Reform"),
    ("sallux", "Sallux", "Sallux"),
    ("for the people", "FtP", "For the People Foundation"),
    ("sovereignism", "Sovereignism", "Institute for Sovereignism"),
]

ABBR_ALIAS = {
    "ECRP": "ECR",
    "ECPM": "ECPP",
    "IDP": "Patriots.eu",
    "IDF": "PfE",
    "Coppetiers": "Coppieters",
    "SALLUX": "Sallux",
}


def canon_abbr(abbr: str, name: str = "") -> str:
    a = ABBR_ALIAS.get((abbr or "").strip(), (abbr or "").strip())
    if a:
        return a
    low = (name or "").lower()
    for needle, code, _ in ENTITY_ABBR_RULES:
        if needle in low:
            return code
    return (abbr or name or "UNKNOWN").strip()


def canon_from_header(text: str) -> tuple[str, str]:
    clean = re.sub(r"^[Øø\u2022\-\s\xa0]+", "", text or "").strip()
    low = clean.lower()
    for needle, code, cname in ENTITY_ABBR_RULES:
        if needle in low:
            return code, clean or cname
    return clean[:20], clean


def num(val) -> float:
    if val is None or val == "":
        return 0.0
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val).strip().replace("EUR", "").replace("€", "").replace(" ", "").replace(",", "")
    if not s or s == "-":
        return 0.0
    try:
        return float(s)
    except ValueError:
        return 0.0


def norm_donor(name: str) -> str:
    # Strip trailing registration numbers in parentheses to group repeated donor entities across years
    s = re.sub(r"\([^)]*\d+[^)]*\)", "", name or "")
    s = re.sub(r"\s+", " ", s).strip(" ,.-")
    return s


def donor_group_key(name: str) -> str:
    s = norm_donor(name).lower()
    s = re.sub(
        r"\b(?:bvba|bv/srl|srl|sprl|aisbl|asbl|vzw|stichting|nv|bv|sa|s\.a\.|sarl|s\.a\.r\.l\.?|s\.r\.l\.?|gmbh|e\.v\.|ag|inc\.?|ltd\.?|llc)\b",
        "",
        s,
    )
    s = re.sub(r"\s+", " ", s).strip(" ,.-")
    return s


REG_PARTIES_URL = "https://www.appf.europa.eu/en/parties-and-foundations/registered-parties"
REG_PARTIES_FILE = "registered_parties.html"

# Statutory EP political groups & hemicycle left-to-right seating (verified against EP & APPF)
POLITICAL_PROFILES = [
    {"party_abbr": "EL", "party_name": "Party of the European Left", "foundation_abbr": "TE",
     "ep_group_abbr": "The Left", "ep_group": "The Left in the European Parliament (GUE/NGL)", "spectrum_order": 1,
     "political_family": "Alternative & progressive Left"},
    {"party_abbr": "ELA", "party_name": "European Left Alliance for the People and the Planet", "foundation_abbr": None,
     "ep_group_abbr": "The Left", "ep_group": "The Left in the European Parliament (GUE/NGL)", "spectrum_order": 1,
     "political_family": "Green-left, eco-socialist & feminist"},
    {"party_abbr": "EGP", "party_name": "European Green Party", "foundation_abbr": "GEF",
     "ep_group_abbr": "Greens/EFA", "ep_group": "Group of the Greens/European Free Alliance", "spectrum_order": 2,
     "political_family": "Green / environmental & social transformation"},
    {"party_abbr": "EFA", "party_name": "European Free Alliance", "foundation_abbr": "Coppieters",
     "ep_group_abbr": "Greens/EFA", "ep_group": "Group of the Greens/European Free Alliance", "spectrum_order": 2,
     "political_family": "Regionalist / democratic self-determination"},
    {"party_abbr": "PES", "party_name": "Party of European Socialists", "foundation_abbr": "FEPS",
     "ep_group_abbr": "S&D", "ep_group": "Progressive Alliance of Socialists and Democrats", "spectrum_order": 3,
     "political_family": "Socialist & social democratic"},
    {"party_abbr": "ALDE", "party_name": "Alliance of Liberals and Democrats for Europe", "foundation_abbr": "ELF",
     "ep_group_abbr": "Renew", "ep_group": "Renew Europe Group", "spectrum_order": 4,
     "political_family": "Liberal / pro-European market & civil liberties"},
    {"party_abbr": "EDP", "party_name": "European Democratic Party", "foundation_abbr": "IED",
     "ep_group_abbr": "Renew", "ep_group": "Renew Europe Group", "spectrum_order": 4,
     "political_family": "Centrist / pro-European democratic"},
    {"party_abbr": "EPP", "party_name": "European People's Party", "foundation_abbr": "WMCES",
     "ep_group_abbr": "EPP", "ep_group": "Group of the European People's Party (Christian Democrats)", "spectrum_order": 5,
     "political_family": "Centre & centre-right / Christian democratic"},
    {"party_abbr": "ECR", "party_name": "European Conservatives and Reformists Party", "foundation_abbr": "ND",
     "ep_group_abbr": "ECR", "ep_group": "European Conservatives and Reformists Group", "spectrum_order": 6,
     "political_family": "Centre-right / national sovereignty & limited government"},
    {"party_abbr": "ECPP", "party_name": "European Christian Political Party", "foundation_abbr": "Sallux",
     "ep_group_abbr": "ECR", "ep_group": "European Conservatives and Reformists Group", "spectrum_order": 6,
     "political_family": "Christian political / social conservative"},
    {"party_abbr": "Patriots.eu", "party_name": "Patriots.eu", "foundation_abbr": "PfE",
     "ep_group_abbr": "PfE", "ep_group": "Patriots for Europe Group", "spectrum_order": 7,
     "political_family": "National sovereignist (Patriots for Europe group)"},
    {"party_abbr": "ESN", "party_name": "Europe of Sovereign Nations", "foundation_abbr": None,
     "ep_group_abbr": "ESN", "ep_group": "Europe of Sovereign Nations Group", "spectrum_order": 8,
     "political_family": "Sovereign nation states (ESN group)"},
]

PROGRAMME_NEEDLES = [
    ("EPP", ("the epp is the political family",)),
    ("PES", ("party of european socialists",)),
    ("ECR", ("the ecr party is dedicated",)),
    ("ALDE", ("our liberal vision is anchored", "european values are liberal values")),
    ("EDP", ("european democratic party (edp)",)),
    ("EGP", ("european green party stands",)),
    ("EFA", ("european free alliance (efa)",)),
    ("ESN", ("the esn party is committed",)),
    ("ELA", ("european left alliance for the people",)),
    ("EL", ("europeanleft.org/manifesto", "alternative and progressive left")),
    ("ECPP", ("european christian political party (ecpp)",)),
    ("Patriots.eu", ("patriots.eu",)),
]


def parse_appf_programmes(html_text: str) -> dict[str, str | None]:
    """Extract verbatim party summary programme quotes from the APPF registered-parties HTML."""
    clean_html = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", html_text, flags=re.S | re.I)
    paragraphs = [
        " ".join(html_lib.unescape(re.sub(r"<[^>]+>", " ", m.group(1))).split())
        for m in re.finditer(r"<p[^>]*>(.*?)</p>", clean_html, flags=re.S | re.I)
    ]
    quotes: dict[str, str | None] = {p["party_abbr"]: None for p in POLITICAL_PROFILES}
    for para in paragraphs:
        if len(para) < 40 or not para.startswith(('"', "“")):
            continue
        stripped = para.strip(' "“”„\'').rstrip(' "“”')
        low = stripped.lower()
        for abbr, needles in PROGRAMME_NEEDLES:
            if any(n in low for n in needles):
                quotes[abbr] = stripped
                break
    return quotes


def ensure_file(fn: str, url: str) -> tuple[Path, str]:
    PROBE.mkdir(parents=True, exist_ok=True)
    dest = PROBE / fn
    if not dest.exists():
        r = requests.get(url, headers=UA, timeout=30)
        r.raise_for_status()
        dest.write_bytes(r.content)
    return dest, hashlib.sha256(dest.read_bytes()).hexdigest()


def parse_annual_totals(ws, year: int, rclass: str) -> list[dict]:
    out = []
    header_seen = False
    for row in ws.iter_rows(values_only=True):
        c0 = str(row[0] or "").strip()
        if not c0:
            continue
        if "abbreviation" in str(row[1] or "").lower():
            header_seen = True
            continue
        if not header_seen:
            continue
        low = c0.lower()
        if low.startswith("total") or "contributions" in low:
            continue
        c1 = str(row[1] or "").strip()
        abbr = canon_abbr(c1, c0)
        cl = round(num(row[2]), 2)
        cn = round(num(row[3]), 2)
        dl = round(num(row[4]), 2)
        dn = round(num(row[5]), 2)
        out.append({
            "year": year,
            "recipient_class": rclass,
            "recipient_abbr": abbr,
            "recipient_name": c0,
            "contributions_legal_eur": cl,
            "contributions_natural_eur": cn,
            "donations_legal_eur": dl,
            "donations_natural_eur": dn,
            "total_eur": round(cl + cn + dl + dn, 2),
        })
    return out


def parse_entity_sheet_donations(ws, year: int, rclass: str, sheet_name: str, entity_name_map: dict[str, str]) -> tuple[list[dict], int]:
    """Extract legal-person donations and count member contributors from one entity sheet."""
    abbr = canon_abbr(sheet_name, sheet_name)
    rname = entity_name_map.get(abbr, sheet_name)
    mode = None  # "contrib" | "don_legal" | "don_natural" | None
    contrib_count = 0
    donations = []
    for row in ws.iter_rows(values_only=True):
        c0 = str(row[0] or "").strip() if row[0] is not None else ""
        c1 = str(row[1] or "").strip() if len(row) > 1 and row[1] is not None else ""
        c2 = row[2] if len(row) > 2 else None
        if not c0 and not c1 and c2 is None:
            continue
        low = c0.lower()
        if low.startswith("contributions") and c1 == "" and c2 is None:
            mode = "contrib"
            continue
        if low == "donations" and c1 == "" and c2 is None:
            mode = "don_wait"
            continue
        if "donor (legal persons)" in low or (mode == "don_wait" and low.startswith("donor") and "natural" not in low):
            mode = "don_legal"
            continue
        if "donor (natural persons)" in low:
            mode = "don_natural"
            continue
        if low.startswith(("contributor", "donor")) and c1.lower().startswith("country"):
            continue
        if c2 is not None and str(c2).strip().lower() in ("amount", "value"):
            continue
        if low.startswith(("sub-total", "subtotal", "total", "minor donations")):
            if mode == "don_legal" and low.startswith(("sub-total", "subtotal")):
                mode = None
            continue
        if mode == "contrib":
            if c0 and c1:
                contrib_count += 1
        elif mode == "don_legal":
            amt = round(num(c2), 2)
            if c0 and amt > 0:
                donations.append({
                    "year": year,
                    "recipient_class": rclass,
                    "recipient_abbr": abbr,
                    "recipient_name": rname,
                    "donor_name": re.sub(r"\s+", " ", c0),
                    "donor_norm": norm_donor(c0),
                    "country": c1 or "Unknown",
                    "amount_eur": amt,
                    "disclosure_type": "annual",
                })
    return donations, contrib_count


def parse_immediate_sheet(ws, year: int, rclass: str) -> list[dict]:
    donations = []
    cur_abbr, cur_name = "", ""
    in_table = False
    for row in ws.iter_rows(values_only=True):
        c0 = str(row[0] or "").strip() if row[0] is not None else ""
        c1 = str(row[1] or "").strip() if len(row) > 1 and row[1] is not None else ""
        c2 = row[2] if len(row) > 2 else None
        if not c0:
            continue
        low = c0.lower()
        if c0.startswith("Ø") or c0.startswith("\u00d8"):
            cur_abbr, cur_name = canon_from_header(c0)
            in_table = False
            continue
        if low.startswith("donor") and c1.lower().startswith("country"):
            in_table = True
            continue
        if not in_table or not cur_abbr:
            continue
        if low.startswith(("sub-total", "subtotal", "total", "minor donations", "no donations", "none")):
            continue
        # Guard against unredacted prose notes or natural person notes
        if "natural person" in low or "article " in low or "last update" in low:
            continue
        amt = round(num(c2), 2)
        if amt > 0:
            donations.append({
                "year": year,
                "recipient_class": rclass,
                "recipient_abbr": cur_abbr,
                "recipient_name": cur_name,
                "donor_name": re.sub(r"\s+", " ", c0),
                "donor_norm": norm_donor(c0),
                "country": c1 or "Unknown",
                "amount_eur": amt,
                "disclosure_type": "immediate_over_12k",
            })
    return donations


def main() -> int:
    sources_meta = []
    annual_totals = []
    named_donations = []
    member_counts: dict[tuple[int, str, str], int] = {}

    for year, rclass, dtype, fn, url in APPF_SOURCES:
        path, sha = ensure_file(fn, url)
        sources_meta.append({
            "year": year,
            "class": rclass,
            "disclosure_type": dtype,
            "file": fn,
            "url": url,
            "sha256": sha,
            "bytes": path.stat().st_size,
        })
        wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
        if dtype == "annual":
            totals_sheet = wb.sheetnames[0]
            rows = parse_annual_totals(wb[totals_sheet], year, rclass)
            annual_totals.extend(rows)
            name_map = {r["recipient_abbr"]: r["recipient_name"] for r in rows}
            for sn in wb.sheetnames[1:]:
                dons, ccnt = parse_entity_sheet_donations(wb[sn], year, rclass, sn, name_map)
                named_donations.extend(dons)
                member_counts[(year, rclass, canon_abbr(sn, sn))] = ccnt
        else:
            named_donations.extend(parse_immediate_sheet(wb[wb.sheetnames[0]], year, rclass))
        wb.close()

    reg_path, reg_sha = ensure_file(REG_PARTIES_FILE, REG_PARTIES_URL)
    reg_quotes = parse_appf_programmes(reg_path.read_text(encoding="utf-8", errors="replace"))
    reg_source_meta = {
        "title": "APPF Registered European Political Parties & Summary Programmes",
        "url": REG_PARTIES_URL,
        "file": REG_PARTIES_FILE,
        "sha256": reg_sha,
        "bytes": reg_path.stat().st_size,
    }
    political_profiles = [
        {**prof, "appf_programme": reg_quotes.get(prof["party_abbr"]), "appf_url": REG_PARTIES_URL}
        for prof in POLITICAL_PROFILES
    ]

    for r in annual_totals:
        r["member_contributors_listed"] = member_counts.get((r["year"], r["recipient_class"], r["recipient_abbr"]), 0)

    # Aggregate yearly summary (annual accounts 2022-2024 + immediate 2025-2026)
    by_year = []
    for y in (2022, 2023, 2024):
        sub_p = [r for r in annual_totals if r["year"] == y and r["recipient_class"] == "parties"]
        sub_f = [r for r in annual_totals if r["year"] == y and r["recipient_class"] == "foundations"]
        by_year.append({
            "year": y,
            "scope": "annual_accounts",
            "parties_contrib_eur": round(sum(r["contributions_legal_eur"] + r["contributions_natural_eur"] for r in sub_p), 2),
            "parties_donations_eur": round(sum(r["donations_legal_eur"] + r["donations_natural_eur"] for r in sub_p), 2),
            "foundations_contrib_eur": round(sum(r["contributions_legal_eur"] + r["contributions_natural_eur"] for r in sub_f), 2),
            "foundations_donations_eur": round(sum(r["donations_legal_eur"] + r["donations_natural_eur"] for r in sub_f), 2),
        })
    for y in (2025, 2026):
        sub_p = [d for d in named_donations if d["year"] == y and d["recipient_class"] == "parties"]
        sub_f = [d for d in named_donations if d["year"] == y and d["recipient_class"] == "foundations"]
        by_year.append({
            "year": y,
            "scope": "immediate_over_12k",
            "parties_contrib_eur": None,
            "parties_donations_eur": round(sum(d["amount_eur"] for d in sub_p), 2),
            "foundations_contrib_eur": None,
            "foundations_donations_eur": round(sum(d["amount_eur"] for d in sub_f), 2),
        })

    # Per-entity cumulative 2022-2024 + immediate 2025-2026 summary
    ent_agg = defaultdict(lambda: {
        "recipient_abbr": "", "recipient_name": "", "recipient_class": "",
        "contrib_2022_2024_eur": 0.0, "donations_2022_2024_eur": 0.0,
        "donations_immediate_2025_2026_eur": 0.0, "named_legal_donations_count": 0,
        "max_member_contributors_listed": 0,
    })

    for r in annual_totals:
        k = (r["recipient_class"], r["recipient_abbr"])
        e = ent_agg[k]
        e["recipient_abbr"] = r["recipient_abbr"]
        e["recipient_name"] = r["recipient_name"]
        e["recipient_class"] = r["recipient_class"]
        e["contrib_2022_2024_eur"] = round(e["contrib_2022_2024_eur"] + r["contributions_legal_eur"] + r["contributions_natural_eur"], 2)
        e["donations_2022_2024_eur"] = round(e["donations_2022_2024_eur"] + r["donations_legal_eur"] + r["donations_natural_eur"], 2)
        e["max_member_contributors_listed"] = max(e["max_member_contributors_listed"], r["member_contributors_listed"])
    for d in named_donations:
        k = (d["recipient_class"], d["recipient_abbr"])
        e = ent_agg[k]
        e["recipient_abbr"] = d["recipient_abbr"]
        if not e["recipient_name"]:
            e["recipient_name"] = d["recipient_name"]
        e["recipient_class"] = d["recipient_class"]
        e["named_legal_donations_count"] += 1
        if d["year"] >= 2025:
            e["donations_immediate_2025_2026_eur"] = round(e["donations_immediate_2025_2026_eur"] + d["amount_eur"], 2)

    # Top corporate / organisational donors across 2022-2026
    donor_agg = defaultdict(lambda: {
        "donor": "", "country": "", "total_eur": 0.0, "donations": 0, "recipients": set(), "years": set(),
    })
    country_agg = defaultdict(lambda: {"country": "", "total_eur": 0.0, "donations": 0, "distinct_donors": set()})
    for d in named_donations:
        dk = donor_group_key(d["donor_norm"])
        da = donor_agg[dk]
        if not da["donor"]:
            da["donor"] = d["donor_norm"]
            da["country"] = d["country"]
        da["total_eur"] = round(da["total_eur"] + d["amount_eur"], 2)
        da["donations"] += 1
        da["recipients"].add(d["recipient_abbr"])
        da["years"].add(d["year"])

        ca = country_agg[d["country"]]
        ca["country"] = d["country"]
        ca["total_eur"] = round(ca["total_eur"] + d["amount_eur"], 2)
        ca["donations"] += 1
        ca["distinct_donors"].add(dk)

    top_donors = sorted([
        {
            "donor": v["donor"],
            "country": v["country"],
            "total_eur": v["total_eur"],
            "donations": v["donations"],
            "recipients": sorted(v["recipients"]),
            "years": sorted(v["years"]),
        }
        for v in donor_agg.values()
    ], key=lambda x: -x["total_eur"])

    by_country = sorted([
        {
            "country": v["country"],
            "total_eur": v["total_eur"],
            "donations": v["donations"],
            "distinct_donors": len(v["distinct_donors"]),
        }
        for v in country_agg.values()
    ], key=lambda x: -x["total_eur"])

    named_donations_sorted = sorted(named_donations, key=lambda x: (-x["year"], -x["amount_eur"], x["recipient_abbr"], x["donor_norm"]))

    payload = {
        "generated_by": "scripts/eu/ingest_appf_donations.py",
        "statutory_rules": {
            "regulation": "Regulation (EU, Euratom) No 1141/2014 (amended 2025/2445)",
            "annual_donor_cap_eur": 18000,
            "immediate_disclosure_threshold_eur": 12000,
            "source_page": "https://www.appf.europa.eu/en/donations-and-contributions",
        },
        "sources": sources_meta,
        "registered_parties_source": reg_source_meta,
        "summary": {
            "annual_years": [2022, 2023, 2024],
            "immediate_years": [2025, 2026],
            "annual_parties_contrib_eur": round(sum(r["contributions_legal_eur"] + r["contributions_natural_eur"] for r in annual_totals if r["recipient_class"] == "parties"), 2),
            "annual_parties_donations_eur": round(sum(r["donations_legal_eur"] + r["donations_natural_eur"] for r in annual_totals if r["recipient_class"] == "parties"), 2),
            "annual_foundations_contrib_eur": round(sum(r["contributions_legal_eur"] + r["contributions_natural_eur"] for r in annual_totals if r["recipient_class"] == "foundations"), 2),
            "annual_foundations_donations_eur": round(sum(r["donations_legal_eur"] + r["donations_natural_eur"] for r in annual_totals if r["recipient_class"] == "foundations"), 2),
            "named_legal_donations_rows": len(named_donations_sorted),
            "named_legal_donations_total_eur": round(sum(d["amount_eur"] for d in named_donations_sorted), 2),
            "distinct_named_donors": len(top_donors),
        },
        "by_year": by_year,
        "party_foundation_affiliations": AFFILIATIONS,
        "political_profiles": political_profiles,
        "entity_summaries": sorted(ent_agg.values(), key=lambda x: -(x["contrib_2022_2024_eur"] + x["donations_2022_2024_eur"])),
        "annual_totals": annual_totals,
        "top_corporate_donors": top_donors,
        "donors_by_country": by_country,
        "named_donations": named_donations_sorted,
    }
    OUT.write_text(json.dumps(payload, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    s = payload["summary"]
    print(f"wrote {OUT}: {len(annual_totals)} annual entity-years, {s['named_legal_donations_rows']} named legal donations "
          f"(EUR {s['named_legal_donations_total_eur']:,.2f}), {s['distinct_named_donors']} distinct donors")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
