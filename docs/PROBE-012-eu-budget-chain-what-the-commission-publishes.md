# Probe 012 — the EU budget can be followed top-down to the beneficiary; the rung that stops being a table is the amendment

The European budget is machine-readable at three of the four rungs this probe was asked to walk, and the rung where
it stops is the one the Dutch chain also finds hardest: the amendment. MFF heading, programme and budget line all
appear as coded columns in two files that answer `200` over plain HTTP, and the beneficiary plus the amount consumed
against them sits in a 20 MB XLSX per year. What is *not* machine-readable is the legal act that authorises the
money: the adopted budget and every amending budget resolve to EUR-Lex or to a PDF, and EUR-Lex answers a non-JS
client with the same AWS WAF challenge PROBE-011 recorded.

Everything below is one real call per row, made 2026-12-04 between 10:24 and 10:37 UTC, one request per second,
stopping at a `404`/`202` instead of retrying. Raw bodies are in `.eu-probe/` (gitignored). The fetcher is
`scripts/eu/fetch_budget.py`; the shape summary is `out/eu-budget.json`.

## The calls

| # | URL | status | content-type | bytes | what came back |
|---:|---|---:|---|---:|---|
| 1 | `https://commission.europa.eu/strategy-and-policy/eu-budget_en` | 200 | `text/html; charset=utf-8` | 183,274 | Landing page, title "The budgetary system of the European Union". 0 `<table>`, 0 document links; navigation to the annual-budget, long-term-budget, lifecycle and IFAR sections. |
| 2 | `.../annual-eu-budget/all-annual-budgets/2024_en` | 200 | `text/html; charset=utf-8` | 166,867 | 2024 publication index. **0 `<table>`**. Links: amending budgets **1–5/2024**, amending letter 1/2024, two Solidarity Fund mobilisations, Statement of Estimates, Implementation reports, working documents, and one `Adopted budget 2024` download. |
| 3 | `.../long-term-eu-budget/2021-2027/spending-and-revenue_en` | 200 | `text/html; charset=utf-8` | 153,569 | One document link: `eu_budget_spending_and_revenue_2000-2025.xlsx` (1.08 MB). 0 `<table>`. |
| 4 | `https://commission.europa.eu/document/download/9f334bee-…_en?filename=eu_budget_spending_and_revenue_2000-2025.xlsx` | 200 | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | 1,136,438 | **26 sheets, one per year 2000–2025.** Sheet `2024`: 198 `<row>` elements, coded hierarchy in column A, label in B, EUR million in C. |
| 5 | `https://commission.europa.eu/publications/amending-budget-no-12024_en` | 200 | `text/html; charset=utf-8` | 159,760 | 2 PDF links only: `COM_2024_80_1_EN_ACT_part1_v4.pdf` (294.97 KB) and `COM_2024_80_1_EN_Budgetary annex.pdf` (1.37 MB). 0 `<table>`. |
| 6 | `https://ec.europa.eu/budget/financial-transparency-system/index.html` | 200 | `text/html; UTF-8` | 37,403 | FTS application shell. 0 `<table>`, 0 document links: the search UI is rendered by script; the page's own text scopes the system to funding "implemented **directly** by the European Commission". |
| 7 | `https://data.europa.eu/api/hub/search/search?q=financial+transparency+system&limit=5` | 200 | `application/json` | 449,229 | Dataset `fts`, 52 distributions: 51 XLSX + 1 HTML. Years 2007–2023 × en/de/fr. `access_right: public`. No licence field. |
| 8 | `https://ec.europa.eu/budget/financial-transparency-system/download/2023_FTS_dataset_en.xlsx` | 200 | same XLSX type | 20,712,586 | **118,324 `<row>` elements (header + 118,323 data rows), 39 columns**, one sheet. Has `Budget line number`, `Budget line name`, `Programme name`, beneficiary name and country, contracted and consumed amounts. |
| 9 | `https://data.europa.eu/api/hub/search/search?q=EU+budget+expenditure+by+budget+line&limit=8` | 200 | `application/json` | 272,160 | 8 hits, all national/municipal datasets (AT, BE, FR, UK). **No EU budget-line dataset.** |
| 10 | `https://data.europa.eu/api/hub/search/catalogs/budg/datasets?limit=50` | **404** | `text/html` | 53 | body: `Resource not found`. The catalogue cannot be enumerated at that path. |
| 11 | `https://data.europa.eu/api/hub/search/search?q=budget&catalog=budg&limit=20` | 200 | `application/json` | 604,194 | `catalog` is **ignored** as a filter: 20 results from govdata, data-gov-be/uk/gr/ie/ro/at, Toulouse, none from BUDG. |
| 12 | `https://commission.europa.eu/publications/integrated-financial-and-accountability-reporting_en` | 200 | `text/html; charset=utf-8` | 162,503 | IFAR index: 11 year pages, 2015–2025. |
| 13 | `.../integrated-financial-and-accountability-reporting-2024_en` | 200 | `text/html; charset=utf-8` | 156,741 | Package page, 0 direct document links; points to 6 sub-publications: annual management and performance report, internal-audit report, **consolidated annual accounts**, overview, long-term forecast, discharge follow-up. |
| 14 | `https://commission.europa.eu/document/download/49259949-…_en` ("Adopted budget 2024") | 202 | `text/html; charset=UTF-8` | 2,035 | **redirect to `https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=oj:L_202400207`**, then AWS WAF challenge (`x-amzn-waf-action: challenge`, CloudFront). Body is "JavaScript is disabled … we need to verify that you're not a robot". The legal budget never arrived. |
| 15 | `.../consolidated-annual-accounts-european-union-financial-year-2024_en` | 200 | `text/html; charset=utf-8` | 150,948 | One document link, one PDF: `2024 IFAR_Annual Accounts_COM_2025_359_1_EU_WEB.pdf` (3.1 MB, `COM(2025) 359`). |
| 16 | `https://data.europa.eu/api/hub/search/search?q=amending+budget+European+Union&limit=5` | 200 | `application/json` | 157,810 | 5 hits: Salzburg supplementary budget, Zenodo research data, Dutch HICP series. **No EU amending-budget dataset.** |

