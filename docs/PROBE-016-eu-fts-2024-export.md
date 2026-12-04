# Probe 016 — the 2024 FTS export, read end to end

Retrieved 2026-12-04 UTC. Companion to `PROBE-013`, which recorded the shape from a sample. This probe reads all
106,358 records and publishes the count, the structure and the watch rows in `out/eu-fts-2024.json`.

## The file

A plain HTTP request returned a CSV, not a ZIP or an HTML page. The response carried no licence header.

| URL | HTTP | Content-Type | Bytes | SHA-256 | Retrieved |
|---|---:|---|---:|---|---|
| <https://ec.europa.eu/budget/financial-transparency-system/download/2024_FTS_dataset_en.csv> | 200 | `text/csv` | 106,848,485 | `98a580f8…99d4fb` | 2026-12-04T10:54:16Z |

The body is UTF-8 with a BOM, comma-delimited, 39 fields, 106,358 data records and no row of the wrong width. Every
record is `Year = 2024`; this file does not mix years. The header begins:

```
Year,Budget,Reference of the Legal Commitment (LC),Reference (Budget),Name of beneficiary,
Main registration number of beneficiary,VAT number of beneficiary,Not-for-profit organisation (NFPO),…
```

The full 39-field list is `fields` in the artifact, in the published order. The capture is kept at
`.eu-probe/eu4-fts-2024.csv` (gitignored) and its headers at `.eu-probe/eu4-fts-2024.headers`.

## Three structural facts

1. **A record is not a payment, and one commitment repeats across rows.** The 106,358 records carry 28,788 distinct
   legal commitments and 81,983 distinct commitment–beneficiary pairs. 14,282 pairs have more than one row, covering
   38,657 records, and 9,378 of those pairs print a different beneficiary amount on different rows. The commitment-level
   fields repeat the same project-wide amount on every beneficiary row, so the commitment total sums to €322 bn while
   the beneficiary-level contracted amount sums to €135 bn.
2. **The amount columns are not interchangeable, and some are placeholders.** `Beneficiary’s contracted amount (EUR)`
   is numeric in all 106,358 records. 1,839 records print `*****` in the estimated contracted and commitment fields;
   1,877 print `-` for estimated consumed; 38 print `-` for estimated contracted. Summing `Commitment total amount`
   therefore counts one commitment once per beneficiary row.
3. **The export is beneficiary lines under two management modes, not a cash ledger.** 103,099 records are direct
   management and 3,259 indirect; 85,811 operational and 20,547 administrative. They span 424 budget lines, 111
   programmes and 189 beneficiary countries.

| Amount field, as published | Sum of printed values (EUR) | Numeric records | Placeholders |
|---|---:|---:|---|
| Beneficiary’s contracted amount (EUR) | 135,242,584,975.19 | 106,358 | none |
| Beneficiary’s estimated contracted amount (EUR) | 135,244,470,475.45 | 104,481 | `*****` ×1,839; `-` ×38 |
| Beneficiary’s estimated consumed amount (EUR) | 35,988,980,637.42 | 104,481 | `-` ×1,877 |
| Commitment contracted amount (EUR) (A) | 322,432,316,413.00 | 104,519 | `*****` ×1,839 |
| Additional/Reduced amount (EUR) (B) | 1,166,814.00 | 104,519 | `*****` ×1,839 |
| Commitment total amount (EUR) (A+B) | 322,433,483,226.00 | 104,519 | `*****` ×1,839 |
| Commitment consumed amount (EUR) | 115,704,996,353.00 | 104,519 | `*****` ×1,839 |

The artifact's primary total is the first row: it is the only per-beneficiary, per-record amount and it is numeric
everywhere. The totals are sums of the values printed on each row, not deduplicated by legal commitment. None of these
numbers is an annual cash payment; the consumed columns are the Commission's estimates.

## Watch: no European party or foundation is a named FTS beneficiary

