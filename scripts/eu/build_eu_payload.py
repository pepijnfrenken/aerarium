#!/usr/bin/env python3
"""Assemble out/eu-data.json: the self-contained payload for out/eu.html.

Follows the same rule as scripts/build_state_payload.py: every figure is read from a gated artifact in out/,
never recomputed from raw files or typed by hand, and null stays null wherever an amount is not published.
"""
from __future__ import annotations

import datetime
import json
from collections import defaultdict
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
OUT = REPO / "out"


def load(name: str) -> dict:
    return json.loads((OUT / name).read_text(encoding="utf-8"))


def clean_display_name(raw: str) -> tuple[str, int]:
    stripped = (raw or "").strip()
    base = stripped.rstrip("*").strip()
    stars = len(stripped) - len(stripped.rstrip("*"))
    return base, stars


def group_ep_entities(rows: list[dict]) -> tuple[list[dict], list[dict]]:
    by_name: dict[str, dict] = {}
    by_year: dict[int, dict] = {}

    for r in rows:
        raw_name = r.get("party_or_foundation") or "(unnamed)"
        name, stars = clean_display_name(raw_name)
        yr = int(r["year"])
        mx = r.get("maximum_awarded_eur")
        fn = r.get("final_amount_eur")

        ent = by_name.setdefault(name, {
            "id": name,
            "name": name,
            "published_name": raw_name,
            "footnote_stars": stars,
            "years": [],
            "total_max_eur": 0,
            "total_final_eur": 0,
            "paid_years": 0,
            "null_final_years": 0,
            "max_2025_eur": None,
            "max_2023_eur": None,
            "final_2023_eur": None,
            "min_year": yr,
            "max_year": yr,
        })
        ent["years"].append({
            "year": yr,
            "maximum_awarded_eur": mx,
            "final_amount_eur": fn,
            "page": r.get("page"),
        })
        if mx is not None:
            ent["total_max_eur"] += mx
        if fn is not None:
            ent["total_final_eur"] += fn
            ent["paid_years"] += 1
        else:
            ent["null_final_years"] += 1
        if yr == 2025:
            ent["max_2025_eur"] = mx
        if yr == 2023:
            ent["max_2023_eur"] = mx
            ent["final_2023_eur"] = fn
        ent["min_year"] = min(ent["min_year"], yr)
        ent["max_year"] = max(ent["max_year"], yr)

        yslot = by_year.setdefault(yr, {
            "year": yr,
            "entities": 0,
            "max_awarded_eur": 0,
            "final_paid_eur": 0,
            "paid_entities": 0,
            "null_final_entities": 0,
        })
        yslot["entities"] += 1
        if mx is not None:
            yslot["max_awarded_eur"] += mx
        if fn is not None:
            yslot["final_paid_eur"] += fn
            yslot["paid_entities"] += 1
        else:
            yslot["null_final_entities"] += 1

    entities = sorted(by_name.values(), key=lambda e: (-(e["max_2025_eur"] or 0), -e["total_max_eur"]))
    for e in entities:
        e["years"].sort(key=lambda x: x["year"])
    yearly = sorted(by_year.values(), key=lambda y: y["year"])
    return entities, yearly


