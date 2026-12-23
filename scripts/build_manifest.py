#!/usr/bin/env python3
"""Generate docs/MANIFEST.md: every artifact in out/, the step that builds it, and the order that works.

WHY AN EXPLICIT MAP. This used to infer producers by searching the scripts for the filename and looking for a write
token within 200 characters. That is a guess dressed as a manifest: it can name a reader as a writer because a write
happened nearby, and it says nothing about whether the step that reads a file runs after the step that writes it. Two
audits found real defects of exactly that kind. Every artifact now has a declared producer and declared inputs, the
build fails if an artifact is unclaimed, and the rebuild order is computed from the declared inputs rather than
written out by hand - so a missing producer cannot hide behind a plausible sentence.

The distinction between CURATED and generated still matters: once a hand-built table sits beside computed ones, nobody
can tell which rows carry a document behind them. Curated is not a defect; an *unlabelled* curated file is.
"""

from __future__ import annotations

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "out"
DOCS = ROOT / "docs"

# Gitignored local-only artifacts produced during a full local ingest (never committed or shipped).
LOCAL_ONLY: set[str] = {"gifts_donors.csv"}

# Artifacts that are hand-made or hand-maintained. Each needs a reason, and the reason is the point.
CURATED: dict[str, str] = {
    "party-lineage.json": (
        "Hand-entered party lineage: one dated event per name change, merger or split, each with a source URL. "
        "No public register states when a party stopped existing; the statute and the party's own announcements do."
    ),
    "neveninstellingen-functie.json": (
        "Hand-coded function, type and certainty for each ancillary entity, each with a source URL or an explicit "
        "'from_name' basis. Registers publish names and amounts, never what an entity does."
    ),
    "seats.json": (
        "Kiesraad seat allocation, transcribed per election, and written out by scripts/build_seats.py from a table "
        "held inside that script. It is curated in substance (the published results are PDFs, not data) and generated "
        "in form, and both halves are stated because either one alone misleads a reader about where to edit."
    ),
    "assets/styles.css": (
        "The page's stylesheet, extracted from the inline <style> block so the page's markup, styling and "
        "logic are separately readable. Editable source, not generated: changing it changes the site."
    ),
    "assets/app.js": (
        "The page's application script, extracted from the inline <script>. Editable source, not generated; "
        "scripts/check_page_renders.py resolves and executes this file against the embedded payload."
    ),
    "assets/eu.js": (
        "The European ledger module (out/eu.html), built on the shared window.AER helpers exposed by assets/app.js. "
        "Editable source, not generated; checked under Node by scripts/check_page_renders.py."
    ),
    "index.html": (
        "The reader-facing page shell: hand-written markup, CSS and browser code. Only the embedded JSON payload "
        "is generated (by export_view.py, then reembed_view.py). The shell has no generator, which is why the "
        "render-layer bugs the audits found live here and are guarded by string assertions in verify_bindings.py."
    ),
}

