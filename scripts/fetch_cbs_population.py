#!/usr/bin/env python3
"""Fetch official Netherlands population and household counts from CBS StatLine (37296ned, CC-BY 4.0).

Produces out/cbs-population.json for the per-resident and per-household lens on state.html.
"""
from __future__ import annotations

import datetime
import json
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "out" / "cbs-population.json"
CBS_URL = "https://opendata.cbs.nl/ODataApi/odata/85496NED/TypedDataSet"


def main() -> int:
    # Fetch recent years (2020-2025+) from CBS 85496NED (Bevolking; kerncijfers)
    r = requests.get(
        CBS_URL,
        params={"$select": "Perioden,TotaleBevolking_1,TotaalHuishoudens_60"},
        timeout=30,
    )
    r.raise_for_status()
    rows = r.json().get("value", [])

    by_year: dict[str, dict] = {}
    for row in rows:
        per = str(row.get("Perioden") or "").strip()
        if not per.endswith("JJ00"):
            continue
        yr_s = per[:4]
        if not yr_s.isdigit() or int(yr_s) < 2020:
            continue
        pop = row.get("TotaleBevolking_1")
        hh_k = row.get("TotaalHuishoudens_60")
        if pop is None:
            continue
        by_year[yr_s] = {
            "year": int(yr_s),
            "population": int(round(float(pop))),
            # TotaalHuishoudens_60 is published by CBS in thousands (x 1,000)
            "households": int(round(float(hh_k) * 1000)) if hh_k is not None else None,
        }

    if not by_year:
        raise RuntimeError("No recent CBS population rows returned from 85496NED")

    latest_yr = max(by_year.keys())
    latest = by_year[latest_yr]
    # Ensure households falls back to latest non-null year if latest year lacks households
    if latest["households"] is None:
        for y in sorted(by_year.keys(), reverse=True):
            if by_year[y]["households"] is not None:
                latest["households"] = by_year[y]["households"]
                latest["households_year"] = int(y)
                break

    payload = {
        "generated_by": "scripts/fetch_cbs_population.py",
        "retrieved_at": datetime.date.today().isoformat(),
        "source": {
            "publisher": "CBS StatLine — Bevolking; kerncijfers (85496NED)",
            "url": "https://opendata.cbs.nl/statline/#/CBS/nl/dataset/85496NED/table",
            "api_url": CBS_URL,
            "licence": "CC-BY 4.0 (Centraal Bureau voor de Statistiek)",
            "note": (
                "Official 1 January population and private household counts. For budget years beyond the "
                "latest published CBS count (e.g. 2026-2027 proposed budgets), the latest published CBS "
                "denominator is used and labelled."
            ),
        },
        "latest": latest,
        "by_year": by_year,
    }
    OUT.write_text(json.dumps(payload, indent=1, ensure_ascii=False), encoding="utf-8")
    print(
        f"wrote {OUT}: latest={latest_yr}, pop={latest['population']:,}, "
        f"households={latest['households']:,} ({len(by_year)} years)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
