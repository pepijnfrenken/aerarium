#!/usr/bin/env python3
"""Fetch multi-year Rijksbegroting chapter spending (2024-2027) from rijksfinancien.nl open data (CC-0).

Produces out/budget-trajectory.json carrying BOTH realised accounts (JV) and proposed budgets (OWB)
separately so year-over-year shifts are always compared within the SAME phase:
  * Realised shift:   2024 JV  -> 2025 JV
  * Budget shift:     2025 OWB -> 2026 OWB
  * Plan shift:       2026 OWB -> 2027 OWB
  * 2-year plan:      2025 OWB -> 2027 OWB

Uses the exact same expenditure-axis (vuo='U') and instrument_class() rules as scripts/govrun.py.
"""
from __future__ import annotations

import datetime
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import requests

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "out" / "budget-trajectory.json"
BUDGET_URL = "https://www.rijksfinancien.nl/open-data/api/json/budgettaire_tabellen"
USER_AGENT = "aerarium/0.1 (public-register join; provenance research)"

CHAPTERS = [
    "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X",
    "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX",
    "XXI", "XXII", "XXIII",
    "A", "B", "C", "D", "E", "F", "G", "H", "J", "K", "L", "M",
]
YEARS = [2024, 2025, 2026, 2027]


def instrument_class(instr: str | None) -> str:
    """Exact same classification as scripts/govrun.py."""
    i = (instr or "").lower()
    if "ontvangsten" in i:
        return "receipts"
    if "andere" in i and "begroting" in i:
        return "inter_chapter_transfer"
    if i in (
        "leningen",
        "mutaties in rekening-courant en deposito's",
        "vermogensverschaffing/-onttrekking",
        "storting/onttrekking begrotingsreserve",
    ):
        return "financial_transaction"
    return "expenditure"


def parse_amount(v: Any) -> float | None:
    if v is None or v == "":
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def fetch_one(year: int, chapter: str) -> tuple[int, str, list[dict], str | None]:
    sess = requests.Session()
    sess.headers.update({"User-Agent": USER_AGENT})
    last_err = None
    for attempt in range(1, 4):
        try:
            r = sess.get(BUDGET_URL, params={"year": year, "chapter": chapter}, timeout=60)
            if r.status_code == 404:
                return year, chapter, [], None
            if r.status_code >= 500 or r.status_code == 429:
                last_err = f"HTTP {r.status_code}"
                time.sleep(attempt * 1.5)
                continue
            r.raise_for_status()
            data = r.json()
            return year, chapter, (data if isinstance(data, list) else []), None
        except Exception as exc:
            last_err = str(exc)[:80]
            time.sleep(attempt * 1.5)
    return year, chapter, [], last_err


def aggregate_rows(rows: list[dict], target_fase: str) -> dict[str, Any] | None:
    seen: set[str] = set()
    axis_k = 0.0
    prog_k = 0.0
    fin_k = 0.0
    inter_k = 0.0
    pers_k = 0.0
    pers_rows = 0
    n_rows = 0
    name = ""
    by_art: dict[str, dict[str, Any]] = {}
    by_instr: dict[str, float] = {}

    for row in rows:
        if not isinstance(row, dict):
            continue
        if (row.get("fase") or "").strip().upper() != target_fase:
            continue
        if (row.get("vuo") or "").strip().upper() != "U":
            continue
        key = json.dumps(row, sort_keys=True, ensure_ascii=False)
        if key in seen:
            continue
        seen.add(key)

        amt = parse_amount(row.get("bedrag"))
        if amt is None:
            continue
        n_rows += 1
        if not name and row.get("hoofdstuk_naam"):
            name = str(row["hoofdstuk_naam"]).strip()

        instr = (
            row.get("instrument_of_uitsplitsing_apparaat_naam")
            or row.get("instrument_naam")
            or ""
        ).strip()
        cls = instrument_class(instr)
        axis_k += amt
        if cls == "expenditure":
            prog_k += amt
            art_nr = str(row.get("artikel_nummer") or "").strip()
            art_nm = str(row.get("artikel_naam") or "(overig)").strip()
            art_key = f"{art_nr} · {art_nm}" if art_nr else art_nm
            if art_key not in by_art:
                by_art[art_key] = {"nr": art_nr, "name": art_nm, "amount_k": 0.0, "parts": {}}
            by_art[art_key]["amount_k"] += amt
            part_nm = str(row.get("artikelonderdeel_naam") or "").strip()
            if part_nm and part_nm != art_nm:
                by_art[art_key]["parts"][part_nm] = by_art[art_key]["parts"].get(part_nm, 0.0) + amt
            instr_lbl = instr or "(niet gespecificeerd)"
            by_instr[instr_lbl] = by_instr.get(instr_lbl, 0.0) + amt
        elif cls == "financial_transaction":
            fin_k += amt
        elif cls == "inter_chapter_transfer":
            inter_k += amt

        if instr == "Personele uitgaven":
            pers_k += amt
            pers_rows += 1

    if n_rows == 0:
        return None

    articles = []
    for a in sorted(by_art.values(), key=lambda x: x["amount_k"], reverse=True):
        if abs(a["amount_k"]) < 100:  # skip tiny <€100k rounding noise
            continue
        parts = [
            {"name": pk, "amount_k": round(pv)}
            for pk, pv in sorted(a["parts"].items(), key=lambda kv: kv[1], reverse=True)
            if abs(pv) >= 100
        ][:6]
        articles.append({
            "nr": a["nr"],
            "name": a["name"],
            "amount_k": round(a["amount_k"]),
            "parts": parts,
        })

    instruments = [
        {"name": ik, "amount_k": round(iv)}
        for ik, iv in sorted(by_instr.items(), key=lambda kv: kv[1], reverse=True)
        if abs(iv) >= 100
    ][:10]

    return {
        "name": name,
        "rows": n_rows,
        "axis_k": round(axis_k),
        "programme_k": round(prog_k),
        "non_programme_k": round(axis_k - prog_k),
        "financial_k": round(fin_k),
        "inter_chapter_k": round(inter_k),
        "personnel_k": round(pers_k) if pers_rows > 0 else None,
        "articles": articles[:12],
        "instruments": instruments,
    }