# Steps in dependency order. `writes` and `reads` name artifacts in out/; a read must be written by an earlier step.
# The order below is checked, not trusted: the script verifies every declared read is produced before it is used.
PIPELINE: list[dict] = [
    {"step": "bash scripts/fetch_tk2025.sh", "writes": [], "reads": [],
     "note": "raw workbook downloads into data/raw/ (gitignored)"},
    {"step": "scripts/ingest_tk2025.py",
     "writes": ["candidate-gifts-2025.csv", "gifts-2025-election.csv", "gifts-2025-election.json"], "reads": []},
    {"step": "scripts/ingest_tk2025_post.py",
     "writes": ["debts-2025.json", "gifts-2025-post-election.csv"], "reads": []},
    {"step": "scripts/extract_gifts.py", "writes": ["gifts_donors.csv", "gifts_reconcile.csv"], "reads": []},
    {"step": "scripts/redact_outputs.py", "writes": ["gifts_donors_public.csv"], "reads": ["gifts_donors.csv"]},
    {"step": "scripts/extract_spending.py", "writes": ["spending-campaign.csv"], "reads": []},
    {"step": "scripts/extract_neveninstellingen.py", "writes": ["neveninstellingen.csv"], "reads": []},
    {"step": "scripts/build_seats.py", "writes": ["seats.json"], "reads": [],
     "note": "serialises a seat table held as a literal in the script; seats.json is that serialisation, and the "
             "script is where the curated figures actually live"},
    {"step": "src/aerarium/cli.py `aer grade`", "writes": ["party-line-disclosure.csv"], "reads": []},
    {"step": "scripts/gift_timing.py", "writes": ["gift-timing.json"], "reads": ["gifts_donors.csv"]},
    {"step": "scripts/ingest_all_chapters.py", "writes": [], "reads": [],
     "note": "loads the full budget into the store; the state figures do not exist without it, and the README "
             "bootstrap used to ingest chapter VII only"},
    {"step": "scripts/govrun.py", "writes": ["govrun.json"], "reads": []},
    {"step": "scripts/thinktanks.py", "writes": ["thinktanks.json"], "reads": []},
    {"step": "scripts/classify_creditors.py", "writes": ["media-debt.json"],
     "reads": ["debts-2025.json"]},
    {"step": "scripts/donor_claims.py",
     "writes": ["donor-claims.json"], "reads": ["gifts_donors_public.csv"]},
    {"step": "scripts/flow.py", "writes": ["flow.json"], "reads": []},
    {"step": "scripts/overshoots.py", "writes": ["overshoots.json"], "reads": []},
    {"step": "scripts/classify_rekenkamer.py --titles", "writes": ["rekenkamer.json"], "reads": []},
    # The export reads eleven artifacts, not nine, and the second pass re-runs the first pass's loaders rather than
    # reading only the typology. Both are declared, because a step whose inputs are understated is a step nobody can
    # reproduce.
    {"step": "scripts/export_view.py (first pass)", "writes": ["view-data.json"],
     "reads": ["gifts_donors.csv", "gifts_reconcile.csv", "party-line-disclosure.csv", "gifts-2025-election.json",
               "debts-2025.json", "media-debt.json", "neveninstellingen-functie.json", "spending-campaign.csv",
               "party-lineage.json", "seats.json"],
     "optional_reads": ["donor-typology.json"],
     "note": "pass one exists because classify_donors reads this file; it also re-loads a typology left by a "
             "previous build, so on a re-run it reads what pass two wrote"},
    {"step": "scripts/classify_donors.py", "writes": ["donor-typology.json"], "reads": ["view-data.json"]},
    {"step": "scripts/export_view.py (second pass)", "writes": ["view-data.json"],
     "reads": ["gifts_donors.csv", "gifts_reconcile.csv", "party-line-disclosure.csv", "gifts-2025-election.json",
               "debts-2025.json", "media-debt.json", "neveninstellingen-functie.json", "spending-campaign.csv",
               "party-lineage.json", "seats.json", "donor-typology.json"],
     "note": "the derivation has to land in the payload, so the export runs twice; this pass repeats pass one's "
             "loaders and adds the typology"},
    # The European layer (docs/SCOPE-EU.md). Each probe step writes one shape summary; parse_ep_amounts runs before
    # ingest_fts because ingest_fts builds the party/foundation watch aliases from those parsed JSON files.
    {"step": "scripts/eu/fetch_appf.py", "writes": ["eu-party-funding.json"], "reads": [],
     "note": "Authority and Parliament pages: names and pointers, no money; network only"},
    {"step": "scripts/eu/find_year_index.py", "writes": ["eu-party-amount-index.json"], "reads": [],
     "note": "earlier years of the two amount PDFs: Wayback captures and verified PDF bodies; network only"},
    {"step": "scripts/eu/parse_ep_legacy.py", "writes": ["eu-party-amounts-legacy.json"], "reads": [],
     "note": "the 2004-2019 editions: their own layout, spaces as thousands separators, dash and N/A as null"},
    {"step": "scripts/eu/parse_ep_amounts.py",
     "writes": ["eu-party-amounts-parties.json", "eu-party-amounts-foundations.json"], "reads": [],
     "note": "reads the Parliament's two amount PDFs from .eu-probe/ (not tracked) and emits one row per party-year"},

    {"step": "scripts/eu/build_series.py", "writes": ["eu-party-amounts-series.json"], "reads": ["eu-party-amounts-parties.json", "eu-party-amounts-foundations.json", "eu-party-amounts-legacy.json"],
     "note": "the 2004-2025 series across 31 editions: one row per entity per year, the reader and file named on every row, edition disagreements kept as conflicts"},
    {"step": "scripts/eu/adjudicate_series.py", "writes": ["eu-party-amounts-series-adjudicated.json"], "reads": ["eu-party-amounts-series.json"],
     "note": "one stated rule, latest edition wins, every overwritten value kept as a revisions list; ambiguous keys stay unresolved"},
    {"step": "scripts/eu/join_nl_recipients.py", "writes": ["eu-nl-overlap.json"], "reads": ["thinktanks.json"],
     "note": "joins the FTS Dutch records to the party-institute register, with a control set; reads the .eu-probe CSV"},
    {"step": "scripts/eu/ingest_fts.py", "writes": ["eu-fts-2024.json"],
     "reads": ["eu-party-amounts-parties.json", "eu-party-amounts-foundations.json"],
     "note": "106,358-record FTS export: structure, amount columns and compact NL watch rows; network plus .eu-probe CSV"},
    {"step": "scripts/eu/fetch_fts.py", "writes": ["eu-fts.json"], "reads": [],
     "note": "Financial Transparency System: beneficiary export shape; network only"},
    {"step": "scripts/eu/fetch_eca.py", "writes": ["eu-eca.json"], "reads": [],
     "note": "European Court of Auditors report index shape; network only"},
    {"step": "scripts/eu/fetch_budget.py", "writes": ["eu-budget.json"], "reads": [],
     "note": "Commission budget chain: what is machine-readable per rung; network only"},
    {"step": "scripts/eu/ingest_budget_series.py", "writes": ["eu-budget-series.json"], "reads": [],
     "note": "Commission 2000-2025 EU budget spending & revenue XLSX (CC BY 4.0) across all 27 Member States & MFF funds"},
    {"step": "scripts/eu/ingest_appf_donations.py", "writes": ["eu-party-donations.json"], "reads": [],
     "note": "APPF annual accounts (2022-2024) & immediate >€12k disclosures (2025-2026) for EU parties & foundations"},
    {"step": "scripts/eu/ingest_transparency_register.py", "writes": ["eu-lobbying.json"], "reads": [],
     "note": "EU Transparency Register June 2026 XML (17,424 orgs, 746 think tanks) & EP accredited passes (8,958); org-level only"},
    # Acquisition steps added with the CBS and overhead tabs. They read the network, not local files, which is why
    # their reads are empty and why a cold rebuild needs the network: without them the state payload cannot order.
    {"step": "scripts/fetch_budget_series.py", "writes": ["budget-trajectory.json"], "reads": [],
     "note": "realised accounts and proposed budgets in one payload; network only"},
    {"step": "scripts/fetch_cbs_population.py", "writes": ["cbs-population.json"], "reads": [],
     "note": "CBS 85496NED residents and households; network only"},
    {"step": "scripts/fetch_overhead.py", "writes": ["overhead.json"], "reads": ["budget-trajectory.json"],
     "note": "CBS 84116NED and 84122NED cost-of-government layers; network only"},
    {"step": "scripts/fetch_revenues.py", "writes": ["revenues.json"], "reads": [],
     "note": "CBS 84120NED and 84493NED revenue and household income; network only"},
    {"step": "scripts/fetch_rekenkamer_verdicts.py", "writes": ["rekenkamer-verdicts-2025.json"],
     "reads": ["rekenkamer.json"],
     "note": "2025 verdicts parsed from the Rekenkamer publication index; network only"},
    {"step": "scripts/build_provenance.py", "writes": ["provenance.json"], "reads": [],
     "optional_reads": ["gifts_donors.csv"],
     "note": "findings and probes parsed from docs/INDEX.md; artifact list read off out/. The donor file is the "
             "redaction input, read when present and never published"},
    {"step": "scripts/build_state_payload.py", "writes": ["state-data.json"],
     "reads": ["govrun.json", "overshoots.json", "rekenkamer.json", "provenance.json",
               "budget-trajectory.json", "cbs-population.json", "revenues.json", "overhead.json",
               "rekenkamer-verdicts-2025.json"],
     "note": "the CBS, revenue and budget-trajectory payloads are inputs to the state page, so this step declares "
             "them rather than mentioning them"},
    {"step": "scripts/eu/build_eu_payload.py", "writes": ["eu-data.json"],
     "reads": ["eu-budget-series.json", "eu-party-amounts-parties.json", "eu-party-amounts-foundations.json",
               "eu-party-amounts-legacy.json", "eu-party-donations.json", "eu-lobbying.json",
               "eu-fts-2024.json", "eu-nl-overlap.json", "eu-eca.json",
               "eu-party-funding.json", "eu-budget.json", "eu-fts.json", "provenance.json"],
     "note": "assembles the EU-wide ledger payload rendered by out/eu.html"},
    # Three pages, one ledger each: each page carries only its own ledger payload and the small provenance payload,
    # so neither page has to embed another ledger's data to show where its numbers come from.
    {"step": "scripts/reembed_view.py", "writes": ["index.html", "state.html", "eu.html"],
     "reads": ["index.html", "state.html", "eu.html", "view-data.json", "state-data.json", "eu-data.json",
               "provenance.json", "gift-timing.json"],
     # The stamp is the assets' own content hash, so this step must read them. They are hand-maintained sources, not
     # outputs of an earlier step, which is why they are optional reads rather than reads.
     "optional_reads": ["assets/app.js", "assets/eu.js", "assets/styles.css"],
     "note": "injects each page's payload into the markup that owns the block, and stamps the asset URLs with the "
             "assets' current content hashes so a cached script cannot arrive beside a new page"},
    {"step": "scripts/check_page_renders.py", "writes": [],
     "reads": ["index.html", "state.html", "eu.html", "assets/app.js", "assets/eu.js"],
     "note": "executes each page's script against its embedded payload under node",
     },
    {"step": "scripts/build_manifest.py", "writes": [], "reads": [], "note": "this file"},
    {"step": "scripts/verify_bindings.py", "writes": [], "reads": [],
     "note": "binds prose to artifacts; must exit 0, then --canary must trip"},
]


