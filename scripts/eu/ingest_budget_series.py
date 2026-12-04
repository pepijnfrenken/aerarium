#!/usr/bin/env python3
"""Ingest the European Commission's 2000–2025 EU Budget spending & revenue workbook.

Source:
  https://commission.europa.eu/document/download/9f334bee-d097-4b68-8f93-2225eabeb631_en?filename=eu_budget_spending_and_revenue_2000-2025.xlsx
Licence:
  Creative Commons Attribution 4.0 International (CC BY 4.0), European Commission.

The workbook carries 26 sheets (2000–2025), all in EUR million. It reports:
  - Total EU expenditure, earmarked/NGEU, non-EU, EU-member-state total (EU-15/25/28/27), and
    individual Member State allocated expenditure (including NL);
  - For 2021–2025, the MFF heading/cluster/programme hierarchy and NextGenerationEU breakdown;
  - Own resources and revenue per Member State (customs duties, VAT, GNI, plastic packaging waste,
    gross GNI reductions, and GNI baseline).

Note on interpretation (stated in the Commission's own methodological notes):
  Allocated Member State expenditure is NOT a complete measure of "net benefit" — customs duties
  (Traditional Own Resources) reflect the port of entry (e.g. Rotterdam for the Netherlands),
  while administrative expenditure (Heading 7), external action (Heading 6), and unallocated/non-EU
  programmes sit outside per-state columns.
"""
from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

import openpyxl

REPO = Path(__file__).resolve().parents[2]
DEFAULT_XLSX = REPO / ".eu-probe" / "eu_budget_spending_and_revenue_2000-2025.xlsx"
OUT_JSON = REPO / "out" / "eu-budget-series.json"
SOURCE_URL = (
    "https://commission.europa.eu/document/download/"
    "9f334bee-d097-4b68-8f93-2225eabeb631_en?filename=eu_budget_spending_and_revenue_2000-2025.xlsx"
)

EU27_CODES = [
    "BE", "BG", "CZ", "DK", "DE", "EE", "IE", "EL", "ES", "FR", "HR", "IT", "CY", "LV",
    "LT", "LU", "HU", "MT", "NL", "AT", "PL", "PT", "RO", "SI", "SK", "FI", "SE",
]
CODE_RE = re.compile(r"^(\d+(?:\.\d+)*\.?)$")


def num(v) -> float | None:
    if v is None or isinstance(v, bool):
        return None
    if isinstance(v, (int, float)):
        return round(float(v), 3)
    s = str(v).strip().replace(",", "")
    if not s or s in ("-", "N/A", "n/a"):
        return None
    try:
        return round(float(s), 3)
    except ValueError:
        return None


def find_row(rows: list[list], *prefixes: str) -> list | None:
    lows = [p.lower() for p in prefixes]
    for r in rows:
        for cell in r[:4]:
            if isinstance(cell, str):
                norm = " ".join(cell.split()).lower().rstrip("* ")
                if any(norm == p or norm.startswith(p) for p in lows):
                    return r
    return None


def code_level(code: str) -> int:
    clean = code.strip().rstrip(".")
    if not clean:
        return 0
    parts = clean.split(".")
    if len(parts) == 1:
        return 1
    if len(parts) == 2 or (len(parts) == 3 and len(parts[2]) == 1):
        return 2
    return 3


