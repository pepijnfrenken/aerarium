#!/usr/bin/env python3
"""Fetch official Dutch government revenue & tax redistribution data from CBS StatLine (CC-BY 4.0).

Produces out/revenues.json from two active CBS StatLine OData tables:
  1. 84120NED — Overheid; ontvangen belastingen en wettelijke premies (2020-2025 annual)
     Every tax and statutory social premium received by all layers of Dutch government
     (Rijk, social security funds, municipalities, provinces, water boards).
  2. 84493NED — Inkomen van huishoudens; inkomensbestanddelen, huishoudenskenmerken (2024)
     Household-level direct taxes & statutory social premiums paid ("gives") vs. public
     cash benefits & allowances received ("takes") across:
       - 10 standardised income deciles (D1..D10)
       - 10 wealth deciles (W1..W10)
       - 5 main income source groups (employees, self-employed, pensioners, WW/WIA, bijstand)
       - 4 age groups (<25, 25-45, 45-65, 65+)

Private 2nd-pillar occupational pensions (A047915 payouts and A047961/A047964 premiums) are
explicitly excluded from public gives/takes so state redistribution is not conflated with
private pension funds.
"""
from __future__ import annotations

import datetime
import json
import sys
from pathlib import Path
from typing import Any

import requests

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "out" / "revenues.json"
USER_AGENT = "aerarium/0.1 (public-register join; provenance research)"

CBS_TAX_BASE = "https://opendata.cbs.nl/ODataApi/odata/84120NED"
CBS_HH_BASE = "https://opendata.cbs.nl/ODataApi/odata/84493NED"

TAX_YEARS = [2020, 2021, 2022, 2023, 2024, 2025]
# Household years are auto-detected from the CBS 84493NED period list at fetch
# time, so new years (e.g. 2025, typically published ~2 years after year-end)
# appear without code changes.

# Exact non-overlapping mapping of 84120NED leaf codes into 5 pillars.
# Sub-excise lines (A045032..A045038) are represented by their subtotal A045031 (Totaal Accijns).
PILLAR_MAP: dict[str, set[str]] = {
    "labour_income": {
        "A045029",  # Loonbelasting
        "A045030",  # Inkomstenbelasting
        "A045075",  # Loonkostenheffing
    },
    "social_premiums": {
        "A045089", "A045090", "A045091", "A045092", "A045093", "A045094",
        "A045095", "A045096", "A045097", "A045098", "A045099", "A045100",
        "A045101", "A045102", "A045103", "A045104", "A045105",
    },
    "consumption_green": {
        "A045026",  # BTW
        "A045031",  # Totaal Accijns
        "A045057",  # Energiebelasting
        "A045076",  # Motorrijtuigenbelasting (MRB)
        "A045044",  # Assurantiebelasting
        "A045067",  # BPM (auto's & motoren)
        "A045074",  # Kansspelbelasting
        "A045048",  # Emissierechten
        "A045063",  # Vliegbelasting
        "A045082",  # Verbruiksbelasting alcoholvrije dranken
        "A045062",  # Verpakkingenbelasting
        "A045060",  # Leidingwaterbelasting
        "A045056",  # Afvalstoffenbelasting
        "A045086",  # Voorraadheffing aardolieproducten
        "A045061",  # Opslag duurzame energie
        "A045059",  # Kolenbelasting
        "A045049",  # Geluidsheffing burgerluchtvaart
        "A045058",  # Grondwaterbelasting
        "A045052",  # Mestoverschotheffing rijk
        "A045069",  # Diergezondheidsheffing
    },
    "corporate_capital": {
        "A045027",  # Vennootschapsbelasting (VPB)
        "A045070",  # Dividendbelasting
        "A045046",  # Overdrachtsbelasting
        "A045066",  # Erf- en schenkbelasting
        "A045040",  # Bankenbelasting (regulier)
        "A045041",  # Bankenbelasting (resolutieheffing)
        "A045042",  # Heffing depositogarantiestelsel
        "A052710",  # Bronbelasting op rente en royalty's
        "A052044",  # Eenmalige heffingen energiesector
        "A052711",  # Heffing op projectontwikkelaars
        "A045085",  # Heffingen op woningcorporaties
        "A045083",  # Verhuurderheffing
        "A045084",  # Vermogensbelasting
        "A045045",  # Kapitaalbelasting
    },
    "local_other": {
        "A045077",  # Onroerendezaakbelasting (OZB)
        "A045053",  # Omslagheffing waterschappen
        "A045054",  # Rioolrechten
        "A045051",  # Heffingen op waterverontreiniging
        "A045081",  # Toeristenbelasting
        "A045068",  # Belastingontvangsten Caribisch Nederland
        "A045087",  # Woonforensenbelasting
        "A045078",  # Overige belastingen
        "A045080",  # Reclamebelasting
        "A045072",  # Hondenbelasting
        "A045071",  # Heffing BIZ
        "A045050",  # Grondwaterheffing provincies
        "A045065",  # Baatbelasting
        "A045073",  # Heffing KvK
        "A045079",  # PBO-heffingen
    },
}