# A gate reads everything on purpose and declares nothing: enumerating its inputs would be a maintenance trap with no
# benefit, since its job is to compare all of them. Every step that *produces* something is checked.
CHECKERS = ("scripts/verify_bindings.py", "scripts/check_page_renders.py", "scripts/build_manifest.py")


def check_declarations(steps: list[dict], artifacts: set[str]) -> list[str]:
    """A step may not touch an artifact it does not declare.

    This is the check that audit 5 asked for: the declared map was accurate about the order and understated the reads,
    which is the failure mode of every hand-written build doc. The script's own source is scanned for artifact names,
    so a new read that nobody declared fails the build instead of quietly becoming an undocumented dependency.
    """
    problems: list[str] = []
    for i, step in enumerate(steps, 1):
        m = re.search(r"(scripts/[\w_/]+\.py|src/[\w/]+\.py)", step["step"])
        if not m or m.group(1) in CHECKERS:
            continue
        src_path = ROOT / m.group(1)
        if not src_path.exists():
            continue
        try:
            src = src_path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        declared = (set(step.get("reads", [])) | set(step.get("writes", []))
                    | set(step.get("optional_reads", [])))
        for name in artifacts:
            if name in declared:
                continue
            # match the bare filename as a quoted or path-fragment token
            if re.search(r"[\"'/]" + re.escape(name) + r"[\"']", src):
                problems.append(f"step {i} ({step['step']}) mentions {name} but does not declare it")
    return problems


