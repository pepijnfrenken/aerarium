# Contributing to AERARIUM

AERARIUM joins two Dutch public ledgers that share no identifier: what political parties and their
*neveninstellingen* receive, and what the Rijk pays out. The repository builds the join and grades every euro by how
far along the chain it can still be followed. One rule governs every edit: a number here is a fact about a document,
not a fact about money. `docs/GRADING.md` defines the six rungs and the status vocabulary, and neither is extended
informally.

## What will not be merged

- A figure with no source, no vintage, and no file or page it came from.
- A comparison of two figures whose period, grain or denominator differ, presented as a share or a variance.
- A new rung, status word or grading rule written to fit a result instead of the documents.
- A scraper that defeats a paywall or a login, or that republishes a source the publisher has not licensed for reuse.
- Formatting churn across the generated artifacts in `out/` with no change to the code that builds them.
- A new money layer (municipal, provincial, waterschap) offered while the current chain still has open rungs.
- A pull request that deletes a failing test or rewrites its expectation to make the suite pass.

## Reporting a bug

Open an issue that names the exact command, the artifact path (`out/…`, `docs/…`, or the section of a rendered page),
the output you observed and the output you expected. Quote the gate's own verdict line rather than a recollection of
it. A report that names a file and a line gets fixed. A screenshot of a wrong number with no path does not, because
nothing in this repository can be checked without its source.

## Before a pull request

Run the gate CI runs and paste its final summary line into the pull request:

    pytest -q
    .venv/bin/python scripts/check_page_renders.py
    .venv/bin/python scripts/check_style.py --strict
    .venv/bin/python scripts/verify_bindings.py --ci

Tests must pass before the pull request is opened, not after review. A change to a published figure also changes the
artifact, the document that states it, and the binding check that ties the two together. Do not commit `data/raw/`
or `corpus/`, and do not commit a lane report or a probe cache.

## Licence

AERARIUM is licensed under the MIT + NO CLAUDE License (MITNC-1.0), SPDX identifier `LicenseRef-MITNC-1.0`. The full
text is in [LICENSE](LICENSE). Contributions are accepted under the same licence, inbound equal to outbound: by opening
a pull request you license your contribution on those terms, including the exclusion of Anthropic, PBC and its
affiliates. A contribution whose author cannot license it that way cannot be merged.