SKIP_CODES = {
    "T001396", "A045025", "A045088",  # Grand totals
    "A045032", "A045033", "A045034", "A045035", "A045036", "A045037", "A045038",  # Excise sub-items
}

TAX_EN_NAMES: dict[str, str] = {
    "A045029": "Wage & payroll tax (Loonbelasting)",
    "A045026": "Value-added tax (BTW / VAT)",
    "A045104": "Health insurance fund premiums (Zvw)",
    "A045027": "Corporate income tax (Vennootschapsbelasting)",
    "A045095": "Disability insurance fund (Aof / WIA)",
    "A045097": "State pension fund premiums (AOW)",
    "A045099": "Long-term care fund premiums (Wlz)",
    "A045030": "Personal income tax (Inkomstenbelasting)",
    "A045031": "Excise duties (fuel, tobacco, alcohol)",
    "A045098": "Unemployment insurance fund (WW)",
    "A045057": "Energy tax (Energiebelasting)",
    "A045076": "Motor vehicle tax (MRB)",
    "A045070": "Dividend withholding tax",
    "A045077": "Municipal property tax (OZB)",
    "A045046": "Property transfer tax (Overdrachtsbelasting)",
    "A045044": "Insurance premium tax (Assurantiebelasting)",
    "A045066": "Inheritance & gift tax (Erf- en schenkbelasting)",
    "A045102": "Return-to-work fund premiums (Whk)",
    "A045053": "Water board levy (Waterschappen)",
    "A045054": "Sewerage charges (Rioolrechten)",
    "A045051": "Water pollution levy",
    "A045103": "Childcare fund employer levy (Wet Kinderopvang)",
    "A045067": "Car purchase tax (BPM)",
    "A045074": "Gambling tax (Kansspelbelasting)",
    "A045048": "CO2 emission allowances (ETS)",
    "A045063": "Aviation passenger tax (Vliegbelasting)",
    "A045075": "Employer payroll levy (Loonkostenheffing)",
    "A045101": "Civil service unemployment fund (Ufo)",
    "A045081": "Tourist tax (Toeristenbelasting)",
    "A045082": "Soft drinks consumption tax",
    "A045040": "Bank tax (Bankenbelasting)",
    "A045062": "Packaging levy",
    "A045060": "Tap water tax",
    "A052711": "Property developer levy",
    "A045056": "Waste tax",
    "A045068": "Caribbean Netherlands tax receipts",
    "A045094": "Survivors' pension fund (Anw)",
}