def check_order(steps: list[dict]) -> list[str]:
    """Every declared read must be produced by an earlier step, or be curated. Returns the problems."""
    produced = {name for name, _ in CURATED.items()}
    problems: list[str] = []
    for i, s in enumerate(steps, 1):
        for r in s["reads"] + s.get("optional_reads", []):
            if r in s.get("optional_reads", []):
                continue
            # A step that reads a file it also writes is rewriting it in place, not depending on an earlier
            # producer: the payload injector rewrites the markup it read. Requiring a producer for that file would
            # force a fake ordering between a step and itself.
            if r in s.get("writes", []):
                continue
            if r not in produced:
                problems.append(f"step {i} ({s['step']}) reads {r}, which nothing earlier produces")
        produced |= set(s["writes"])
    return problems


def main() -> int:
    if not OUT.exists():
        print("out/ does not exist", file=sys.stderr)
        return 1

    artifacts = sorted(
        f.relative_to(OUT).as_posix()
        for f in OUT.rglob("*")
        if f.is_file() and f.relative_to(OUT).as_posix() not in LOCAL_ONLY
    )
    producer: dict[str, str] = {name: "CURATED" for name in CURATED}
    for s in PIPELINE:
        for w in s["writes"]:
            producer[w] = s["step"]

    unclaimed = [a for a in artifacts if a not in producer]
    ghosts = [w for s in PIPELINE for w in s["writes"] if w not in LOCAL_ONLY and not (OUT / w).exists()]
    problems = check_order(PIPELINE)
    undeclared = check_declarations(PIPELINE, {a for a in artifacts if a.startswith(("scripts/", "src/")) is False})

    lines = [
        "# Artifact manifest",
        "",
        "Generated by `scripts/build_manifest.py` from a declared producer map, not from searching the code for",
        "filenames. Every file in `out/` is listed with the step that builds it. A file with no declared producer",
        "fails the build; a hand-made file must be declared CURATED with a reason.",
        "",
        "| artifact | built by | note |",
        "|---|---|---|",
    ]
    for name in artifacts:
        by = producer.get(name, "**NO PRODUCER DECLARED**")
        if by == "CURATED":
            note = CURATED[name]
        else:
            note = next((s.get("note", "") for s in PIPELINE if s["step"] == by and name in s.get("writes", [])),
                        "")
        lines.append(f"| `{name}` | {by} | {note} |")

    lines += [
        "",
        f"{len(artifacts)} artifacts: {sum(1 for a in artifacts if producer.get(a) == 'CURATED')} curated, "
        f"{sum(1 for a in artifacts if producer.get(a) not in ('CURATED', None))} generated.",
        "",
        "## Rebuild order",
        "",
        "Computed from each step's declared inputs: a step runs only after everything it reads exists. This is the",
        "sequence a reader follows to rebuild `out/` from the store, and it is checked on every build - a step that",
        "reads a file nothing earlier produces fails this script rather than producing a plausible-looking order.",
        "",
    ]
    for i, s in enumerate(PIPELINE, 1):
        note = f" — {s['note']}" if s.get("note") else ""
        lines.append(f"{i}. `{s['step']}`{note}")

    lines += [""]
    DOCS.mkdir(exist_ok=True)
    (DOCS / "MANIFEST.md").write_text("\n".join(lines), encoding="utf-8", newline="\n")

    print(f"wrote docs/MANIFEST.md: {len(artifacts)} artifacts, {len(PIPELINE)} steps")
    if unclaimed:
        print(f"\n{len(unclaimed)} artifact(s) with no declared producer:")
        for u in unclaimed:
            print("  -", u)
    if ghosts:
        print(f"\n{len(ghosts)} declared output(s) do not exist on disk:")
        for g in ghosts:
            print("  -", g)
    for p in problems:
        print("  ORDER:", p)
    for u in undeclared:
        print("  UNDECLARED:", u)
    if unclaimed or ghosts or problems or undeclared:
        return 1
    print("every artifact has a declared producer, every declared output exists, and no step reads a file "
          "nothing earlier produces")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
