#!/usr/bin/env python3
"""Assemble the state-side payload the page renders.

The ledger page is self-contained: it makes no network requests and works from `file://`, so anything it draws has
to travel inside the HTML. The existing payload is `view-data.json` (the party side). This writes a second,
separate payload for the state side, drawing only on artifacts that already carry a gate:

  out/govrun.json       what a ministry spends, on the expenditure axis
  out/overshoots.json   every chapter x instrument overshoot and its class
  out/rekenkamer.json   the rung-6 publication register

Nothing here is recomputed from the store, and nothing is typed in by hand: every figure is read from the artifact
that records it, so a correction upstream moves the page. Where an artifact says a thing is unmeasured (no PDF
text read), that state is carried through as `null` rather than as a zero.
"""
from __future__ import annotations

import json
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
OUT = REPO / "out"


def load(name: str) -> dict:
    return json.loads((OUT / name).read_text(encoding="utf-8"))


def main() -> int:
    gov = load("govrun.json")
    ovr = load("overshoots.json")
    rk = load("rekenkamer.json")

    national = gov.get("national", {})
    per_chapter = gov.get("per_chapter", [])
    # Largest chapters by programme spending, which is the comparable figure: a chapter total still carries
    # receipts, financial transactions and transfers to other chapters.
    ranked = sorted(
        [c for c in per_chapter if (c.get("expenditure_k") or 0) > 0],
        key=lambda c: c.get("expenditure_k") or 0, reverse=True,
    )[:8]

    cov = ovr["coverage"]
    cls = ovr["by_class"]
    rk_counts = rk["counts"]
    rk_cov = rk["coverage"]

    prov_path = OUT / "provenance.json"
    prov = json.loads(prov_path.read_text(encoding="utf-8")) if prov_path.exists() else None
    traj_path = OUT / "budget-trajectory.json"
    traj = json.loads(traj_path.read_text(encoding="utf-8")) if traj_path.exists() else None
    cbs_path = OUT / "cbs-population.json"
    cbs = json.loads(cbs_path.read_text(encoding="utf-8")) if cbs_path.exists() else None
    rk_verdicts_path = OUT / "rekenkamer-verdicts-2025.json"
    rk_verdicts = json.loads(rk_verdicts_path.read_text(encoding="utf-8")) if rk_verdicts_path.exists() else None
    rev_path = OUT / "revenues.json"
    rev = json.loads(rev_path.read_text(encoding="utf-8")) if rev_path.exists() else None
    ovh_path = OUT / "overhead.json"
    ovh = json.loads(ovh_path.read_text(encoding="utf-8")) if ovh_path.exists() else None

    # Each page declares the sources it draws on. The party page's strip described the party registers only, and this
    # payload carried no provenance of its own, so a reader of the state side had no list of what it was built from.
    sources = [
        {"id": "rijksfinancien", "label": "Rijksfinancien open data — begroting and jaarverslag tables",
         "url": "https://www.rijksfinancien.nl/open-data",
         "licence": "CC-0 / publiek domein (Ministerie van Financien)"},
        {"id": "rekenkamer", "label": "Rekenkamer publicatie-index (sitemap, titles only) + 2025 Verantwoordingsonderzoek HTML summaries",
         "url": "https://www.rekenkamer.nl",
         "licence": "Geen licentieverklaring aangetroffen; publicatie is wettelijk voorgeschreven"},
        {"id": "cbs", "label": "CBS StatLine — Bevolking; kerncijfers (85496NED, residents & households)",
         "url": "https://opendata.cbs.nl/statline/#/CBS/nl/dataset/85496NED/table",
         "licence": "CC-BY 4.0 (Centraal Bureau voor de Statistiek)"},
        {"id": "cbs_taxes", "label": "CBS StatLine — Overheid; ontvangen belastingen en wettelijke premies (84120NED, 2020–2025)",
         "url": "https://opendata.cbs.nl/statline/#/CBS/nl/dataset/84120NED/table",
         "licence": "CC-BY 4.0 (Centraal Bureau voor de Statistiek)"},
        {"id": "cbs_hh", "label": "CBS StatLine — Inkomen van huishoudens; inkomensbestanddelen (84493NED, 2024)",
         "url": "https://opendata.cbs.nl/statline/#/CBS/nl/dataset/84493NED/table",
         "licence": "CC-BY 4.0 (Centraal Bureau voor de Statistiek)"},
        {"id": "cbs_origin", "label": "CBS StatLine — Arbeidsdeelname; herkomst (85456NED, 2025)",
         "url": "https://opendata.cbs.nl/statline/#/CBS/nl/dataset/85456NED/table",
         "licence": "CC-BY 4.0 (Centraal Bureau voor de Statistiek)"},
        {"id": "partijfinanciering", "label": "Dashboard partijfinanciering — uitgekeerde subsidies (chapter VII only)",
         "url": "https://www.partijfinanciering.nl/dashboard/subsidies",
         "licence": "Geen licentieverklaring aangetroffen; publicatie is wettelijk voorgeschreven (Wfpp art. 21 en 30)"},
    ]
    payload = {
        "generated_by": "scripts/build_state_payload.py",
        "generated_at": __import__("datetime").date.today().isoformat(),
        "sources": sources,
        # The page's route back to its own documents: findings and probes parsed from docs/INDEX.md, artifacts read
        # off out/. None means the step has not run, which the page renders as an absence rather than an empty list.
        "provenance": prov,
        "trajectory": traj,
        "population": cbs,
        "revenue": rev,
        "overhead": ovh,
        "year": gov.get("year"),
        "unit": "EUR thousand",
        "spend": {
            "expenditure_axis_k": national.get("expenditure_axis_k"),
            "programme_k": national.get("expenditure_k"),
            "financial_k": national.get("financial_k"),
            "interchapter_k": national.get("inter_chapter_k"),
            "personnel_k": national.get("personnel_k"),
            "note": ("Expenditure axis only (vuo='U'), less financial transactions and inter-chapter transfers. "
                     "A chapter total is not spending: it also carries receipts and loans."),
            "ranked_chapters": [
                {"chapter": c.get("chapter"), "name": c.get("name"), "spending_k": c.get("expenditure_k")}
                for c in ranked
            ],
            "all_chapters": [
                {
                    "chapter": c.get("chapter"),
                    "name": c.get("name"),
                    "spending_k": c.get("expenditure_k"),
                    "non_spending_k": c.get("non_expenditure_k"),
                    "personnel_k": c.get("personnel_k") if (c.get("personnel_k") or 0) > 0 else None,
                }
                for c in sorted(per_chapter, key=lambda x: x.get("expenditure_k") or 0, reverse=True)
            ],
        },
        "join": {
            # The third bucket was in the artifact and missing from the page, so the table stopped at 99.0% before
            # its own total. It is the small one (blank and the literal '0') and it belongs in the table.
            "blank_or_zero_k": cov.get("blank_or_zero_label_k"),
            "blank_or_zero_share": cov.get("blank_or_zero_share"),
            "basis": ("realised (JV) expenditure, expenditure axis only (vuo='U'), 2016-2025; the recipient register "
                      "covers 2017-2024, so the same-key screen can only draw on the overlap"),
            "joinable_k": cov["joinable_k"],
            "joinable_share": cov["joinable_share"],
            "other_policy_k": cov["other_policy_label_k"],
            "other_policy_share": cov["other_policy_share"],
            "total_k": cov["expenditure_total_k"],
            "screens": ovr.get("screens"),
            "rbv_blank_rows": ovr["rbv_model"]["blank_rows"],
            "rbv_rows": ovr["rbv_model"]["expenditure_rows"],
            "classes": {k: {"groups": v["groups"], "overshoot_k": v["overshoot_k"]} for k, v in cls.items()},
            "groups_total": len(ovr["groups"]),
            "note": ("Only the joinable share can be compared across the two registers. The rest is labelled with "
                     "policy instrument names the recipient register never prints, so no recipient row can sit "
                     "under it: a naming difference, not a failure to disclose."),
        },
        "outside": {
            "groups": cls.get("outside-appropriation", {}).get("groups"),
            "overshoot_k": cls.get("outside-appropriation", {}).get("overshoot_k"),
            # All of them, not the first six: this is the page's core evidence, and a truncated list under a total
            # of eighteen invites a reader to assume the six are the whole class.
            "rows": [
                {"jaar": g["jaar"], "chapter": g["chapter"], "instrument": g["instrument"],
                 "budget_k": g["budget_k"], "register_k": g["register_k"], "overshoot_k": g["overshoot_k"],
                 "budget_nonpositive": g["budget_nonpositive"],
                 # A factor needs a positive baseline. Where the appropriation carries nothing, the ratio is
                 # undefined, and an artifact that stored inf or a large number would launder that into a measurement.
                 "factor": (None if g["budget_nonpositive"] or not g["budget_k"]
                            else round(g["register_k"] / g["budget_k"], 1))}
                for g in ovr["groups"] if g["class"] == "outside-appropriation"
            ],
            "zero_baseline_groups": sum(1 for g in ovr["groups"] if g["budget_nonpositive"]),
            "groups_total": len(ovr["groups"]),
            "note": ("Premium- and fund-financed flows. They reach a named recipient but were never appropriated, "
                     "so they do not satisfy the chain from rung 1. The mechanism for the social funds is inferred "
                     "from the mismatch and the statutory financing; the arithmetic is measured."),
        },
        "rekenkamer": {
            "pages": rk_cov.get("pages_harvested"),
            "pages_in_scope": rk_cov.get("pages_in_scope"),
            "harvest_complete": rk_cov.get("harvest_complete"),
            "attached_attachments": rk_counts.get("attached_by_title"),
            # The composition of the 574, so the page can say what they are instead of calling them findings.
            "attached_on_selected_forms": rk_counts.get("attached_on_selected_forms"),
            "attachments_by_selected_form": rk.get("attachments_by_selected_form"),
            "scope": {"expected": rk.get("coverage", {}).get("expected_in_scope"),
                      "observed": rk.get("coverage", {}).get("observed_in_scope"),
                      "missing": rk.get("coverage", {}).get("missing_in_scope"),
                      "extra": rk.get("coverage", {}).get("extra_in_scope"),
                      "complete": rk.get("coverage", {}).get("harvest_complete")},
            "attached_pages": rk_counts.get("attached_pages"),
            "attachments_by_kind": rk.get("attachments_by_kind"),
            "by_kind": rk.get("by_kind"),
            "by_chapter": dict(list(rk.get("by_chapter", {}).items())[:10]),
            "by_chapter_all": rk.get("by_chapter", {}),
            # null, never 0: no PDF was downloaded, so no body text was read.
            "body_matches": None,
            "verdicts_2025": rk_verdicts,
            "note": ("A publication is attached to a chapter only when its own title names that ministry. The "
                     "counts are of attachments, not publications, and they are split by the form the publisher "
                     "gives the document, because a title rule cannot tell a finding from the ministry's reply to "
                     "one. No PDF has been read, so the body-match count is unmeasured."),
        },
    }
    (OUT / "state-data.json").write_text(json.dumps(payload, indent=1, ensure_ascii=False), encoding="utf-8")

    print("wrote out/state-data.json")
    print(f"  year {payload['year']}: expenditure axis {payload['spend']['expenditure_axis_k']:,} k, "
          f"programme {payload['spend']['programme_k']:,} k")
    print(f"  joinable {payload['join']['joinable_share']:.1%} of expenditure; "
          f"{payload['join']['rbv_blank_rows']:,}/{payload['join']['rbv_rows']:,} rbv_model blank")
    print(f"  outside the appropriation: {payload['outside']['groups']} groups, "
          f"{payload['outside']['overshoot_k']/1000:,.1f} M")
    print(f"  rekenkamer: {payload['rekenkamer']['pages']:,} pages, "
          f"{payload['rekenkamer']['attached_pages']:,} carrying an attachment, "
          f"{payload['rekenkamer']['attached_attachments']:,} attachments")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