PILLAR_META = [
    {"id": "social_premiums", "en": "Statutory Social Premiums", "nl": "Wettelijke sociale premies"},
    {"id": "consumption_green", "en": "Consumption & Green Taxes", "nl": "Consumptie- & milieubelastingen"},
    {"id": "labour_income", "en": "Labour & Income Taxes", "nl": "Loon- & inkomstenbelasting"},
    {"id": "corporate_capital", "en": "Corporate & Capital Taxes", "nl": "Vennootschaps- & vermogensbelastingen"},
    {"id": "local_other", "en": "Municipal, Water & Other", "nl": "Gemeente-, waterschaps- & overige"},
]

SOCIETY_SLICES: dict[str, list[tuple[str, str, str]]] = {
    "income_deciles": [
        ("1020870", "D1 (lowest 10%)", "D1 (laagste 10%)"),
        ("1020880", "D2 (10–20%)", "D2 (10–20%)"),
        ("1020890", "D3 (20–30%)", "D3 (20–30%)"),
        ("1020900", "D4 (30–40%)", "D4 (30–40%)"),
        ("1020910", "D5 (40–50%)", "D5 (40–50%)"),
        ("1020920", "D6 (50–60%)", "D6 (50–60%)"),
        ("1020930", "D7 (60–70%)", "D7 (60–70%)"),
        ("1020940", "D8 (70–80%)", "D8 (70–80%)"),
        ("1020950", "D9 (80–90%)", "D9 (80–90%)"),
        ("1020960", "D10 (top 10%)", "D10 (hoogste 10%)"),
    ],
    "wealth_deciles": [
        ("1021060", "W1 (lowest 10%)", "W1 (laagste 10%)"),
        ("1021070", "W2 (10–20%)", "W2 (10–20%)"),
        ("1021080", "W3 (20–30%)", "W3 (20–30%)"),
        ("1021090", "W4 (30–40%)", "W4 (30–40%)"),
        ("1021100", "W5 (40–50%)", "W5 (40–50%)"),
        ("1021110", "W6 (50–60%)", "W6 (50–60%)"),
        ("1021120", "W7 (60–70%)", "W7 (60–70%)"),
        ("1021130", "W8 (70–80%)", "W8 (70–80%)"),
        ("1021140", "W9 (80–90%)", "W9 (80–90%)"),
        ("1021150", "W10 (top 10%)", "W10 (hoogste 10%)"),
    ],
    "source": [
        ("1013400", "Employees", "Werknemers"),
        ("1013601", "Self-employed", "Zelfstandigen"),
        ("1013850", "Pensioners", "Gepensioneerden"),
        ("1013800", "Disability benefits", "Arbeidsongeschiktheid"),
        ("1013750", "Unemployment benefits", "Werkloosheid"),
        ("1013950", "Social assistance", "Bijstand"),
    ],
    "age": [
        ("A025340", "Under 25", "Tot 25 jaar"),
        ("A025343", "25 to 45", "25 tot 45 jaar"),
        ("A025351", "45 to 65", "45 tot 65 jaar"),
        ("A025359", "65 and older", "65 jaar of ouder"),
    ],
    "household_type": [
        ("A043011", "Single (< AOW)", "Alleenstaande (< AOW)"),
        ("A043012", "Single (AOW+)", "Alleenstaande (AOW+)"),
        ("1017790", "Couple, no kids (< AOW)", "Paar zonder kind (< AOW)"),
        ("1017800", "Couple, no kids (AOW+)", "Paar zonder kind (AOW+)"),
        ("1016090", "Couple with children", "Paar met kinderen"),
        ("1050190", "Single parent", "Eenoudergezin"),
    ],
    "housing": [
        ("1014800", "Homeowner", "Eigen woning"),
        ("1014950", "Renter (no rent allowance)", "Huurwoning (geen huurtoeslag)"),
        ("1014900", "Renter (with rent allowance)", "Huurwoning (met huurtoeslag)"),
    ],
}

CBS_LABOUR_BASE = "https://opendata.cbs.nl/ODataApi/odata/85456NED"