Row 10 is the only `404`; row 14 is the only challenge. Both were recorded and the route changed rather than retried.

## Rung 1 — MFF headings and the programmes under them: machine-readable

`eu_budget_spending_and_revenue_2000-2025.xlsx` (rows 3–4) is the top of the chain as data, not as a document. One
sheet per year; the 2024 sheet has 198 `<row>` elements whose first column is a dotted code, second column the label, third the
amount:

    A=1.     B=Single Market, Innovation and Digital              C=25863.868213650028
    A=1.0.1  B=Cluster 01 - Research and Innovation               C=14877.714511450025
    A=1.0.11 B=Horizon Europe                                     C=13803.451694530026
    A=1.0.12 B=Euratom Research and Training Programme             C=404.75353431999997
    A=1.0.21 B=InvestEU Fund                                      C=3090.3619056399998
    A=1.0.221 B=Connecting Europe Facility (CEF) - Transport       C=2106.6836807700001

So the code is hierarchical — `heading . cluster . programme`, and deeper where a programme has facilities
(`1.0.221`). The rest of the row is dimensioned: column D `earmarked`, column E `of which NGEU`, column G `non-EU`,
column H `EU-27`, and columns I–AI the 27 member states by ISO code (`BE BG CZ DK DE EE IE EL ES FR HR IT CY LV LT
LU HU MT NL AT PL PT RO SI SK FI SE`). Column F carries no label in the header rows read; it is not described here.

Unit is stated in the sheet's own header cell: `2024\n(EUR million)`. Nothing was summed or converted.

The **legal act** is the opposite: the page's `Adopted budget 2024` link (row 14) is not a file at all, it is a
redirect into EUR-Lex `OJ L 2024/207`, which a non-JS client cannot read. Same gate as PROBE-011 rows 13–16.