Zero records match any of the 34 cleaned names from `out/eu-party-amounts-parties.json` and
`out/eu-party-amounts-foundations.json` by normalized equality. The only hit is fuzzy, and it is the wrong entity:

| Beneficiary as printed | Country | Contracted (EUR) | Match | What it is |
|---|---|---:|---|---|
| `YOUTH OF THE EUROPEAN PEOPLE'S PARTY*` | Belgium | 100,000.00 | fuzzy: `european people s party` is a contiguous token run inside the name | The youth organisation, under Erasmus+ operating grant `JAG.1473291.1` on line `07 03 02 00`; not the party |

The European People's Party itself, the Party of European Socialists, the European Green Party, the European Free
Alliance, the European Left, the European Democratic Party, the European Conservatives and Reformists, ALDE, the
Wilfried Martens Centre, the Green European Foundation, the European Liberal Forum, Sallux and the other 33 cleaned aliases
have no row. This is "not published", not "not paid": the Parliament finances parties and foundations under its own
budget and regulation, and the FTS export covers Commission-managed commitments.

The Netherlands watch is large by construction: 3,429 records name a Dutch beneficiary, and 1,160 of them match at
least one of the required keywords, carrying €628 m in contracted amounts. Keyword overlaps, so the per-keyword counts
do not add up to 1,160.

| Keyword | Records |
|---|---:|
| stichting | 955 |
| foundation | 47 |
| instituut | 97 |
| institute | 113 |
| centrum | 156 |
| centre | 68 |
| denktank | 0 |
| think tank | 0 |

Each watch row is kept as the full 39-field record plus `_matches`, one block per rule that fired: the field, the
matched string, the rule, a fuzzy flag, and for party aliases the published name and cleaned alias. The party alias
cleaning cuts at `*`, drops parenthetical former names, removes address tokens observed in the contaminated PDF
identity column, folds diacritics and collapses a repeated token. The current alias hashes used are recorded in
`watch.alias_sources`, and `Address`/`Postal code` are omitted from `watch.rows` (keeping `City` and `NUTS2` alongside
top-country, top-programme, and Netherlands beneficiary summaries).

## Licence

The CSV response states no licence. The Commission's legal notice states the default: "Unless otherwise indicated
(e.g. in individual copyright notices), content owned by the EU on this website is licensed under the Creative
Commons Attribution 4.0 International (CC BY 4.0) licence" (<https://commission.europa.eu/legal-notice_en>). The
artifact records that statement and its source under `provenance.licence`.

## Reproduce

```sh
# fetch (kept outside the repository)
curl -sS -D .eu-probe/eu4-fts-2024.headers -o .eu-probe/eu4-fts-2024.csv \
  https://ec.europa.eu/budget/financial-transparency-system/download/2024_FTS_dataset_en.csv

python3 scripts/eu/ingest_fts.py
```

The script is stdlib-only, uses `csv.reader`, and streams both passes (SHA-256, then aggregation). It writes
`out/eu-fts-2024.json` (1.2 MB). Recomputing any number in this probe means reading that file: `counts`, `structure`,
`amounts.totals` and `watch.summary` are the four blocks the prose draws on.

## Confidence

Directly observed from the complete 2024 export: row count, field list, row grain, dimension counts, amount totals,
placeholder counts, every watch row and every match block. The licence comes from the Commission's legal notice, not
from the CSV headers. Not established: whether these commitment lines correspond to final recipients or to cash paid;
why the Parliament's party financing is outside this export (the FTS About/FAQ boundary would settle it); and whether
the eight names whose aliases still carry PDF bleed would match under the register's canonical spellings. Absence from
this register is not absence of payment.

## Highest-value follow-up

Join the 1,160 Dutch keyword watch rows to the national recipient register and `out/thinktanks.json`. That is the
smallest concrete test of the EU–NL entity join: it measures how many FTS beneficiaries the Dutch layer already names,
and it costs one name-matching pass over a set this probe has already isolated.