ORIGIN_GROUPS: list[tuple[str, str, str, str]] = [
    ("1012600", "Netherlands", "Nederland", "core"),
    ("H007933", "Europe (excl. NL)", "Europa (excl. NL)", "core"),
    ("H008859", "Outside Europe (total)", "Buiten Europa (totaal)", "core"),
    ("H008632", "Indonesia", "Indonesië", "sub"),
    ("H008751", "Suriname", "Suriname", "sub"),
    ("H007119", "Dutch Caribbean", "Nederlandse Cariben", "sub"),
    ("H008766", "Turkey", "Turkije", "sub"),
    ("H008673", "Morocco", "Marokko", "sub"),
    ("2820717", "Outside Europe (other)", "Buiten Europa (overig)", "sub"),
]

HH_COMPONENTS = [
    "A047903",  # 4 PRIMAIR INKOMEN
    "A047906",  # 5.1 Uitkering bij werkloosheid
    "A047907",  # 5.2 Uitkering bij ziekte
    "A047909",  # 5.3.1 Uitk. arb.ong.: sociale verz.
    "A047913",  # 5.4.1 Uitk. pensioen: volksverz. (AOW)
    "A047914",  # 5.4.2 Uitk. pensioen: volksverz. (Anw)
    "A047917",  # 6 Uitkering sociale voorziening (Bijstand, Kinderbijslag, KGB, Studietoelage)
    "A047926",  # 7 Ontvangen gebonden overdrachten (Huurtoeslag e.d.)
    "A047930",  # 9 BRUTO-INKOMEN
    "A047935",  # 11.1.1 Premie werkl.: sociale verz.
    "A047942",  # 11.2 Premie wegens ziekte
    "A047951",  # 11.3.1 Premie arb.ong.: sociale verz.
    "A047965",  # 11.4.3 Premie pensioen: volksverz. (AOW/Anw)
    "A047966",  # 12 Premie ziektekostenverzekering (net of Zorgtoeslag)
    "A047975",  # 12.1.6.2 Zorgtoeslag (-)
    "A047978",  # 13 Belasting op inkomen
    "A047979",  # 14 BESTEEDBAAR INKOMEN
]


