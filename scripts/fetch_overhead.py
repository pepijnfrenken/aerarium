#!/usr/bin/env python3
"""Fetch full Dutch government overhead / Cost of Government data from official open sources.

Combines three complementary public datasets:
  1. CBS StatLine 84116NED (Overheidsuitgaven; transacties en overheidssectoren, 2015-2025, CC-BY 4.0):
     Direct operating costs (D1 civil-servant payroll + P2 goods/ICT/housing/external consultants +
     P51c depreciation) vs. transfers/investment across EVERY layer of Dutch government
     (Central ministries, Other central, Municipalities, Joint bodies, Provinces, Water boards,
     Other local, Social security funds).
  2. CBS StatLine 84122NED (Overheidsuitgaven en bestedingen; functies, 2015-2024, CC-BY 4.0):
     COFOG functional split showing pure governance & administration (1.1 Executive/legislative/tax,
     1.3 General services, 1.6 Other general admin) alongside frontline public services (Education,
     Public order/police, Defence, Healthcare, Economic affairs, etc.), with both total spend and
     direct operating cost (D1 + P2) per function.
  3. Rijksfinancien.nl open data (CC-0) + out/budget-trajectory.json:
     Constitutional core chapters (I De Koning, IIA Staten-Generaal, IIB Overige Hoge Colleges van
     Staat, III Algemene Zaken) plus ministry-by-ministry apparatus (Personele uitgaven, Materiele
     uitgaven, Apparaatskosten RWS, Bijdrage aan agentschappen, Bijdrage aan ZBO's/RWT's).

Writes out/overhead.json.
"""
from __future__ import annotations

import datetime
import json
from pathlib import Path
from typing import Any

import requests

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "out" / "overhead.json"
TRAJ_PATH = ROOT / "out" / "budget-trajectory.json"
USER_AGENT = "aerarium/0.1 (public-register join; provenance research)"

CBS_84116 = "https://opendata.cbs.nl/ODataApi/odata/84116NED"
CBS_84122 = "https://opendata.cbs.nl/ODataApi/odata/84122NED"
RIJKS_API = "https://www.rijksfinancien.nl/open-data/api/json/budgettaire_tabellen"

MIN_YEAR = 2015

# Government layers in CBS 84116NED
LAYERS: list[tuple[str, str, str, str]] = [
    ("A044938", "All Dutch government (total)", "Overheid totaal", "total"),
    ("A044940", "Central ministries (Rijksoverheid)", "Rijksoverheid (ministeries)", "layer"),
    ("A044941", "Universities, research & national bodies (CBS: 'Other central govt.')", "Universiteiten, NWO/KNAW, ProRail & CBS (CBS: 'Overige centrale overheid')", "layer"),
    ("A028870", "Municipalities (Gemeenten)", "Gemeenten", "layer"),
    ("A028903", "Municipal joint bodies (GR's, veiligheidsregio's)", "Gemeenschappelijke regelingen", "layer"),
    ("A028869", "Provinces (Provincies)", "Provincies", "layer"),
    ("A028902", "Water boards (Waterschappen)", "Waterschappen", "layer"),
    ("A044943", "State-funded schools (excl. univ.), libraries & museums (CBS: 'Other local govt.')", "Bekostigd onderwijs (po/vo/mbo/hbo), bibliotheken & musea (CBS: 'Overige lokale overheden')", "layer"),
    ("A044944", "Social security funds (UWV, SVB, ZiN)", "Socialezekerheidsfondsen (UWV, SVB)", "layer"),
]

TX_84116 = {
    "total_m": "A044430",      # Totaal overheidsuitgaven
    "staff_m": "A044438",      # D1 Beloning van werknemers
    "goods_m": "A044437",      # P2 Intermediair verbruik (ICT, housing, external consultants, supplies)
    "depr_m": "A044491",       # P51c Verbruik van vaste activa (depreciation)
    "social_m": "A044476",     # D62+D632 Sociale uitkeringen & zorg in natura
    "subsidies_m": "A044449",  # D3 Subsidies
    "interest_m": "A044453",   # D41 Rente
    "invest_m": "A044490",     # P51g Bruto investeringen vaste activa
}

