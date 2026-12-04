"""Tests over the EU budget, EP party/foundation PDFs, APPF donations, Transparency Register, FTS privacy, and eu-data.json."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "out"
sys.path.insert(0, str(ROOT / "scripts" / "eu"))

import parse_ep_amounts  # noqa: E402


def test_parse_ep_amounts_regex_handles_zeros_footnotes_and_rejects_ungrouped() -> None:
    pat = parse_ep_amounts.AMOUNT
    for good in ("0", "0**", "305.740**", "1.170.746", "12.000.000", "999*"):
        assert pat.match(good), f"expected AMOUNT to match {good!r}"
    for bad in ("", "n/a", "1234", "12.34", "-500", "1.2345"):
        assert not pat.match(bad), f"expected AMOUNT to reject {bad!r}"


def test_rows_on_page_parses_single_digit_zero_and_ceiling_only_rows() -> None:
    blocks = [
        {"words": [(445.0, 100.0, "2023"), (490.0, 100.0, "314.872"), (535.0, 100.0, "0**")]},
        {"words": [(445.0, 120.0, "2024"), (490.0, 120.0, "1.200.000"), (535.0, 120.0, "1.100.000")]},
        {"words": [(445.0, 140.0, "2025"), (490.0, 140.0, "5.000.000")]},
    ]
    rows = parse_ep_amounts.rows_on_page(blocks)
    assert [r["year"] for r in rows] == [2023, 2024, 2025]
    assert rows[0]["amounts"] == [314872, 0]
    assert rows[1]["amounts"] == [1200000, 1100000]
    assert rows[2]["amounts"] == [5000000]


def test_eu_budget_series_all_27_member_states() -> None:
    bs = json.loads((OUT / "eu-budget-series.json").read_text(encoding="utf-8"))
    assert bs["years"] == list(range(2000, 2026))
    assert [r["year"] for r in bs["timeline"]] == bs["years"]
    latest = bs["timeline"][-1]
    assert latest["year"] == 2025
    assert latest["expenditure_total_m"] > 200_000
    assert len(bs["member_states"]["2025"]) == 27
    assert "NL" in {row["code"] for row in bs["member_states"]["2025"]}
    assert len(bs["member_state_timelines"]) == 27


def test_eu_party_donations_and_lobbying_privacy() -> None:
    don = json.loads((OUT / "eu-party-donations.json").read_text(encoding="utf-8"))
    assert don["summary"]["named_legal_donations_rows"] > 300
    assert don["summary"]["annual_parties_contrib_eur"] > 10_000_000
    assert don["statutory_rules"]["annual_donor_cap_eur"] == 18000

    lob = json.loads((OUT / "eu-lobbying.json").read_text(encoding="utf-8"))
    assert lob["summary"]["total_organisations"] > 17000
    assert lob["summary"]["total_ep_passes"] > 8000
    assert lob["think_tanks"]["summary"]["organisations"] > 700
    for list_key in ("top_spenders", "top_consultancies"):
        for item in lob[list_key]:
            assert "address" not in item and "postCode" not in item and "phone" not in item
    for item in lob["think_tanks"]["top_organisations"]:
        assert "address" not in item and "postCode" not in item and "phone" not in item


def test_eu_data_payload_and_fts_privacy() -> None:
    ed = json.loads((OUT / "eu-data.json").read_text(encoding="utf-8"))
    for key in ("budget", "parties", "think_tanks", "lobbying", "fts", "eca", "sources"):
        assert key in ed
    assert len(ed["sources"]) >= 6
    assert all(s.get("id") and s.get("url") and s.get("licence") for s in ed["sources"])

    ps = ed["parties"]["summary"]
    assert ps["parties_entities"] == 19
    assert ps["foundations_entities"] == 15
    assert ed["parties"]["donations"]["summary"]["named_legal_donations_rows"] > 300
    assert ed["fts"]["eu_summary"]["distinct_beneficiaries"] > 20000
    assert [r["rung"] for r in ed["eca"]["rungs"]] == [1, 2, 3, 4, 5, 6]

    fts = json.loads((OUT / "eu-fts-2024.json").read_text(encoding="utf-8"))
    for row in fts["watch"]["rows"]:
        assert "Address" not in row
        assert "Postal code" not in row