def odata_get_all(sess: requests.Session, url: str, params: dict[str, str]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    next_url: str | None = url
    cur_params: dict[str, str] | None = dict(params)
    while next_url:
        r = sess.get(next_url, params=cur_params, timeout=45)
        r.raise_for_status()
        body = r.json()
        out.extend(body.get("value", []))
        next_url = body.get("odata.nextLink")
        cur_params = None
    return out


def fetch_taxes(sess: requests.Session) -> dict[str, Any]:
    cats_raw = odata_get_all(sess, f"{CBS_TAX_BASE}/BelastingenEnWettelijkePremies", {"$format": "json"})
    cat_titles = {c["Key"].strip(): c["Title"].strip() for c in cats_raw}

    period_filter = " or ".join(f"Perioden eq '{y}JJ00'" for y in TAX_YEARS)
    rows = odata_get_all(sess, f"{CBS_TAX_BASE}/TypedDataSet", {"$format": "json", "$filter": period_filter})

    # by_year[year][code] = mln EUR
    by_year: dict[int, dict[str, float]] = {y: {} for y in TAX_YEARS}
    for r in rows:
        y = int(r["Perioden"].strip()[:4])
        k = r["BelastingenEnWettelijkePremies"].strip()
        v = r.get("OntvangenBelastingenEnWettPremies_1")
        if v is not None:
            by_year[y][k] = float(v)

    code_to_pillar: dict[str, str] = {}
    for pid, codes in PILLAR_MAP.items():
        for c in codes:
            code_to_pillar[c] = pid

    years_out: dict[str, Any] = {}
    for y in TAX_YEARS:
        d = by_year[y]
        tot = d.get("T001396", 0.0)
        tot_tax = d.get("A045025", 0.0)
        tot_prem = d.get("A045088", 0.0)
        pillars = {p["id"]: 0.0 for p in PILLAR_META}
        unmapped = 0.0
        for code, val in d.items():
            if code in SKIP_CODES:
                continue
            pid = code_to_pillar.get(code)
            if pid:
                pillars[pid] += val
            else:
                # Any new CBS tax code goes into local_other so totals always reconcile.
                pillars["local_other"] += val
                unmapped += val

        pillar_sum = sum(pillars.values())
        diff = abs(pillar_sum - tot)
        if diff > 10.0:
            raise RuntimeError(f"Tax reconciliation failed for {y}: pillars={pillar_sum:.1f} vs T001396={tot:.1f}")

        years_out[str(y)] = {
            "total_m": round(tot, 1),
            "taxes_m": round(tot_tax, 1),
            "premiums_m": round(tot_prem, 1),
            "pillars_m": {k: round(v, 1) for k, v in pillars.items()},
            "unmapped_m": round(unmapped, 1),
        }

    # Build itemised lines (all leaf items with >= 100 M in 2025 or 2024)
    all_leaf_codes = [c for c in cat_titles if c not in SKIP_CODES]
    items: list[dict[str, Any]] = []
    for code in all_leaf_codes:
        series = {str(y): round(by_year[y].get(code, 0.0), 1) for y in TAX_YEARS}
        v25 = series[str(TAX_YEARS[-1])]
        if abs(v25) < 50.0 and max(abs(v) for v in series.values()) < 200.0:
            continue
        pid = code_to_pillar.get(code, "local_other")
        items.append({
            "code": code,
            "pillar": pid,
            "nl": cat_titles[code],
            "en": TAX_EN_NAMES.get(code, cat_titles[code]),
            "by_year_m": series,
        })
    items.sort(key=lambda x: x["by_year_m"][str(TAX_YEARS[-1])], reverse=True)

    return {
        "source_id": "84120NED",
        "url": "https://opendata.cbs.nl/statline/#/CBS/nl/dataset/84120NED/table",
        "years": TAX_YEARS,
        "latest_year": TAX_YEARS[-1],
        "unit": "EUR million",
        "pillars": PILLAR_META,
        "by_year": years_out,
        "items": items,
    }


def fetch_society(sess: requests.Session) -> dict[str, Any]:
    all_group_keys = sorted({k for groups in SOCIETY_SLICES.values() for k, _, _ in groups})
    grp_filter = " or ".join(f"KenmerkenVanHuishoudens eq '{k}'" for k in all_group_keys)
    comp_filter = " or ".join(f"Inkomensbestanddelen eq '{c}'" for c in HH_COMPONENTS)

    periods = odata_get_all(sess, f"{CBS_HH_BASE}/Perioden", {"$format": "json"})
    hh_years = sorted(int(p["Key"][:4]) for p in periods if p["Key"].endswith("JJ00"))
    by_year: dict[str, dict[str, list[dict[str, Any]]]] = {}
    for yr in hh_years:
        filt = f"Perioden eq '{yr}JJ00' and ({grp_filter}) and ({comp_filter})"
        rows = odata_get_all(sess, f"{CBS_HH_BASE}/TypedDataSet", {"$format": "json", "$filter": filt})

        grid: dict[str, dict[str, tuple[float, float]]] = {}
        for r in rows:
            g = r["KenmerkenVanHuishoudens"].strip()
            c = r["Inkomensbestanddelen"].strip()
            tot = float(r["TotaalInkomen_3"]) if r.get("TotaalInkomen_3") is not None else 0.0
            hh = float(r["ParticuliereHuishoudens_1"]) if r.get("ParticuliereHuishoudens_1") is not None else 0.0
            grid.setdefault(g, {})[c] = (tot, hh)

        def val(g: str, c: str) -> float:
            return grid.get(g, {}).get(c, (0.0, 0.0))[0]

        def hh_count(g: str) -> float:
            for c in ("A047930", "A047979", "A047903"):
                hh = grid.get(g, {}).get(c, (0.0, 0.0))[1]
                if hh > 0:
                    return hh
            return 0.0

        slices_out: dict[str, list[dict[str, Any]]] = {}
        for slice_id, groups in SOCIETY_SLICES.items():
            arr: list[dict[str, Any]] = []
            for key, en_lbl, nl_lbl in groups:
                hh_k = hh_count(key)
                if hh_k <= 0:
                    raise RuntimeError(f"Missing household count for {yr}/{slice_id}/{key}")

                primary_m = val(key, "A047903")
                gross_m = val(key, "A047930")
                disposable_m = val(key, "A047979")

                income_tax_m = val(key, "A047978")
                social_prem_m = val(key, "A047965") + val(key, "A047935") + val(key, "A047942") + val(key, "A047951")
                zorgtoeslag_m = val(key, "A047975")
                health_prem_m = val(key, "A047966") + zorgtoeslag_m
                gives_total_m = income_tax_m + social_prem_m + health_prem_m

                aow_m = val(key, "A047913") + val(key, "A047914")
                ins_ben_m = val(key, "A047906") + val(key, "A047907") + val(key, "A047909")
                social_prov_m = val(key, "A047917")
                allowances_m = val(key, "A047926") + zorgtoeslag_m
                takes_total_m = aow_m + ins_ben_m + social_prov_m + allowances_m

                net_m = gives_total_m - takes_total_m

                def per_hh(m: float) -> int:
                    return round((m / hh_k) * 1000.0)

                arr.append({
                    "key": key,
                    "en": en_lbl,
                    "nl": nl_lbl,
                    "households_k": round(hh_k, 1),
                    "primary_m": round(primary_m, 1),
                    "gross_m": round(gross_m, 1),
                    "disposable_m": round(disposable_m, 1),
                    "primary_hh": per_hh(primary_m),
                    "gross_hh": per_hh(gross_m),
                    "disposable_hh": per_hh(disposable_m),
                    "gives": {
                        "total_m": round(gives_total_m, 1),
                        "income_tax_m": round(income_tax_m, 1),
                        "social_prem_m": round(social_prem_m, 1),
                        "health_prem_m": round(health_prem_m, 1),
                        "total_hh": per_hh(gives_total_m),
                        "income_tax_hh": per_hh(income_tax_m),
                        "social_prem_hh": per_hh(social_prem_m),
                        "health_prem_hh": per_hh(health_prem_m),
                    },
                    "takes": {
                        "total_m": round(takes_total_m, 1),
                        "aow_m": round(aow_m, 1),
                        "ins_ben_m": round(ins_ben_m, 1),
                        "social_prov_m": round(social_prov_m, 1),
                        "allowances_m": round(allowances_m, 1),
                        "total_hh": per_hh(takes_total_m),
                        "aow_hh": per_hh(aow_m),
                        "ins_ben_hh": per_hh(ins_ben_m),
                        "social_prov_hh": per_hh(social_prov_m),
                        "allowances_hh": per_hh(allowances_m),
                    },
                    "net_m": round(net_m, 1),
                    "net_hh": per_hh(net_m),
                })
            slices_out[slice_id] = arr
        if all(slices_out.get(sid) for sid in SOCIETY_SLICES):
            by_year[str(yr)] = slices_out
        else:
            print(f"  skip {yr}: incomplete slices")

    years_ok = sorted(int(y) for y in by_year)
    latest = years_ok[-1]
    return {
        "source_id": "84493NED",
        "url": "https://opendata.cbs.nl/statline/#/CBS/nl/dataset/84493NED/table",
        "year": latest,
        "years": years_ok,
        "unit_total": "EUR million",
        "unit_hh": "EUR per household",
        "by_year": by_year,
        "slices": by_year[str(latest)],
    }


def fetch_origin_labour(sess: requests.Session) -> dict[str, Any]:
    """Fetch labour participation & unemployment by origin for every CBS 85456NED year (15-75 population).

    Full calendar years use the CBS annual figure (``YYYYJJ00``). If the newest year
    has no annual figure yet, its published quarters are averaged and the year is
    flagged as partial (e.g. ``2026`` = mean of 2026 Q1-Q3).
    """
    orig_filter = " or ".join(f"Herkomstland eq '{k}'" for k, _, _, _ in ORIGIN_GROUPS)
    gen_keys = ("T001638", "A051736", "A051742")  # Total, Born abroad (1st gen), Born in NL parent(s) abroad (2nd gen)
    gen_filter = " or ".join(f"GeboortelandOuders eq '{g}'" for g in gen_keys)
    filt = (
        f"Geslacht eq 'T001038' and Startkwalificatie eq 'T001068' "
        f"and ({orig_filter}) and ({gen_filter})"
    )
    rows = odata_get_all(sess, f"{CBS_LABOUR_BASE}/TypedDataSet", {"$format": "json", "$filter": filt})

    # grid[period][(origin, gen)] = row
    grid: dict[str, dict[tuple[str, str], dict[str, Any]]] = {}
    for r in rows:
        grid.setdefault(r["Perioden"].strip(), {})[(r["Herkomstland"].strip(), r["GeboortelandOuders"].strip())] = r

    fields = {
        "pop": "BeroepsEnNietBeroepsbevolking_1",
        "emp": "WerkzameBeroepsbevolking_3",
        "ft": "Voltijd_19",
        "netp": "NettoArbeidsparticipatie_24",
        "unemp": "Werkloosheidspercentage_21",
    }

    def raw(r: dict[str, Any] | None) -> dict[str, float | None] | None:
        if not r or r.get(fields["netp"]) is None:
            return None
        return {k: (float(r[f]) if r.get(f) is not None else None) for k, f in fields.items()}

    def mean_q(qs: list[dict[str, float | None] | None]) -> dict[str, float | None] | None:
        qs = [q for q in qs if q]
        if not qs:
            return None
        out: dict[str, float | None] = {}
        for k in fields:
            vals = [q[k] for q in qs if q[k] is not None]
            out[k] = sum(vals) / len(vals) if vals else None
        return out

    def pack(v: dict[str, float | None] | None) -> dict[str, Any] | None:
        if not v:
            return None
        ft_share = round(100.0 * v["ft"] / v["emp"], 1) if (v["ft"] is not None and v["emp"]) else None
        return {
            "pop_15_75_k": round(v["pop"], 1) if v["pop"] is not None else None,
            "employed_k": round(v["emp"], 1) if v["emp"] is not None else None,
            "net_participation_pct": round(v["netp"], 1),
            "unemployment_pct": round(v["unemp"], 1) if v["unemp"] is not None else None,
            "fulltime_share_pct": ft_share,
        }

    annual_years = sorted({int(p[:4]) for p in grid if p.endswith("JJ00")})
    quarter_years = sorted({int(p[:4]) for p in grid if "KW" in p})
    partial: dict[str, list[str]] = {}
    years: list[int] = list(annual_years)
    for qy in quarter_years:
        if qy not in annual_years:
            partial[str(qy)] = sorted(p[-2:] for p in grid if p.startswith(f"{qy}KW"))
            years.append(qy)
    years.sort()

    def cell(yr: int, key: str, gen: str) -> dict[str, Any] | None:
        if str(yr) in partial:
            return pack(mean_q([raw(grid[f"{yr}KW{q}"].get((key, gen))) for q in partial[str(yr)]]))
        return pack(raw(grid.get(f"{yr}JJ00", {}).get((key, gen))))

    by_year: dict[str, list[dict[str, Any]]] = {}
    for yr in years:
        groups_out: list[dict[str, Any]] = []
        for key, en_lbl, nl_lbl, tier in ORIGIN_GROUPS:
            tot = cell(yr, key, "T001638")
            if not tot:
                continue
            groups_out.append({
                "key": key,
                "en": en_lbl,
                "nl": nl_lbl,
                "tier": tier,
                "total": tot,
                "gen1": cell(yr, key, "A051736"),
                "gen2": cell(yr, key, "A051742"),
            })
        if len(groups_out) == len(ORIGIN_GROUPS):
            by_year[str(yr)] = groups_out
        else:
            print(f"  skip origin year {yr}: {len(groups_out)}/{len(ORIGIN_GROUPS)} groups")

    years_ok = sorted(int(y) for y in by_year)
    full_years = [y for y in years_ok if str(y) not in partial]
    latest_full = full_years[-1]
    return {
        "source_id": "85456NED",
        "url": "https://opendata.cbs.nl/statline/#/CBS/nl/dataset/85456NED/table",
        "year": latest_full,
        "years": years_ok,
        "partial_years": {y: q for y, q in partial.items() if y in by_year},
        "population_scope": "Residents aged 15–75",
        "by_year": by_year,
        "groups": by_year[str(latest_full)],
    }


def main() -> int:
    sess = requests.Session()
    sess.headers.update({"User-Agent": USER_AGENT})

    print("Fetching CBS 84120NED (taxes & statutory premiums, 2020-2025)...")
    taxes = fetch_taxes(sess)
    print("Fetching CBS 84493NED (household gives & takes, 2024)...")
    society = fetch_society(sess)
    print("Fetching CBS 85456NED (labour participation by origin, all years)...")
    origin_labour = fetch_origin_labour(sess)

    payload = {
        "generated_by": "scripts/fetch_revenues.py",
        "generated_at": datetime.date.today().isoformat(),
        "licence": "CC-BY 4.0 (Centraal Bureau voor de Statistiek)",
        "taxes": taxes,
        "society": society,
        "origin_labour": origin_labour,
    }
    OUT.write_text(json.dumps(payload, indent=1, ensure_ascii=False), encoding="utf-8")

    y25 = taxes["by_year"]["2025"]
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size:,} bytes)")
    print(f"  2025 total: EUR {y25['total_m']:,.1f} M (taxes {y25['taxes_m']:,.1f} M + premiums {y25['premiums_m']:,.1f} M)")
    for p in PILLAR_META:
        print(f"    {p['id']:18s}: EUR {y25['pillars_m'][p['id']]:,.1f} M")
    d1 = society["slices"]["income_deciles"][0]
    d5 = society["slices"]["income_deciles"][4]
    d10 = society["slices"]["income_deciles"][9]
    print(f"  2024 society income deciles (per hh):")
    print(f"    D1 : gives EUR {d1['gives']['total_hh']:>7,}, takes EUR {d1['takes']['total_hh']:>7,}, net EUR {d1['net_hh']:>+8,}")
    print(f"    D5 : gives EUR {d5['gives']['total_hh']:>7,}, takes EUR {d5['takes']['total_hh']:>7,}, net EUR {d5['net_hh']:>+8,}")
    print(f"    D10: gives EUR {d10['gives']['total_hh']:>7,}, takes EUR {d10['takes']['total_hh']:>7,}, net EUR {d10['net_hh']:>+8,}")
    ol = origin_labour
    print(f"  origin labour years: {ol['years'][0]}-{ol['years'][-1]} (partial: {ol['partial_years'] or 'none'})")
    for y in (str(ol["years"][0]), str(ol["year"])):
        g = {x["key"]: x["total"] for x in ol["by_year"][y]}
        print(f"    {y}: NL {g['1012600']['net_participation_pct']}% | Europe {g['H007933']['net_participation_pct']}% | Outside Europe {g['H008859']['net_participation_pct']}%")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