def main() -> int:
    raw_by_yc: dict[tuple[int, str], list[dict]] = {}
    errors: list[str] = []
    tasks = [(yr, ch) for yr in YEARS for ch in CHAPTERS]
    print(f"Fetching {len(tasks)} chapter-years from rijksfinancien.nl (CC-0)...", flush=True)

    with ThreadPoolExecutor(max_workers=4) as pool:
        futs = [pool.submit(fetch_one, yr, ch) for yr, ch in tasks]
        for fut in as_completed(futs):
            yr, ch, rows, err = fut.result()
            if err:
                errors.append(f"{yr} {ch}: {err}")
            if rows:
                raw_by_yc[(yr, ch)] = rows

    if errors:
        print(f"WARNINGS ({len(errors)} fetch errors):", file=sys.stderr)
        for e in errors[:10]:
            print("  ", e, file=sys.stderr)

    # Build phase-tagged series: 2024_JV, 2025_JV, 2025_OWB, 2026_OWB, 2027_OWB
    series_spec = [
        ("2024_JV", 2024, "JV", "realised"),
        ("2025_JV", 2025, "JV", "realised"),
        ("2025_OWB", 2025, "OWB", "proposed_budget"),
        ("2026_OWB", 2026, "OWB", "proposed_budget"),
        ("2027_OWB", 2027, "OWB", "proposed_plan"),
    ]

    series_out: dict[str, Any] = {}
    chapter_names: dict[str, str] = {}

    for key, yr, fase, status in series_spec:
        ch_list = []
        nat_axis = nat_prog = nat_fin = nat_inter = nat_pers = 0

        for ch in CHAPTERS:
            rows = raw_by_yc.get((yr, ch), [])
            agg = aggregate_rows(rows, fase)
            if not agg:
                continue
            if agg["name"]:
                chapter_names[ch] = agg["name"]
            ch_list.append({
                "chapter": ch,
                "name": agg["name"] or chapter_names.get(ch, ch),
                "fase": fase,
                "spending_k": agg["programme_k"],
                "axis_k": agg["axis_k"],
                "non_spending_k": agg["non_programme_k"],
                "personnel_k": agg["personnel_k"],
                "articles": agg["articles"],
                "instruments": agg["instruments"],
            })
            nat_axis += agg["axis_k"]
            nat_prog += agg["programme_k"]
            nat_fin += agg["financial_k"]
            nat_inter += agg["inter_chapter_k"]
            nat_pers += agg["personnel_k"] or 0

        ch_list.sort(key=lambda x: x["spending_k"], reverse=True)
        series_out[key] = {
            "key": key,
            "year": yr,
            "fase": fase,
            "status": status,
            "chapters_count": len(ch_list),
            "national": {
                "expenditure_axis_k": nat_axis,
                "programme_k": nat_prog,
                "financial_k": nat_fin,
                "interchapter_k": nat_inter,
                "personnel_k": nat_pers,
            },
            "chapters": ch_list,
        }
        print(
            f"  {key:<8} ({status:<15}): {len(ch_list):>2} chapters, "
            f"axis={nat_axis/1e6:>6.1f}bn, prog={nat_prog/1e6:>6.1f}bn, pers={nat_pers/1e6:>5.2f}bn"
        )

    payload = {
        "generated_by": "scripts/fetch_budget_series.py",
        "retrieved_at": datetime.date.today().isoformat(),
        "fetch_errors": errors,
        "source": {
            "url": BUDGET_URL,
            "licence": "CC-0 / publiek domein (Ministerie van Financien)",
            "unit": "EUR thousand (vuo = U, expenditure axis only)",
            "note": (
                "2024 and 2025 carry realised accounts (JV). 2025, 2026 and 2027 carry proposed budgets (OWB), "
                "which are plans/ceilings and NOT realised expenditure. Note that from 2025 OWB onward, "
                "Chapter XVI (VWS) includes premium-financed healthcare (Zvw/Wlz, ~EUR 100 bn) inside OWB "
                "while JV still reports only the ~EUR 16 bn appropriated budget, and from 2025 onward new "
                "ministries XX (Asiel en Migratie), XXII (VRO) and XXIII (Klimaat en Groene Groei) split "
                "off from VI (JenV), VII (BZK) and XIII (EZ). Always compare within the same phase."
            ),
        },
        "series": series_out,
    }
    OUT.write_text(json.dumps(payload, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"wrote {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
