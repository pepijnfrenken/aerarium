<p align="center"><img src="assets/banner.svg" alt="AERARIUM banner" width="100%"></p>

<div align="center">

# AERARIUM

**Three public ledgers published separately across the Netherlands and the European Union: what parties receive, what the Dutch state pays out, and what flows from Brussels.**  
There is no shared identifier between them. This repository builds every join it can defend, and grades every euro by how far along the chain it can still be followed.

[![Verify AERARIUM](https://github.com/pepijnfrenken/aerarium/actions/workflows/verify.yml/badge.svg)](https://github.com/pepijnfrenken/aerarium/actions/workflows/verify.yml)
[![Deploy ledger page](https://github.com/pepijnfrenken/aerarium/actions/workflows/pages.yml/badge.svg)](https://github.com/pepijnfrenken/aerarium/actions/workflows/pages.yml)
[![Live Ledger](https://img.shields.io/badge/live_ledger-EN_%7C_NL-9a2c25)](https://pepijnfrenken.github.io/aerarium/)
[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)
[![Python 3.11+](https://img.shields.io/badge/python-3.11%2B-2f6c6d)](pyproject.toml)

**[Parties & Gifts →](https://pepijnfrenken.github.io/aerarium/)** · **[The State →](https://pepijnfrenken.github.io/aerarium/state.html)** · **[European Union →](https://pepijnfrenken.github.io/aerarium/eu.html)** · **[Documentation Index](docs/INDEX.md)** · **[Grading Contract](docs/GRADING.md)**

[![AERARIUM — Parties & Gifts, The State, and European Union ledgers](docs/assets/hero.png)](https://pepijnfrenken.github.io/aerarium/)

</div>

## The three ledgers

The site ships as three standalone, bilingual (`EN` / `NL`) pages with zero network requests at runtime, sharing core helpers (`window.AER`) in `out/assets/app.js` with pluggable layer modules such as `out/assets/eu.js`:

| [Parties & Gifts (`index.html`)](https://pepijnfrenken.github.io/aerarium/) | [The State (`state.html`)](https://pepijnfrenken.github.io/aerarium/state.html) | [European Union (`eu.html`)](https://pepijnfrenken.github.io/aerarium/eu.html) |
|---|---|---|
| [![Parties & Gifts ledger](docs/assets/preview-parties.png)](https://pepijnfrenken.github.io/aerarium/) | [![The State ledger](docs/assets/preview-state.png)](https://pepijnfrenken.github.io/aerarium/state.html) | [![European Union ledger](docs/assets/preview-eu.png)](https://pepijnfrenken.github.io/aerarium/eu.html) |
| **Explore Parties** · **2025 Election** · **Who Gives** · **Foundations & Subsidies** · **Notes & Sources** | **Explore Ministries** · **Revenue & Taxes** · **Cost of Government** · **Audits (Rekenkamer)** · **Methodology & Sources** | **Budget & Funds** · **Parties & Donations** · **Think Tanks & Foundations** · **Lobbying Register** · **FTS Beneficiaries** · **Audits & Sources** |

## Scope: national and European

The national ledger starts at the Rijk and works down from the appropriation; municipal, provincial, and waterschap money remains parked as separate future modules alongside `assets/eu.js`. Beside it stands the standalone **European Union** ledger covering the 2000–2025 EU budget across all 27 Member States and flagship funds, European political parties and APPF donations, EU think tanks and foundations, EU Transparency Register lobbying, Commission FTS contracts, and European Court of Auditors findings (`docs/SCOPE-EU.md`).

## What it does

The register tells you a party got money. It does not tell you who gave it, what an entity is for, or whether the
money arrived before an election. AERARIUM joins twelve public source families across the Netherlands and the EU:

| source | what it gives |
|---|---|
| Rijksfinancien open data (CC-0) | the party line in chapter VII, ceiling and realisation, per year |
| Rijksfinancien register | named recipients, chapter V NFRP foundations with KvK |
| Dashboard partijfinanciering (BZK) | subsidy paid per party; every contribution of €1.000+ that a party disclosed, with the donor name — and a date only where the party gave one, which is €8,93m of the €25,04m in the register |
| the parties' own Wfpp reports | the per-entity split, the neveninstellingen list, the spending |
| Algemene Rekenkamer publications | audit findings, attached by document classification because no key exists |
| CBS StatLine (CC-BY 4.0) | population (`85496NED`), government tax & premium revenues (`84120NED`), household income (`84493NED`), cost-of-government layers (`84116NED`, `84122NED`), and labour/origin context (`85456NED`) |
| European Commission DG BUDG (CC BY 4.0) | EU budget spending and revenue 2000–2025 by MFF heading, flagship fund, NGEU recovery fund, and all 27 Member States |
| Commission Financial Transparency System (CC BY 4.0) | 106,358 contracted direct/indirect commitments in 2024 across 424 budget lines (`23,354` distinct beneficiaries, `€95.3 bn` deduplicated) |
| European Parliament funding PDFs (2004–2025) | maximum awarded ceilings and settled final grant payments to European political parties and foundations |
| APPF register & Donations workbooks (2022–2026) | statutory parties/foundations, `€12.8 m` party member contributions, and `365` named legal-person donations (`€3.06 m`) |
| EU Transparency Register & EP passes (CC BY 4.0) | `17,424` registered lobbying organisations, `8,958` EP passes, `69,626` FTE lobbyists, and `746` Category IV think tanks |
| European Court of Auditors (CC BY 4.0) | Annual Report 2024 and Special Report 32/2026 assurance findings (Rung 6, aggregate-only) |

Every figure carries its source, its vintage and the document that holds it. Where a chain breaks, the break is
the finding.

## Headline results

- **2024 is not where the data ends.** 2025 is published by a different route: BZK released ODS overviews for the
  29 October 2025 election. **€10.2 m** in gifts was recorded for parties in 2025 up to election day, against
  €8.93 m in all of 2024. Of that, **€1.02 m** arrived in the final three weeks.

- **2,301 donor name labels, €25.0 m** in contributions 2022-2024, every party-year reconciled to the
  euro before use. Labels, not established legal identities: the register prints a name per row and the same
  organisation appears in several spellings, so the count is of printed labels. The reporting threshold that
  survived a donation also changed inside the window (€4.500 in 2022-2023, €1.000 in 2024), so a count across
  the three years is a count of disclosures under three vintages, not one.
- **Gift money is 75% individuals, 19% entities, 3% bequests, 3% party vehicles.** Entity share ranges from 0.03%
  (SP) and 0.31% (GL) to 79.9% (BVNL) and 72.2% (SGP): two different systems, not a gradient.
- **The largest "donors" are the parties.** VVD's biggest is VVD: €1.81 m of its €3.59 m in 2023 came from its
  own foundations. SP's and GL's biggest are their own elected representatives under a salary-transfer rule.
- **GroenLinks and PvdA are one party now (PRO).** Read together they are the largest organisation in the window:
  €20.5 m against VVD's €19.6 m.
- **Donations cluster in campaign windows — among donors whose gifts carry a date.** €1.14 m arrived in the
  90 days up to and including election day (24 August – 22 November 2023, 91 dates): 36.5% of all dated 2023
  contributions, 1,75× the same calendar window a year earlier. Election day itself is inside the window, which is
  why the dates are given rather than the phrase "before the election". The concentration is uneven and it moves with how much of a party's money is dated at
  all. CDA: 95.4% of its *dated* 2023 gifts, but those dated gifts are only 27.5% of its 2023 total, so 26.3% of
  everything it received. SP: 28.3% of its dated gifts (71.5% dated), 20.2% of everything. SP's pattern is
  consistent with salary transfers rather than campaigns; the register records no purpose field, so that
  remains an interpretation, not a finding.
- **The state side stops at the party.** 2024: 20 parties named, € 4.51 m attributed. Realised subsidy for those
  parties is € 33.9 m, so € 29.4 m of it is not attributed to a named recipient in the register — a difference
  between two published figures, not a count of money the parties failed to report, and no row states it as
  unreported. The per-entity split appears in 10 of the 92 annual report texts, counted as the phrase
  `per entiteit` rather than as verified tables: a report that states the split in another wording is not
  counted here, so this is a floor on how often it is stated, not a count of the reports that contain it.
- **NFRP**: a single anonymised row for 2018 and 2019, nothing at all for 2021-2022, then named rows for 2020 and
  2023-2024 — named, not necessarily complete: 46 rows in 19 spellings across those years collapse to 11 grouping
  keys, nine of them a published KvK and two a name fallback where the KvK is null.
- **Gifts to candidates are almost unstudied.** The 2025 workbook lists 1.166 distinct candidates. **Six rows
  carry an amount, representing four people across 2023-2025**, and the workbook's combined total is €11.499.
  Only **€6.499 of that falls in 2025**, to three candidates — Klein €3.500, Zwinkels €2.000, and one at €999,
  above the € 767 candidate threshold. The largest single amount is € 5 k to D66's P. Bamenga, dated
  21 October 2023, not 2025.
- **€ 178 bn is a measured excess between two instruments, not a funding trace.** Two instrument types carry it:
  `Bekostiging` (chapter XVI's realised line is €200 m in 2024 while the register records €24.4 bn across 30
  distinct recipient spellings) and `Bijdrage aan sociale fondsen` (a € 10.0 m line per phase against € 13.9 bn to € 23.2 bn a
  year in 2018–2021). On the 18 groups where the register exceeds a realised line that already exists, those two
  instruments hold **€ 181 bn** in the register against **€ 2.98 bn** on the corresponding realised lines, a signed
  difference of **+€ 178 bn**. Of their 183 recipient records, 85 are anonymous and carry **€ 110 bn**, so the join
  does not show that the money reaches a named provider. That the flows are premium- and fund-financed is a
  hypothesis, not a grade: `FINDING-008` states the two candidates — Zorginstituut flows through `Bekostiging`,
  social-insurance contributions through `Bijdrage aan sociale fondsen` — and leaves them unverified.
- **The join covers 48.6% of expenditure, and that is the honest ceiling.** Of **€ 3.48 tn** of realised
  expenditure, **€ 1.69 tn (48.6%)** carries an instrument label the recipient register also uses and **€ 1.76 tn
  (50.4%)** carries policy instrument names the register never prints, so no recipient row can sit under it — a
  naming difference, not a failure to disclose; 0.97% is blank or a literal `0`. The `rbv_model` column, which looks
  like the bridge between the two vocabularies, is blank in all 44.352 expenditure rows. Of the 96 overshoot groups,
  **18 (+€ 178 bn)** put the register above an existing realised line on `Bekostiging` or `Bijdrage aan sociale
  fondsen` — an aggregate excess whose funding source stays a hypothesis — 35 share a chapter-year with a transfer
  line, and **43 (€ 8.35 bn) remain genuinely unexplained**.
- **Rung 6 has a corpus, not a claim.** The Rekenkamer publishes no data feed, so the register was enumerated from
  its own sitemap and harvested whole: **2.677 of 2.677 publications** (2016–2026). **1.003** carry, in their own
  title, a term the classifier assigns to a chapter — a vocabulary match that does not verify attachment to a
  ministry, an article or a finding — forming **1.202** chapter attachments, of which 574 sit on a publication the
  publisher files as a study, an attention note or an appendix. No PDF text has been read, so no euro is graded at
  rung 6 and no count of findings is published.
- **The EU budget reaches €216 bn in 2025 across all 27 Member States, while EU political money and lobbying span four separate registers.**
  In the Commission's 2000–2025 series, 2025 expenditure totals **€216 bn** (`€134 bn` allocated across EU-27, **€41.7 bn** NextGenerationEU, and `€17.4 bn` external/non-EU). On the political track (`FINDING-010`, `PROBE-019`), Parliament awarded **€45.4 m** in 2025 ceilings to 12 European parties and **€23.7 m** to 10 political foundations (`2024–2025` final payments unpublished; `€402 m` paid to parties through 2023 on `€583 m` of cumulative ceilings), alongside **€12.8 m** in APPF member contributions (`2022–2024`) and **365 named corporate/organisational donations** worth **€3.06 m** (`2022–2026`).
- **EU lobbying & think tanks total 17,424 organisations, 8,958 Parliament passes, and €1.74 bn–€2.06 bn in declared spend (`PROBE-020`), beside €95.3 bn in deduplicated 2024 FTS contracts.**
  The June 2026 EU Transparency Register records `746` Category IV think tanks and research institutes (`€18.3 bn` non-outlier declared grants across the register, plus a flagged **€260 bn** single-entry typo by *Diakonie Deutschland* in `<grants>`). In Commission direct/indirect management (`FINDING-011`, `PROBE-016`: `106,358` rows, `€135 bn` printed), deduplicating by legal commitment leaves **€95.3 bn** across `23,354` distinct beneficiaries (`76.8%` Direct management; `0 of 27` Dutch party institutes matched vs `3 of 3` controls).

## Layout

A reader who wants what parties take goes to `index.html`; what the state pays out goes to `state.html`; and what flows
from or to the European Union goes to `eu.html`. They are separate pages because their data has separate lifecycles
and separate failure modes: one register stalling should not blank the others. Each page embeds only its own payload and
provenance list, and future sub-national layers (municipal, provincial, water-board) can plug in alongside `assets/eu.js`
using the shared helpers in `window.AER` (`assets/app.js`).

<details>
<summary>Full repository &amp; artifact tree (all 50 tracked files in <code>out/</code>)</summary>

```text
out/index.html                         party ledger: markup + party & provenance payloads, no network
out/state.html                         the State: markup + state & provenance payloads, shared assets
out/eu.html                            European Union: markup + EU & provenance payloads, shared + eu.js
out/assets/app.js                      core page script & shared window.AER helpers (editable source)
out/assets/eu.js                       pluggable EU ledger controller module (editable source)
out/assets/styles.css                  shared stylesheet across all three ledgers (editable source)
out/view-data.json                     party ledger payload, with source ids
out/state-data.json                    state ledger payload (spending, join, taxes, overhead, rung 6)
out/eu-data.json                       EU ledger payload (budget 2000-2025, EP grants, FTS, ECA, 6-rung chain)
out/gifts_donors_public.csv            donor rows, no street addresses
out/gifts_reconcile.csv                per-party-year gift reconciliation against published dashboard totals
out/neveninstellingen.csv              242 rows: entities named by each party in its own report
out/neveninstellingen-functie.json     curated function, type and source basis per ancillary entity
out/party-line-disclosure.csv          party-year budget ceiling, realisation, named/anon split and grades
out/spending-campaign.csv              campaign-spending lines extracted from party annual reports
out/seats.json                         Kiesraad seat allocations per election
out/donor-typology.json                2.301 donors in four classes
out/party-lineage.json                 when a name stopped meaning the same party
out/gift-timing.json                   donations by date, against election days
out/flow.json                          reachability and the claim join, split by financing basis
out/govrun.json                        expenditure by chapter, the `vuo` axis, instrument classes
out/budget-trajectory.json             realised accounts and proposed budgets across chapters and years
out/cbs-population.json                CBS 85496NED residents and households
out/revenues.json                      CBS 84120NED and 84493NED government revenue and household income
out/overhead.json                      CBS 84116NED and 84122NED cost-of-government layers
out/thinktanks.json                    what the state pays policy institutes and party foundations
out/media-debt.json                    media balances outstanding per window (a balance, never spend)
out/provenance.json                    the page's route back: findings, probes and artifact links
out/donor-claims.json                  the scoped negative: no position found in the material read
out/rekenkamer.json                    the publication register, classified by title and document kind
out/rekenkamer-verdicts-2025.json      2025 Verantwoordingsonderzoek verdicts parsed from Rekenkamer summaries
out/overshoots.json                    every chapter x instrument overshoot, with its class and numbers
out/gifts-2025-election.csv            2025 party gifts to 8 Oct, donor rows from ODS (city only)
out/gifts-2025-election.json           2025 gifts to 8 Oct, per party, from the election-year ODS
out/gifts-2025-post-election.csv       the final three weeks, 9-29 Oct 2025
out/candidate-gifts-2025.csv           1.168 sheet rows = 1.166 distinct candidates; 6 rows carry a gift
out/debts-2025.json                    debts, in two disjoint periods that are never subtracted
out/eu-budget.json                     EU budget structure & MFF headings inventory (PROBE-012)
out/eu-budget-series.json              2000-2025 EU spending, NGEU & own-resources series across EU-27 (DG BUDG)
out/eu-party-funding.json              APPF & EP statutory party/foundation funding overview (PROBE-011)
out/eu-party-donations.json            APPF contributions & named corporate donations 2022-2026 (PROBE-019)
out/eu-party-amounts-parties.json      European Parliament grant ceilings & finals for EU parties (2004-2025)
out/eu-party-amounts-foundations.json  European Parliament grant ceilings & finals for EU foundations (2008-2025)
out/eu-party-amounts-legacy.json       historic 2004-2011 EP party/foundation PDF editions comparison
out/eu-party-amount-index.json         consolidated index across EP party & foundation series
out/eu-lobbying.json                   EU Transparency Register (June 2026), EP passes & Cat. IV think tanks (PROBE-020)
out/eu-fts.json                        Commission FTS endpoint & threshold probe (PROBE-013)
out/eu-fts-2024.json                   2024 Commission FTS EU-wide summary, countries/programmes & watch slice (no addresses)
out/eu-nl-overlap.json                 0/27 Dutch party-institute matches vs 3/3 controls in FTS 2024
out/eu-eca.json                        European Court of Auditors Annual Report & SR 32/2026 metrics (PROBE-014)
docs/INDEX.md                          what each document is, and which are load-bearing
docs/                                  contracts, findings, probes, design
docs/assets/                           README screenshots and hero banner
scripts/                               one script per artifact (including scripts/eu/), with rules enforced
src/aerarium/                          the ingestion and grading package
corpus/                                fetched source documents (gitignored, regenerable)
```

</details>

## Run it

```bash
uv venv .venv && .venv/bin/python -m pip install -e .
.venv/bin/aer sync && .venv/bin/aer ingest-budget && .venv/bin/aer ingest-recipients
.venv/bin/aer ingest-partijfinanciering --giften-years 2019-2025
.venv/bin/aer grade && .venv/bin/aer validate-party

bash scripts/fetch_tk2025.sh
.venv/bin/python scripts/ingest_tk2025.py
.venv/bin/python scripts/ingest_tk2025_post.py

# Everything after the ingest is ordered by dependency, and that order is computed rather than remembered:
# docs/MANIFEST.md carries the sequence build_manifest.py derived from each step's declared inputs, and the
# build fails if a step reads a file nothing earlier produces. Follow it literally; do not reorder by hand.
# The one genuinely surprising dependency is that `export_view.py` runs twice, because `classify_donors.py`
# reads its output and the derivation has to land back in the payload.

.venv/bin/python scripts/build_manifest.py      # writes docs/MANIFEST.md, incl. the rebuild order
.venv/bin/python scripts/check_page_renders.py  # executes the page's script under node
.venv/bin/python scripts/verify_bindings.py     # prints its own verdict line; the current run reports
                                                 # "261 checks: 23 through the prose-figure parser", the rest
                                                 # comparing an artifact, a document or the rendered page
                                                 # --canary proves the checker can fail
```

On a fresh clone (without fetching the local corpus or building `data/aerarium.duckdb`), the test, style, render, and
CI binding gates run offline:

```bash
.venv/bin/python -m pip install -e ".[dev]"
.venv/bin/pytest -v
.venv/bin/python scripts/check_page_renders.py
.venv/bin/python scripts/check_style.py --strict
.venv/bin/python scripts/verify_bindings.py --ci
.venv/bin/python scripts/verify_bindings.py --ci --canary
```

The report corpus is fetched with `scripts/fetch_corpus.sh` (92 documents) and the Rekenkamer corpus with
`scripts/fetch_rekenkamer.py` (2.677 pages, one request per second; optional `--firecrawl-pages` using `FIRECRAWL_API_KEY`
when the host blocks the direct path). Neither is mirrored here; see privacy.

## How the grading works

Six rungs, from appropriation to audit finding, in `docs/GRADING.md`. A euro's grade is how far down it survives:
`documented`, `named`, `partial`, `aggregate-only`, `absent`, `not-published`. The vocabulary is closed and is not
paraphrased anywhere in this repository.

The chain joins at **chapter × instrument type**, not at article: the two registers use the same words for
different grains, and `recipient_line.artikel` mixes article and article-onderdeel names (`PROBE-010`). Anything
graded from an article-level join would be a number about nothing.

## Rules this repository holds itself to

**Numbers.** Every published figure is scaled to k, m, bn or tn, rounded to three significant figures, and printed
with the exact euro amount beside it in the artifact and in the figure's tooltip. A percentage below 1% is given to two
decimals, because 0.97% rounded to 1% is a different claim from the 48.6% next to it. No cell prints a bare
seven-digit integer: a reader should never have to divide by a thousand to understand a sentence.


- A ceiling is not a payment, and an aggregate is not a flow.
- Absence is not zero. An empty page is `no-data-published`, never €0.
- A series that renames a category without saying so is a lie told in a chart.
- A balance is not a floor, and a percentage whose numerator and denominator cover different periods is not a share.
- No motive is inferred. The registers record transactions; where a reason is documented, it is quoted and attributed.
- **The gate prints its own count.** `scripts/verify_bindings.py` ends with a verdict line that begins
  **`261 checks: 23 through the prose-figure parser`**; the rest compare an artifact, a document or the rendered
  page against the thing it describes. The count is read off that line rather than maintained here, so it cannot
  drift from the gate unnoticed: adding or removing a check changes the line, not this sentence. Saying "237 bound
  figures" would overstate what the gate reads, which is the defect the gate exists to catch: every figure the
  parser reads is recomputed from the artifact, and the run fails when they disagree. It also executes the
  published page under node, because a correct payload is not a working page. It covers the claims listed in that
  file, not every number in the tree, and `--canary` perturbs one value to prove the checker can fail.
- Every artifact names its producer, or is declared `CURATED` with a reason, in `docs/MANIFEST.md`.

## Privacy

> [!NOTE]
> Street addresses, 6-character Dutch postcodes, and UBO places of residence are stripped from all published CSVs
> (keeping only the municipality/city name where published) and enforced automatically by the CI privacy guard.

The gift register publishes each donor's street address. Names, amounts, dates and recipients are what the Wfpp
publishes those contributions *for*, so they are here. Because a public list of "person + home address + political
donation" is a target list and nothing in this analysis needs one, only the city/municipality is retained in public
outputs; `out/gifts_donors.csv` keeps the full rows locally on the machine that built it and is gitignored.

The report corpus is likewise not mirrored: some of those documents quote a donor's address because the law requires
it, and indexing 92 of them together is a different act from the state publishing them one at a time.

## Data

- **Rijksfinancien open data** is CC-0 / public domain (Ministerie van Financiën).
- **CBS StatLine** tables (`85496NED`, `84120NED`, `84493NED`, `84116NED`, `84122NED`, `85456NED`) are licensed under
  [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/) by Centraal Bureau voor de Statistiek (CBS).
- **`partijfinanciering.nl` and Tweede Kamer 2025 ODS overviews (BZK)** print no licence statement; publication of that
  data is required by statute (Wfpp), not licensed as open data, and it is not described as CC-0 here.
- **Algemene Rekenkamer** publication pages state no licence either; the corpus is used for classification and is not
  republished.
- **European Commission (DG BUDG 2000–2025 XLSX, Financial Transparency System 2024 & Transparency Register)** datasets are licensed under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) by the European Commission / Joint Transparency Register Secretariat; street addresses, postcodes, phones, and individual accredited lobbyist names are omitted in published JSON outputs.
- **European Court of Auditors** reports are licensed under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) by the European Union.
- **European Parliament & APPF** funding PDFs, statutory registers, and Contributions & Donations workbooks are public Union documents used for extraction and verification.

## Why this repository exists

To follow public money and political party financing in the Netherlands with explicit provenance, grading every euro by how far along the chain it can still be traced. For what each document is, start at [docs/INDEX.md](docs/INDEX.md) and [docs/GRADING.md](docs/GRADING.md).

## License

The code, scripts, and documentation in this repository are licensed under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE), SPDX identifier `LicenseRef-MITNC-1.0`: MIT terms for everyone except Anthropic, PBC; source-available and not OSI-approved. The full text is in [LICENSE](LICENSE) and its canonical upstream is [github.com/the-shop/mitnc](https://github.com/the-shop/mitnc). Third-party government datasets retain their respective upstream terms described under [Data](#data).