## Rung 2 — amending and transfer budgets: documents only

This is the rung that stops. The 2024 index (row 2) lists five amending budgets, an amending letter, two Solidarity
Fund mobilisations, the Statement of Estimates and the working documents — and it lists them as *publication pages*,
with **zero `<table>` elements on the page**. Row 5 is the shape of each of them: a Commission proposal PDF plus a
"Budgetary annex" PDF.

    COM_2024_80_1_EN_ACT_part1_v4.pdf          294.97 KB   the draft amending budget
    COM_2024_80_1_EN_Budgetary%20annex.pdf       1.37 MB   the tables

Two independent checks say nothing machine-readable exists for this rung: the data.europa.eu search for EU amending
budgets returned no EU dataset (row 16), and the BUDG catalogue could not be enumerated (row 10, `404`; row 11 shows
the `catalog` filter is ignored, so the noise in row 11 is not evidence either way — it is a failed query, reported
as such).

**Transfers** (the mouvements de crédits that move money between lines inside a heading) are the EU twin of the
suppletoire wet's second half. They were **not probed**: no transfer page was found in the navigation of rows 1–2,
and it is not claimed here that one does not exist. That is the first open question below.

## Rung 3 — budget lines: they exist, but only as columns of the FTS file, never as their own register

The budget line number is real and it is in the data — inside the FTS export, not in a budget-lines table:

    AD  Budget line number    14 02 02 40
    AE  Budget line name      People — Global Challenges
    AF  Programme name        6.0.111 - Neighbourhood, Development and International Cooperation Instrument

That AF value carries the same dotted MFF/programme code the rung-1 XLSX uses (`6.0.111` against `1.0.11`), so the
top-down join is *available in the source columns* — but the two schemes are not identical (three segments vs. two),
and no crosswalk file was found. Treating `6.0.111` and `6.0.11` as the same node is a join, and per
`docs/SCOPE-EU.md` a join is a claim with a stated rule, not a fact.

No standalone "budget lines per programme per year" table was located: row 9's EU-budget-line search returned only
national datasets, and the annual budget index (row 2) carries no table. The line number is therefore
**machine-readable only as a dimension of the beneficiary file**, i.e. you can get lines that had payments in a
year, not the full nomenclature of lines that were budgeted, including those with zero.

## Rung 4 — execution: XLSX at beneficiary level, PDF at the certified level

Two different things are published and they are not the same quantity.

**At beneficiary level — XLSX, per year.** Row 8: `2023_FTS_dataset_en.xlsx`, 20.7 MB, **118,324 `<row>` elements × 39 columns**,
one sheet. First data row (abbreviated):

    Year 2023 | Budget "EU Budget - European Commission" | LC SCR.LCM.444042.02 | ref SCR.CTR.444042.01.1
    Beneficiary INTERNATIONAL BANK FOR RECONSTRUCTION … | Country United States
    P Beneficiary's contracted amount       427000000
    R Beneficiary's estimated consumed amt 227000000
    S Commitment contracted amount (A)     427000000
    U Commitment total amount (A+B)        427000000
    V Commitment consumed amount           227000000
    AD Budget line number 14 02 02 40 | AF Programme 6.0.111 - Neighbourhood, …
    AK Management type Direct management | AJ Type of contract Action Grant

Note what the amount columns are: **commitments, contracted and (estimated) consumed**. This is not the payment
ledger and it is not a ceiling. It is the third quantity `docs/GRADING.md` warns about — named payment — and it can
be read at line level only by summing beneficiary rows, which is exactly the operation the grading document forbids
doing across registers without saying so.

**At the certified level — PDF.** Row 15: `COM(2025) 359`, the consolidated annual accounts for 2024, a single 3.1 MB
PDF. This is the legally certified execution and it is a document. The other five IFAR sub-publications (row 13) are
publication pages, not data.