def parse_sheet(ws, year: int) -> tuple[dict, list[dict], dict[str, dict] | None]:
    rows = [list(r) for r in ws.iter_rows(values_only=True) if any(v is not None for v in r)]
    hdr_idx = next((i for i, r in enumerate(rows[:6]) if "Total" in r and "NL" in r), None)
    if hdr_idx is None:
        raise RuntimeError(f"Could not find header row in sheet {year}")
    hdr = rows[hdr_idx]

    c_tot = hdr.index("Total")
    c_nl = hdr.index("NL")
    eu_label = next((v for v in hdr if isinstance(v, str) and v.startswith("EU-")), None)
    c_eu = hdr.index(eu_label) if eu_label else None
    c_ear = next((i for i, v in enumerate(hdr) if isinstance(v, str) and "earmarked" in v.lower()), None)
    # 2021-2025 have an explicit "of which NGEU" sub-header on hdr_idx + 1
    c_ngeu = None
    if hdr_idx + 1 < len(rows):
        for i, v in enumerate(rows[hdr_idx + 1]):
            if isinstance(v, str) and "ngeu" in v.lower():
                c_ngeu = i
                break
    c_noneu = next((i for i, v in enumerate(hdr) if isinstance(v, str) and v.strip().lower() == "non-eu"), None)

    r_exp = find_row(rows, "TOTAL EXPENDITURE")
    r_ngeu = find_row(rows, "TOTAL NGEU")
    r_own = find_row(rows, "TOTAL OWN RESOURCES")
    r_rev = find_row(rows, "TOTAL REVENUE")
    r_gni = find_row(rows, "Gross National Income (GNI)")
    r_tor = find_row(rows, "Customs duties", "Traditional own resources")
    r_vat = find_row(rows, "Own resources based on VAT", "VAT-based own resource")
    r_gnir = find_row(rows, "Own resources based on GNI", "GNI-based own resource")
    r_plast = find_row(rows, "Own resources based on plastic")
    r_rebate = find_row(rows, "Gross reduction in the annual GNI-based contribution", "Lump Sum Reduction Granted")

    def cell(row, idx):
        return num(row[idx]) if (row is not None and idx is not None and idx < len(row)) else None

    rev_col = c_tot if year >= 2021 else c_eu
    exp_tot = cell(r_exp, c_tot)
    exp_ms = cell(r_exp, c_eu)
    exp_nl = cell(r_exp, c_nl)
    own_tot = cell(r_own, c_eu if year < 2021 else c_tot)
    own_nl = cell(r_own, c_nl)
    gni_nl = cell(r_gni, c_nl)

    eu_own_col = c_eu if year < 2021 else c_tot
    summary = {
        "year": year,
        "eu_scope": eu_label or "",
        "expenditure_total_m": exp_tot,
        "expenditure_eu_ms_m": exp_ms,
        "non_eu_m": cell(r_exp, c_noneu),
        "earmarked_m": cell(r_exp, c_ear),
        "expenditure_nl_m": exp_nl,
        "nl_share_of_eu_ms_pct": round(100 * exp_nl / exp_ms, 2) if (exp_nl is not None and exp_ms) else None,
        "ngeu_total_m": cell(r_ngeu, c_tot),
        "ngeu_eu_ms_m": cell(r_ngeu, c_eu),
        "ngeu_nl_m": cell(r_ngeu, c_nl),
        "own_resources_total_m": own_tot,
        "own_resources_nl_m": own_nl,
        "revenue_total_m": cell(r_rev, rev_col),
        "eu_customs_m": cell(r_tor, eu_own_col),
        "eu_vat_m": cell(r_vat, eu_own_col),
        "eu_gni_resource_m": cell(r_gnir, eu_own_col),
        "eu_plastics_m": cell(r_plast, eu_own_col),
        "eu_gni_m": cell(r_gni, c_eu),
        "nl_gni_m": gni_nl,
        "nl_own_resources_pct_gni": round(100 * own_nl / gni_nl, 2) if (own_nl is not None and gni_nl) else None,
        "nl_customs_m": cell(r_tor, c_nl),
        "nl_vat_m": cell(r_vat, c_nl),
        "nl_gni_resource_m": cell(r_gnir, c_nl),
        "nl_plastics_m": cell(r_plast, c_nl),
        "nl_rebate_m": cell(r_rebate, c_nl),
    }

    headings: list[dict] = []
    if year >= 2021:
        # Stop at TOTAL EXPENDITURE so we don't duplicate the NGEU block underneath
        for r in rows[hdr_idx + 1:]:
            c0 = str(r[0] or "").strip()
            if c0.upper() == "TOTAL EXPENDITURE":
                break
            if not CODE_RE.match(c0):
                continue
            lbl = str(r[1] or "").strip()
            if not lbl:
                continue
            headings.append({
                "code": c0,
                "label": " ".join(lbl.split()),
                "level": code_level(c0),
                "total_m": cell(r, c_tot),
                "earmarked_m": cell(r, c_ear),
                "ngeu_m": cell(r, c_ngeu),
                "non_eu_m": cell(r, c_noneu),
                "eu27_m": cell(r, c_eu),
                "nl_m": cell(r, c_nl),
            })

    ms_map: dict[str, dict] = {}
    for ms in EU27_CODES:
        if ms not in hdr:
            continue
        ci = hdr.index(ms)
        e_ms = cell(r_exp, ci)
        ng_ms = cell(r_ngeu, ci)
        ow_ms = cell(r_own, ci)
        cu_ms = cell(r_tor, ci)
        gn_ms = cell(r_gni, ci)
        ms_map[ms] = {
            "code": ms,
            "expenditure_m": e_ms,
            "ngeu_m": ng_ms,
            "own_resources_m": ow_ms,
            "customs_m": cu_ms,
            "vat_m": cell(r_vat, ci),
            "gni_resource_m": cell(r_gnir, ci),
            "plastics_m": cell(r_plast, ci),
            "rebate_m": cell(r_rebate, ci),
            "gni_m": gn_ms,
            "own_resources_pct_gni": round(100 * ow_ms / gn_ms, 2) if (ow_ms is not None and gn_ms) else None,
            "expenditure_pct_gni": round(100 * e_ms / gn_ms, 2) if (e_ms is not None and gn_ms) else None,
        }

    return summary, headings, ms_map