# COFOG functions in CBS 84122NED
# Split into pure governance/admin sub-functions (1.1, 1.3, 1.6) + rest of COFOG 1 + other 9 divisions
COFOG_ITEMS: list[tuple[str, str, str, str]] = [
    ("T001023", "All functions (total)", "Alle functies (totaal)", "total"),
    ("A000663", "1.1 Executive, legislative, tax & foreign affairs", "1.1 Uitvoerende & wetgevende organen, belastingen", "admin"),
    ("A000675", "1.3 General services (CBS, buildings, central IT/HR)", "1.3 Algemene dienstverlening (CBS, vastgoed, ICT)", "admin"),
    ("A000678", "1.6 Other general administration (elections, etc.)", "1.6 Algemeen overheidsbestuur (overig)", "admin"),
    ("A000679", "1.7 Public debt interest & transactions", "1.7 Verrichtingen overheidsschuld (rente)", "other_g"),
    ("A000671", "1.2 Foreign economic aid", "1.2 Hulp buitenland", "other_g"),
    ("A000676", "1.4 Basic research", "1.4 Fundamenteel onderzoek", "other_g"),
    ("A000681", "2. Defence", "2. Landsverdediging", "service"),
    ("A000692", "3. Public order & safety (police, courts, prisons)", "3. Openbare orde en veiligheid (politie, rechtspraak)", "service"),
    ("A000699", "4. Economic affairs & infrastructure", "4. Economische aangelegenheden & infrastructuur", "service"),
    ("A000720", "5. Environmental protection", "5. Milieubescherming", "service"),
    ("A000727", "6. Housing & community amenities", "6. Huisvesting & gemeenschapsvoorzieningen", "service"),
    ("A000734", "7. Health", "7. Gezondheidszorg", "service"),
    ("A000747", "8. Recreation, culture & religion", "8. Recreatie, cultuur en godsdienst", "service"),
    ("A000754", "9. Education", "9. Onderwijs", "service"),
    ("A000770", "10. Social protection", "10. Sociale bescherming", "service"),
]