**Coverage limit that is in the source's own words.** Row 6, the FTS index: the system covers funding "implemented
**directly** by the European Commission (at Headquarters or in EU delegations to non-EU countries)". Shared
management — cohesion and agricultural funds, the largest headings — is therefore *outside* this file. A top-down
walk that stops at FTS does not reach the majority of the budget, and the rung-1 XLSX cannot be reconciled to it by
construction.

## What an ingester could build now

1. **Rung 1, fully.** Parse `eu_budget_spending_and_revenue_2000-2025.xlsx`: 26 sheets, one row per code, columns
   total / earmarked / NGEU / non-EU / EU-27 / 27 member states, unit EUR million. This is a clean, dimensioned,
   licence-unverified but publicly served file. It gives heading → cluster → programme for every year 2000–2025.
2. **Rung 3–4, for direct management only.** Parse the 17 FTS XLSX files (2007–2023, en). Key on
   `Year + Budget line number + Programme name + beneficiary + LC/commitment reference`. Columns AD/AE/AF give the
   line and the programme; S/U/V give contracted, total and consumed; N gives the beneficiary country and F the
   registration number where one exists. 118,323 data rows in 2023 alone.
3. **The join between them is a deliverable, not an assumption.** The programme code in FTS (`6.0.111`) and in the
   budget XLSX (`1.0.11`) are the same *scheme* and different *granularity*; publish the mapping rule and the
   unmatched rate before either number is shown next to the other.
4. **Do not reconcile FTS `consumed` to the annual accounts PDF.** One is an estimate per commitment, the other is
   the certified outturn; they are two rungs, and `docs/GRADING.md` already says ceilings, realisations and named
   payments never add up.

## What must be published, and is a hard gap

| gap | what exists instead | document reference |
|---|---|---|
| The **adopted budget** as a machine-readable act | an EUR-Lex OJ page behind a WAF challenge (`202`, row 14) | `OJ L 2024/207` |
| **Amending budgets (AB 1–5/2024)** as tables | proposal PDF + "Budgetary annex" PDF per AB | `COM(2024) 80 final`, row 5 |
| **Transfers** (mouvements de crédits) | not located at all | — not probed, see limits |
| **Budget line nomenclature** as a register, including lines with zero | lines appear only as a column of payments made | FTS col. AD/AE, row 8 |
| **Execution, certified, per line** | one 3.1 MB PDF | `COM(2025) 359`, row 15 |
| **Execution for shared management** (cohesion, agriculture) | absent from FTS by the source's own scope statement | row 6 |

## Licence and retrieval date

- Commission pages and XLSX (rows 1–5, 12–15): no licence statement in the body of any page fetched; the footer
  links the Commission legal notice, which was **not** read here. Do not write a licence into `source_fetch` for
  these until one is read.
- data.europa.eu record `fts` (rows 7–8): `access_right` = `public`; the record has **no licence field**. The
  licence of the FTS file itself is therefore unverified.
- EUR-Lex (row 14): **not observed**, the WAF challenge returned before any notice.
- Retrieval date for every row: **2026-12-04** (10:24–10:37 UTC).

## What this probe could not establish

- Whether a **transfers** register exists and in what format. No page in the navigation of rows 1–2 is titled
  transfers, and the absence was not established by search.
- Whether the **Budgetary annex** PDF of an amending budget is a line-level table (it is named as one; the body was
  not fetched, and a label is not a column).
- Whether the **adopted budget** exists anywhere as structured data — EUR-Lex publishes consolidated legal texts and
  the Cellar/FORMEX representation was not attempted, so "only as a document" is a statement about the HTTP routes
  probed here, not about the OJ's internal format.
- Whether **FTS continues past 2023** — the data.europa.eu record is the authority used here and it stops at 2023,
  while the site's own download directory was not enumerated.
- The **licence** of every Commission file above.

Each of these is settled by one more fetch, not by another probe: the first is `.../how-it-works/annual-lifecycle/
figures-2021-2027_en` (a link in the navigation of row 1, not yet visited), which is where the Commission keeps its
per-heading execution figures; the second is the Budgetary annex PDF of row 5.