def main() -> int:
    if not DEFAULT_XLSX.exists():
        raise SystemExit(f"missing {DEFAULT_XLSX}")
    sha = hashlib.sha256(DEFAULT_XLSX.read_bytes()).hexdigest()
    wb = openpyxl.load_workbook(DEFAULT_XLSX, read_only=True, data_only=True)

    timeline: list[dict] = []
    headings_by_year: dict[str, list[dict]] = {}
    member_states: dict[str, list[dict]] = {}
    ms_timelines: dict[str, list[list]] = {ms: [] for ms in EU27_CODES}

    for y in range(2000, 2026):
        summary, headings, ms_map = parse_sheet(wb[str(y)], y)
        timeline.append(summary)
        if headings:
            headings_by_year[str(y)] = headings
        if y >= 2021 and ms_map:
            member_states[str(y)] = sorted(ms_map.values(), key=lambda m: -(m["expenditure_m"] or 0.0))
        for ms in EU27_CODES:
            row_ms = ms_map.get(ms)
            if row_ms and (row_ms["expenditure_m"] is not None or row_ms["own_resources_m"] is not None):
                ms_timelines[ms].append([y, row_ms["expenditure_m"], row_ms["own_resources_m"], row_ms["ngeu_m"]])

    payload = {
        "generated_by": "scripts/eu/ingest_budget_series.py",
        "source": {
            "title": "EU budget spending and revenue 2000–2025",
            "publisher": "European Commission (DG BUDG)",
            "url": SOURCE_URL,
            "licence": "Creative Commons Attribution 4.0 International (CC BY 4.0)",
            "sha256": sha,
            "unit": "EUR million",
            "caveat": (
                "Member State allocated expenditure excludes external action, administration, and unallocated "
                "items, and Traditional Own Resources (customs duties) reflect the port of entry (e.g. Rotterdam, "
                "Antwerp, Hamburg) rather than purely national tax incidence."
            ),
        },
        "years": [r["year"] for r in timeline],
        "timeline": timeline,
        "headings_by_year": headings_by_year,
        "member_states": member_states,
        "member_state_timelines": ms_timelines,
    }
    OUT_JSON.write_text(json.dumps(payload, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    last = timeline[-1]
    print(
        f"wrote {OUT_JSON}: {len(timeline)} years ({timeline[0]['year']}–{last['year']}), "
        f"{last['year']} total EUR {last['expenditure_total_m']:,.1f} m, NL allocated EUR {last['expenditure_nl_m']:,.1f} m, "
        f"NL own resources EUR {last['own_resources_nl_m']:,.1f} m"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