CONSTITUTIONAL_CHAPTERS: list[tuple[str, str, str, str, str]] = [
    ("I", "Royal House (De Koning)", "De Koning (Huis van de Koning)",
     "Allowances, staff & material costs of the Royal House",
     "Uitkeringen, personeel en materiële kosten van het Koninklijk Huis"),
    ("IIA", "Parliament (Staten-Generaal)", "Staten-Generaal (Eerste & Tweede Kamer)",
     "MPs, senators, parliamentary staff, committees & building operations",
     "Kamerleden, senatoren, ambtelijke ondersteuning, commissies en huisvesting"),
    ("IIB", "High Councils of State & Kiesraad", "Overige Hoge Colleges van Staat & Kiesraad",
     "Raad van State, Algemene Rekenkamer, Nationale ombudsman, Kiesraad",
     "Raad van State, Algemene Rekenkamer, Nationale ombudsman en Kiesraad"),
    ("III", "Prime Minister's Office (Algemene Zaken)", "Algemene Zaken (Minister-President & RVD)",
     "Cabinet office, Government Information Service (RVD) & WRR",
     "Kabinet Minister-President, Rijksvoorlichtingsdienst (RVD) en WRR"),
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


def fetch_layers(sess: requests.Session) -> dict[str, Any]:
    """Fetch CBS 84116NED operating costs by government layer for all annual periods >= MIN_YEAR."""
    periods = odata_get_all(sess, f"{CBS_84116}/Perioden", {"$format": "json"})
    years = sorted(int(p["Key"][:4]) for p in periods if p["Key"].endswith("JJ00") and int(p["Key"][:4]) >= MIN_YEAR)

    sec_filter = " or ".join(f"InstitutioneleSectoren eq '{k}'" for k, _, _, _ in LAYERS)
    tx_filter = " or ".join(f"Transacties eq '{t}'" for t in TX_84116.values())
    yr_filter = " or ".join(f"Perioden eq '{y}JJ00'" for y in years)
    filt = f"({yr_filter}) and ({sec_filter}) and ({tx_filter})"
    rows = odata_get_all(sess, f"{CBS_84116}/TypedDataSet", {"$format": "json", "$filter": filt})

    # grid[year][sec][tx] = val
    grid: dict[int, dict[str, dict[str, float]]] = {}
    for r in rows:
        yr = int(r["Perioden"].strip()[:4])
        sec = r["InstitutioneleSectoren"].strip()
        tx = r["Transacties"].strip()
        v = r.get("Overheidsuitgaven_1")
        if v is not None:
            grid.setdefault(yr, {}).setdefault(sec, {})[tx] = float(v)

    by_year: dict[str, list[dict[str, Any]]] = {}
    for yr in years:
        y_grid = grid.get(yr, {})
        items: list[dict[str, Any]] = []
        for code, en_lbl, nl_lbl, tier in LAYERS:
            sg = y_grid.get(code, {})
            if TX_84116["total_m"] not in sg:
                continue
            vals = {k: round(sg.get(tx_code, 0.0), 1) for k, tx_code in TX_84116.items()}
            op_m = round(vals["staff_m"] + vals["goods_m"], 1)
            op_depr_m = round(op_m + vals["depr_m"], 1)
            tot = vals["total_m"] or 1.0
            items.append({
                "key": code,
                "en": en_lbl,
                "nl": nl_lbl,
                "tier": tier,
                **vals,
                "operating_m": op_m,
                "operating_incl_depr_m": op_depr_m,
                "operating_pct": round(100.0 * op_m / tot, 1),
                "staff_pct": round(100.0 * vals["staff_m"] / tot, 1),
                "goods_pct": round(100.0 * vals["goods_m"] / tot, 1),
            })
        if items:
            by_year[str(yr)] = items

    years_ok = sorted(int(y) for y in by_year)
    return {
        "source_id": "84116NED",
        "url": "https://opendata.cbs.nl/statline/#/CBS/nl/dataset/84116NED/table",
        "year": years_ok[-1],
        "years": years_ok,
        "unit": "EUR million",
        "by_year": by_year,
    }


def fetch_cofog(sess: requests.Session) -> dict[str, Any]:
    """Fetch CBS 84122NED COFOG functional split (total spend + D1 staff + P2 goods) for years >= MIN_YEAR."""
    # First verify exact COFOG keys present in table (5..10 might differ slightly if CBS renumbered)
    fn_meta = odata_get_all(sess, f"{CBS_84122}/Overheidsfuncties", {"$format": "json"})
    fn_by_prefix: dict[str, str] = {}
    for f in fn_meta:
        t = (f.get("Title") or "").strip()
        prefix = t.split(" ")[0] if t else ""
        if prefix:
            fn_by_prefix[prefix] = f["Key"].strip()

    resolved: list[tuple[str, str, str, str]] = []
    for fallback_key, en_lbl, nl_lbl, kind in COFOG_ITEMS:
        if fallback_key == "T001023":
            resolved.append((fallback_key, en_lbl, nl_lbl, kind))
        else:
            prefix = en_lbl.split(" ")[0]
            actual_key = fn_by_prefix.get(prefix, fallback_key)
            resolved.append((actual_key, en_lbl, nl_lbl, kind))

    periods = odata_get_all(sess, f"{CBS_84122}/Perioden", {"$format": "json"})
    years = sorted(int(p["Key"][:4]) for p in periods if p["Key"].endswith("JJ00") and int(p["Key"][:4]) >= MIN_YEAR)

    fn_filter = " or ".join(f"Overheidsfuncties eq '{k}'" for k, _, _, _ in resolved)
    yr_filter = " or ".join(f"Perioden eq '{y}JJ00'" for y in years)
    tx_filter = "Transacties eq 'A044430' or Transacties eq 'A044438' or Transacties eq 'A044437'"
    filt = f"Sectoren eq 'A044938' and ({yr_filter}) and ({fn_filter}) and ({tx_filter})"
    rows = odata_get_all(sess, f"{CBS_84122}/TypedDataSet", {"$format": "json", "$filter": filt})

    grid: dict[int, dict[str, dict[str, float]]] = {}
    for r in rows:
        yr = int(r["Perioden"].strip()[:4])
        fn = r["Overheidsfuncties"].strip()
        tx = r["Transacties"].strip()
        v = r.get("OverheidsuitgavenEnBestedingen_1")
        if v is not None:
            grid.setdefault(yr, {}).setdefault(fn, {})[tx] = float(v)

    by_year: dict[str, list[dict[str, Any]]] = {}
    for yr in years:
        y_grid = grid.get(yr, {})
        items: list[dict[str, Any]] = []
        for code, en_lbl, nl_lbl, kind in resolved:
            fg = y_grid.get(code, {})
            if "A044430" not in fg:
                continue
            tot = round(fg.get("A044430", 0.0), 1)
            staff = round(fg.get("A044438", 0.0), 1)
            goods = round(fg.get("A044437", 0.0), 1)
            op = round(staff + goods, 1)
            items.append({
                "key": code,
                "en": en_lbl,
                "nl": nl_lbl,
                "kind": kind,
                "total_m": tot,
                "staff_m": staff,
                "goods_m": goods,
                "operating_m": op,
                "non_operating_m": round(tot - op, 1),
            })
        if items:
            by_year[str(yr)] = items

    years_ok = sorted(int(y) for y in by_year)
    return {
        "source_id": "84122NED",
        "url": "https://opendata.cbs.nl/statline/#/CBS/nl/dataset/84122NED/table",
        "year": years_ok[-1],
        "years": years_ok,
        "unit": "EUR million",
        "by_year": by_year,
    }


def fetch_constitutional(sess: requests.Session) -> list[dict[str, Any]]:
    """Fetch constitutional core chapters (I, IIA, IIB, III) from rijksfinancien.nl open data."""
    out: list[dict[str, Any]] = []
    for code, en_lbl, nl_lbl, desc, desc_nl in CONSTITUTIONAL_CHAPTERS:
        # Prefer 2025 JV; if not published in JV (I and III only publish OWB in API), take 2026 OWB / 2025 OWB
        chosen: dict[str, Any] | None = None
        for yr, target_fase in [(2025, "JV"), (2026, "OWB"), (2025, "OWB")]:
            try:
                r = sess.get(RIJKS_API, params={"year": yr, "chapter": code}, timeout=30)
                if r.status_code != 200:
                    continue
                data = r.json()
                if not isinstance(data, list):
                    continue
                seen: set[str] = set()
                tot_k = 0.0
                staff_k = 0.0
                mat_k = 0.0
                n = 0
                for row in data:
                    if not isinstance(row, dict):
                        continue
                    if (row.get("fase") or "").strip().upper() != target_fase:
                        continue
                    if (row.get("vuo") or "").strip().upper() != "U":
                        continue
                    k = json.dumps(row, sort_keys=True, ensure_ascii=False)
                    if k in seen:
                        continue
                    seen.add(k)
                    try:
                        amt = float(row.get("bedrag"))
                    except (TypeError, ValueError):
                        continue
                    instr = (row.get("instrument_of_uitsplitsing_apparaat_naam") or "").lower()
                    if "andere" in instr and "begroting" in instr:
                        continue
                    tot_k += amt
                    n += 1
                    if "personeel" in instr or "personele" in instr:
                        staff_k += amt
                    elif "materi" in instr or "apparaat" in instr:
                        mat_k += amt
                if n > 0 and tot_k > 0:
                    chosen = {
                        "chapter": code,
                        "en": en_lbl,
                        "nl": nl_lbl,
                        "desc": desc,
                        "desc_nl": desc_nl,
                        "year": yr,
                        "fase": target_fase,
                        "total_m": round(tot_k / 1000.0, 1),
                        "staff_m": round(staff_k / 1000.0, 1),
                        "material_m": round(mat_k / 1000.0, 1),
                    }
                    break
            except Exception:
                continue
        if chosen:
            out.append(chosen)
    return out


def build_ministry_apparatus() -> dict[str, Any]:
    """Extract ministry-by-ministry apparatus & agency/ZBO breakdown from out/budget-trajectory.json (2025_JV)."""
    if not TRAJ_PATH.exists():
        return {"year": 2025, "fase": "JV", "chapters": []}
    bt = json.loads(TRAJ_PATH.read_text(encoding="utf-8"))
    s25 = bt.get("series", {}).get("2025_JV") or bt.get("series", {}).get("2024_JV")
    if not s25:
        return {"year": 2025, "fase": "JV", "chapters": []}

    rows: list[dict[str, Any]] = []
    for ch in s25.get("chapters", []):
        spend_m = round((ch.get("spending_k") or 0.0) / 1000.0, 1)
        staff_k = 0.0
        mat_k = 0.0
        ag_k = 0.0
        zbo_k = 0.0
        for item in ch.get("instruments", []):
            nm = (item.get("name") or "").lower()
            amt = float(item.get("amount_k") or 0.0)
            if "personele uitgaven" in nm:
                staff_k += amt
            elif "materiële uitgaven" in nm or "materiele uitgaven" in nm or "apparaatskosten" in nm:
                mat_k += amt
            elif "agentschappen" in nm:
                ag_k += amt
            elif "zbo" in nm or "rwt" in nm:
                zbo_k += amt
        own_m = round((staff_k + mat_k) / 1000.0, 1)
        ag_m = round(ag_k / 1000.0, 1)
        zbo_m = round(zbo_k / 1000.0, 1)
        broad_m = round(own_m + ag_m + zbo_m, 1)
        if own_m <= 0 and ag_m <= 0 and zbo_m <= 0:
            continue
        rows.append({
            "chapter": ch["chapter"],
            "name": ch["name"],
            "spending_m": spend_m,
            "staff_m": round(staff_k / 1000.0, 1),
            "material_m": round(mat_k / 1000.0, 1),
            "own_m": own_m,
            "agencies_m": ag_m,
            "zbos_m": zbo_m,
            "broad_m": broad_m,
            "own_pct": round(100.0 * own_m / spend_m, 1) if spend_m > 0 else 0.0,
            "broad_pct": round(100.0 * broad_m / spend_m, 1) if spend_m > 0 else 0.0,
        })
    rows.sort(key=lambda r: -r["broad_m"])
    return {
        "year": s25.get("year", 2025),
        "fase": s25.get("fase", "JV"),
        "totals_m": {
            "staff_m": round(sum(r["staff_m"] for r in rows), 1),
            "material_m": round(sum(r["material_m"] for r in rows), 1),
            "own_m": round(sum(r["own_m"] for r in rows), 1),
            "agencies_m": round(sum(r["agencies_m"] for r in rows), 1),
            "zbos_m": round(sum(r["zbos_m"] for r in rows), 1),
            "broad_m": round(sum(r["broad_m"] for r in rows), 1),
            "spending_m": round(sum(r["spending_m"] for r in rows), 1),
        },
        "chapters": rows,
    }


def main() -> int:
    sess = requests.Session()
    sess.headers.update({"User-Agent": USER_AGENT})

    print("Fetching CBS 84116NED (operating overhead by government layer, 2015-2025)...")
    layers = fetch_layers(sess)
    print("Fetching CBS 84122NED (COFOG pure admin vs frontline services, 2015-2024)...")
    cofog = fetch_cofog(sess)
    print("Fetching constitutional core chapters (I, IIA, IIB, III) from rijksfinancien.nl...")
    constitutional = fetch_constitutional(sess)
    print("Extracting ministry-by-ministry apparatus from out/budget-trajectory.json...")
    ministries = build_ministry_apparatus()

    payload = {
        "generated_by": "scripts/fetch_overhead.py",
        "generated_at": datetime.date.today().isoformat(),
        "licence": "CC-BY 4.0 (CBS StatLine) & CC-0 (rijksfinancien.nl)",
        "layers": layers,
        "cofog": cofog,
        "constitutional": constitutional,
        "ministries": ministries,
    }
    OUT.write_text(json.dumps(payload, indent=1, ensure_ascii=False), encoding="utf-8")

    y_lat = str(layers["year"])
    tot = layers["by_year"][y_lat][0]
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size:,} bytes)")
    print(f"  {y_lat} All government: total EUR {tot['total_m']/1000:.1f} bn | operating (D1+P2) EUR {tot['operating_m']/1000:.1f} bn ({tot['operating_pct']}%) = staff EUR {tot['staff_m']/1000:.1f} bn + goods/ICT/ext EUR {tot['goods_m']/1000:.1f} bn")
    cy = str(cofog["year"])
    admin_sum = sum(x["total_m"] for x in cofog["by_year"][cy] if x["kind"] == "admin")
    admin_op = sum(x["operating_m"] for x in cofog["by_year"][cy] if x["kind"] == "admin")
    print(f"  {cy} COFOG pure admin (1.1+1.3+1.6): total EUR {admin_sum/1000:.1f} bn | operating EUR {admin_op/1000:.1f} bn")
    print(f"  Constitutional core ({len(constitutional)} chapters): EUR {sum(c['total_m'] for c in constitutional):.1f} M")
    mt = ministries["totals_m"]
    print(f"  Central ministries ({ministries['year']} {ministries['fase']}): own apparatus EUR {mt['own_m']/1000:.2f} bn + agencies EUR {mt['agencies_m']/1000:.2f} bn + ZBOs EUR {mt['zbos_m']/1000:.2f} bn")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
