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
    # 22 and 19 are the counts of entities the printed document carries, measured by an independent census of its
    # coordinates. The earlier values here, 19 and 15, came from a reader that dropped every row whose printed year
    # carried three or more footnote asterisks.
    assert ps["parties_entities"] == 22
    assert ps["foundations_entities"] == 19
    assert ed["parties"]["donations"]["summary"]["named_legal_donations_rows"] > 300
    assert ed["fts"]["eu_summary"]["distinct_beneficiaries"] > 20000
    assert [r["rung"] for r in ed["eca"]["rungs"]] == [1, 2, 3, 4, 5, 6]

    fts = json.loads((OUT / "eu-fts-2024.json").read_text(encoding="utf-8"))
    for row in fts["watch"]["rows"]:
        assert "Address" not in row
        assert "Postal code" not in row


def test_eu_political_profiles_and_ep_group_spectrum() -> None:
    don = json.loads((OUT / "eu-party-donations.json").read_text(encoding="utf-8"))
    ed = json.loads((OUT / "eu-data.json").read_text(encoding="utf-8"))

    for profiles in (don["political_profiles"], ed["parties"]["donations"]["political_profiles"]):
        assert len(profiles) == 12
        non_null = [
            p for p in profiles
            if isinstance(p.get("appf_programme"), str) and len(p["appf_programme"].strip()) > 20
        ]
        assert len(non_null) >= 10
        assert all(str(p.get("appf_url", "")).startswith("https://www.appf.europa.eu/") for p in profiles)

    groups = ed["parties"]["by_political_group"]
    assert len(groups) == 8
    assert [g["spectrum_order"] for g in groups] == list(range(1, 9))
    for g in groups:
        assert g["ep_group_abbr"] and g["ep_group"]
        assert g["party_abbrs"]
        assert g["ep_2025_total_eur"] == g["ep_2025_parties_eur"] + g["ep_2025_foundations_eur"]


def test_eu_lobbying_channels_battlegrounds_and_codex_case_study() -> None:
    lob = json.loads((OUT / "eu-lobbying.json").read_text(encoding="utf-8"))
    ed_lob = json.loads((OUT / "eu-data.json").read_text(encoding="utf-8"))["lobbying"]

    for payload in (lob, ed_lob):
        total_orgs = payload["summary"]["total_organisations"]

        by_ir = payload["by_interest_represented"]
        assert len(by_ir) == 3
        assert {r["short_key"] for r in by_ir} == {"commercial_member", "non_commercial", "client_advocacy"}
        assert sum(r["organisations"] for r in by_ir) == total_orgs
        non_comm = next(r for r in by_ir if r["short_key"] == "non_commercial")
        assert non_comm["cost_mid_eur"] == 0
        assert non_comm["declared_budget_eur"] > 0

        camps = payload["channels_by_camp"]
        assert len(camps) == 6
        assert sum(c["organisations"] for c in camps) == total_orgs
        for c in camps:
            assert all(k in c for k in ("ep_passes", "forums_orgs", "intergroup_orgs", "grants_orgs"))

        bgs = payload["policy_battlegrounds"]
        assert len(bgs) == 13
        bg_ids = {b["id"] for b in bgs}
        assert "csam_encryption" in bg_ids
        for b in bgs:
            assert b["total_orgs"] > 0
            assert str(b.get("oeil_url", "")).startswith("https://oeil.europarl.europa.eu/")

        cs = payload["codex_case_study"]
        assert cs["total_orgs"] > 100
        assert str(cs.get("oeil_url", "")).startswith("https://oeil.europarl.europa.eu/")
        assert str(cs.get("eurlex_url", "")).startswith("https://eur-lex.europa.eu/")
        for actor_key in (
            "child_safety_ngos",
            "digital_rights_privacy_ngos",
            "tech_telecom_industry",
            "think_tanks_research",
        ):
            actors = cs.get(actor_key) or []
            assert len(actors) > 0, f"expected {actor_key} to be populated"
            for actor in actors:
                assert actor.get("name") and actor.get("tr_url")


def _walk_json_urls_and_privacy(obj: object, path: str) -> None:
    forbidden = {"address", "postCode", "phone", "Address", "Postal code", "Phone"}
    if isinstance(obj, dict):
        for k, v in obj.items():
            assert k not in forbidden, f"forbidden privacy key {k!r} at {path}"
            if k == "tr_url" and v is not None:
                assert isinstance(v, str) and v.startswith("https://transparency-register.europa.eu/"), (
                    f"bad tr_url at {path}: {v!r}"
                )
            elif k == "website_url" and v is not None:
                assert isinstance(v, str) and (v.startswith("http://") or v.startswith("https://")), (
                    f"bad website_url at {path}: {v!r}"
                )
            elif k == "oeil_url" and v is not None:
                assert isinstance(v, str) and v.startswith("https://oeil.europarl.europa.eu/"), (
                    f"bad oeil_url at {path}: {v!r}"
                )
            elif k == "appf_url" and v is not None:
                assert isinstance(v, str) and v.startswith("https://www.appf.europa.eu/"), (
                    f"bad appf_url at {path}: {v!r}"
                )
            _walk_json_urls_and_privacy(v, f"{path}.{k}")
    elif isinstance(obj, list):
        for idx, item in enumerate(obj):
            _walk_json_urls_and_privacy(item, f"{path}[{idx}]")


def test_eu_all_json_urls_and_privacy_invariants() -> None:
    json_files = sorted(OUT.glob("eu-*.json"))
    assert json_files, "expected generated out/eu-*.json files"
    for path in json_files:
        data = json.loads(path.read_text(encoding="utf-8"))
        _walk_json_urls_and_privacy(data, path.name)