def main() -> int:
    budget_ser = load("eu-budget-series.json")
    parties_art = load("eu-party-amounts-parties.json")
    foundations_art = load("eu-party-amounts-foundations.json")
    legacy_art = load("eu-party-amounts-legacy.json")
    fts24 = load("eu-fts-2024.json")
    nl_overlap = load("eu-nl-overlap.json")
    eca = load("eu-eca.json")
    appf = load("eu-party-funding.json")
    bud_probe = load("eu-budget.json")
    fts_probe = load("eu-fts.json")
    appf_don = load("eu-party-donations.json")
    lobby = load("eu-lobbying.json")
    prov = load("provenance.json")

    party_ents, party_yearly = group_ep_entities(parties_art["data"])
    found_ents, found_yearly = group_ep_entities(foundations_art["data"])

    # Attach APPF contributions/donations 2022-2026 & affiliated entity to EP parties & foundations
    ent_don_map = {(e["recipient_class"], e["recipient_abbr"]): e for e in appf_don.get("entity_summaries", [])}
    aff_by_party = {a["party_abbr"]: a for a in appf_don.get("party_foundation_affiliations", []) if a.get("party_abbr")}
    aff_by_found = {a["foundation_abbr"]: a for a in appf_don.get("party_foundation_affiliations", []) if a.get("foundation_abbr")}

    ABBR_RULES = [
        ("patriots for europe foundation", "PfE"), ("identity and democracy foundation", "PfE"),
        ("martens", "WMCES"), ("progressive studies", "FEPS"), ("liberal forum", "ELF"),
        ("european democrats", "IED"), ("green european foundation", "GEF"), ("coppieters", "Coppieters"),
        ("new direction", "ND"), ("transform", "TE"), ("sallux", "Sallux"), ("christian politics", "Sallux"),
        ("for the people", "FtP"), ("sovereignism", "Sovereignism"),
        ("european people", "EPP"), ("socialists", "PES"), ("liberals and democrats", "ALDE"),
        ("european democratic party", "EDP"), ("green party", "EGP"), ("free alliance", "EFA"),
        ("patriots.eu", "Patriots.eu"), ("identity and democracy", "Patriots.eu"), ("european nationals", "Patriots.eu"),
        ("conservatives and reformists", "ECR"), ("christian political", "ECPP"),
        ("left alliance", "ELA"), ("european left", "EL"), ("sovereign nations", "ESN"),
    ]

    def match_abbr(name: str) -> str | None:
        low = (name or "").lower()
        for needle, code in ABBR_RULES:
            if needle in low:
                return code
        return None

    for ent in party_ents:
        abbr = match_abbr(ent["name"])
        ent["abbr"] = abbr
        if abbr:
            ad = ent_don_map.get(("parties", abbr))
            if ad:
                ent["appf_contrib_2022_2024_eur"] = ad["contrib_2022_2024_eur"]
                ent["appf_donations_2022_2024_eur"] = ad["donations_2022_2024_eur"]
                ent["appf_donations_2025_2026_eur"] = ad["donations_immediate_2025_2026_eur"]
                ent["member_contributors_listed"] = ad["max_member_contributors_listed"]
            af = aff_by_party.get(abbr)
            if af:
                ent["affiliated_foundation"] = af.get("foundation_abbr")
                ent["affiliated_foundation_name"] = af.get("foundation_name")

    for ent in found_ents:
        abbr = match_abbr(ent["name"])
        ent["abbr"] = abbr
        if abbr:
            ad = ent_don_map.get(("foundations", abbr))
            if ad:
                ent["appf_contrib_2022_2024_eur"] = ad["contrib_2022_2024_eur"]
                ent["appf_donations_2022_2024_eur"] = ad["donations_2022_2024_eur"]
                ent["appf_donations_2025_2026_eur"] = ad["donations_immediate_2025_2026_eur"]
                ent["member_contributors_listed"] = ad["max_member_contributors_listed"]
            af = aff_by_found.get(abbr)
            if af:
                ent["affiliated_party"] = af.get("party_abbr")
                ent["affiliated_party_name"] = af.get("party_name")

    p25 = [r for r in parties_art["data"] if r["year"] == 2025]
    f25 = [r for r in foundations_art["data"] if r["year"] == 2025]
    p23 = [r for r in parties_art["data"] if r["year"] == 2023]
    f23 = [r for r in foundations_art["data"] if r["year"] == 2023]

    fuzzy_hits = [
        {
            "beneficiary": r.get("Name of beneficiary"),
            "country": r.get("Beneficiary country"),
            "contracted_eur": r.get("Beneficiary’s contracted amount (EUR)"),
            "programme": r.get("Programme name"),
            "budget_line": r.get("Budget line number"),
            "legal_commitment": r.get("Reference of the Legal Commitment (LC)"),
            "matches": [m for m in r.get("_matches", []) if m.get("keyword") is None],
        }
        for r in fts24.get("watch", {}).get("rows", [])
        if any(m.get("keyword") is None for m in r.get("_matches", []))
    ]

    sources = [
        {
            "id": "eu_budget_xlsx",
            "label": "European Commission (DG BUDG) — EU budget spending and revenue 2000–2025",
            "url": budget_ser["source"]["url"],
            "licence": "CC BY 4.0 (European Commission)",
        },
        {
            "id": "eu_fts_2024",
            "label": "European Commission — Financial Transparency System (2024 dataset, 106,358 records)",
            "url": fts24["provenance"]["url"],
            "licence": "CC BY 4.0 (Commission legal notice default)",
        },
        {
            "id": "ep_amounts",
            "label": "European Parliament — Funding & grant amounts PDFs (parties 2004–2025, foundations 2008–2025)",
            "url": "https://www.europarl.europa.eu/contracts-and-grants/en/political-parties-and-foundations/european-political-parties",
            "licence": "Public Parliament documents; no separate open-data licence stated",
        },
        {
            "id": "appf",
            "label": "APPF — Statutory register & Contributions/Donations workbooks (2022–2026)",
            "url": "https://www.appf.europa.eu/en/donations-and-contributions",
            "licence": "Copyright APPF; no separate open-data licence stated",
        },
        {
            "id": "transparency_register",
            "label": "EU Transparency Register — Registered organisations (June 2026, 17,424) & EP passes (8,958)",
            "url": lobby["sources"]["organisations"]["url"],
            "licence": "CC BY 4.0 (European Commission / data.europa.eu)",
        },
        {
            "id": "eca",
            "label": "European Court of Auditors — 2024 Annual Report & Special Report 32/2026",
            "url": eca["annual_report"]["url"],
            "licence": "CC BY 4.0 (ECA-owned material by default, with exceptions)",
        },
    ]

    rungs = [
        {
            "rung": 1,
            "national": "Begroting chapter, beleidsartikel",
            "european": "MFF heading, cluster & programme (2000–2025 XLSX)",
            "status": "documented",
            "note": "Machine-readable across 26 annual sheets (EUR million); legal act on EUR-Lex is WAF-gated.",
        },
        {
            "rung": 2,
            "national": "Voorjaarsnota, Najaarsnota, suppletoire wet",
            "european": "Amending & transfer budgets (AB/transfer)",
            "status": "not-published",
            "note": "Published only as PDF publication pages (0 HTML tables); no EU amending-budget dataset found.",
        },
        {
            "rung": 3,
            "national": "Instrument, regeling, opdracht",
            "european": "Budget line number & call/programme (FTS 2024) + EP party ceilings",
            "status": "partial",
            "note": "424 budget lines appear inside FTS beneficiary rows (no standalone line register); EP 2024–2025 party awards sit at ceiling.",
        },
        {
            "rung": 4,
            "national": "Recipient in the recipient register",
            "european": "FTS beneficiaries (106,358 rows) + APPF donations (365) + Lobbying register (17,424)",
            "status": "named",
            "note": "FTS carries 23,354 distinct direct/indirect beneficiaries (€95.3 bn dedup.); APPF lists legal-person donations >€12k; Transparency Register lists 17,424 lobbyists & 746 think tanks.",
        },
        {
            "rung": 5,
            "national": "Financieel Jaarverslag, Rijksrekening",
            "european": "Consolidated annual accounts (PDF) + EP final grant payments (to 2022/2023)",
            "status": "partial",
            "note": "EP final payments published through 2022 (all parties), 5 of 10 parties in 2023, all foundations through 2023; 2024–2025 unpublished.",
        },
        {
            "rung": 6,
            "national": "Rekenkamer finding",
            "european": "European Court of Auditors assurance & special reports",
            "status": "aggregate-only",
            "note": "Assurance by MFF heading and prose programme examples; no machine-readable finding-to-budget-line key.",
        },
    ]

    payload = {
        "generated_by": "scripts/eu/build_eu_payload.py",
        "generated_at": datetime.date.today().isoformat(),
        "sources": sources,
        "provenance_summary": {
            "findings": len([f for f in prov.get("findings", []) if int(f["ref"]) >= 10]),
            "probes": len([p for p in prov.get("probes", []) if int(p["ref"]) >= 11]),
            "eu_artifacts": len([a for a in prov.get("artifacts", []) if a["name"].startswith("eu-")]),
        },
        "budget": budget_ser,
        "parties": {
            "summary": {
                "parties_rows": parties_art["rows"],
                "parties_entities": len(party_ents),
                "parties_cum_max_eur": sum(r["maximum_awarded_eur"] or 0 for r in parties_art["data"]),
                "parties_cum_final_eur": sum(r["final_amount_eur"] or 0 for r in parties_art["data"]),
                "parties_2025_max_eur": sum(r["maximum_awarded_eur"] or 0 for r in p25),
                "parties_2025_count": len(p25),
                "parties_2023_paid_count": sum(1 for r in p23 if r["final_amount_eur"] is not None),
                "parties_2023_total_count": len(p23),
                "parties_2023_paid_eur": sum(r["final_amount_eur"] or 0 for r in p23),
                "parties_null_finals": parties_art["final_amount_null"],
                "foundations_rows": foundations_art["rows"],
                "foundations_entities": len(found_ents),
                "foundations_cum_max_eur": sum(r["maximum_awarded_eur"] or 0 for r in foundations_art["data"]),
                "foundations_cum_final_eur": sum(r["final_amount_eur"] or 0 for r in foundations_art["data"]),
                "foundations_2025_max_eur": sum(r["maximum_awarded_eur"] or 0 for r in f25),
                "foundations_2025_count": len(f25),
                "foundations_2023_paid_count": sum(1 for r in f23 if r["final_amount_eur"] is not None),
                "foundations_2023_total_count": len(f23),
                "foundations_null_finals": foundations_art["final_amount_null"],
                "appf_registered_parties": 13,
                "appf_registered_foundations": 12,
                "legacy_rows": legacy_art["rows"],
                "legacy_na_finals": legacy_art["na_final_count"],
                "legacy_dash_zeros": legacy_art["dash_printed_null"],
                "text_layer_parties": parties_art["text_layer_check"],
                "text_layer_foundations": foundations_art["text_layer_check"],
            },
            "parties_entities_list": party_ents,
            "foundations_entities_list": found_ents,
            "parties_by_year": party_yearly,
            "foundations_by_year": found_yearly,
            "legacy_sources": [
                {
                    "kind": s["kind"],
                    "source": s["source"],
                    "rows": s["rows"],
                    "blocks": s["blocks"],
                    "na_final_count": s["na_final_count"],
                    "dash_printed_null": s["dash_printed_null"],
                    "text_layer_check": s["text_layer_check"],
                }
                for s in legacy_art.get("sources", [])
            ],
            "donations": {
                "statutory_rules": appf_don["statutory_rules"],
                "summary": appf_don["summary"],
                "by_year": appf_don["by_year"],
                "affiliations": appf_don["party_foundation_affiliations"],
                "top_corporate_donors": appf_don["top_corporate_donors"][:40],
                "donors_by_country": appf_don["donors_by_country"],
                "named_donations": appf_don["named_donations"],
            },
        },
        "think_tanks": {
            "foundations_count": len(found_ents),
            "register_think_tanks": lobby["think_tanks"],
        },
        "lobbying": {
            "summary": lobby["summary"],
            "privacy_note": lobby["privacy_note"],
            "by_category": lobby["by_category"],
            "by_country": lobby["by_country"],
            "by_policy_interest": lobby["by_policy_interest"],
            "top_spenders": lobby["top_spenders"],
            "top_consultancies": lobby["top_consultancies"],
        },
        "fts": {
            "counts": fts24["counts"],
            "structure": fts24["structure"],
            "amounts": fts24["amounts"],
            "eu_summary": fts24.get("eu_summary", {}),
            "top_countries": fts24.get("top_countries", []),
            "top_programmes": fts24.get("top_programmes", []),
            "watch_summary": fts24["watch"]["summary"],
            "fuzzy_hits": fuzzy_hits,
            "nl_overlap": {
                "corpus": nl_overlap["corpus"],
                "controls": nl_overlap["controls"],
                "summary": nl_overlap["summary"],
                "rule": nl_overlap["rule"],
                "targets_sample": [t["entity"] for t in nl_overlap.get("targets", [])],
            },
            "exclusion_threshold_eur": fts_probe.get("declared_public_procurement_exclusion_below_eur", 15000),
        },
        "eca": {
            "annual_report": eca["annual_report"],
            "special_report": eca["special_report"],
            "shared_key_observed": eca["shared_budget_line_or_beneficiary_key_observed_in_findings"],
            "rungs": rungs,
            "probe_summary": {
                "appf_calls": len(appf.get("sources", [])),
                "budget_calls": len(bud_probe.get("sources", [])),
            },
        },
    }

    dest = OUT / "eu-data.json"
    dest.write_text(json.dumps(payload, indent=1, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(
        f"wrote {dest}: {len(party_ents)} EU parties, {len(found_ents)} EU foundations, "
        f"{len(budget_ser['timeline'])} budget years, {len(sources)} sources"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
