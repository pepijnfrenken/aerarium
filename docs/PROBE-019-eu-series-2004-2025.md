# PROBE-019 — European Parliament funding amount series, 2004–2025

## Result

`out/eu-party-amounts-series.json` contains 983 unconflicted entity-year rows, 291 conflicts, and 32 rows whose entity names remain unresolved. It has entries for every year from 2004 through 2025. Because the unresolved rows do not name an entity, the artifact does not establish complete entity coverage; the gate is therefore **FAIL** for the requested complete party and foundation series.

Each named row carries the parser path in `reader`, its input PDF in `source_file`, both amount fields, and flags for printed dashes or N/A. Rows supported by agreeing editions include `corroborating_files`. Disagreements are in `conflicts`, with every observed amount and source file. Duplicate named entity-year keys are absent from `rows`.

## Editions and text-layer checks

The 31 editions below are the files consumed by `scripts/eu/build_series.py`. The reader is `scripts/eu/parse_ep_legacy.py` for every edition. Fractions show emitted maximum and final numeric cells found in that PDF's text layer.

| Edition / coverage | Class | Parsed rows | Unnamed from reader | Maximum matched | Final matched | Source file |
|---|---|---:|---:|---:|---:|---|
| 2004–2008 | Parties | 50 | 0 | 46/46 | 36/36 | `.eu-probe/eu7-00-grant_amounts_parties_2004_2008_pdf.pdf` |
| 2011 | Foundations | 39 | 6 | 39/39 | 19/19 | `.eu-probe/eu7-01-grant_amounts_foundations_pdf.pdf` |
| 2011 | Parties | 77 | 0 | 77/77 | 55/55 | `.eu-probe/eu7-02-grant_amounts_parties_pdf.pdf` |
| 2012 | Foundations | 51 | 11 | 51/51 | 36/36 | `.eu-probe/eu7-03-Grant_amounts_foundations_per_11_2012_pdf.pdf` |
| 2012 | Parties | 90 | 5 | 90/90 | 65/65 | `.eu-probe/eu7-05-grant_amounts_parties_01_03_2012_pdf.pdf` |
| 2013 | Foundations | 64 | 4 | 64/64 | 39/39 | `.eu-probe/eu7-07-Grant_amounts_foundations_per_03_2013_pdf.pdf` |
| 2013 | Parties | 103 | 3 | 103/103 | 76/76 | `.eu-probe/eu7-09-grant_amounts_parties_25_03_2013_pdf.pdf` |
| 2014 | Foundations | 77 | 2 | 77/77 | 50/50 | `.eu-probe/eu7-10-Grant_amounts_foundations_03_2014_pdf.pdf` |
| 2014 | Parties | 116 | 0 | 116/116 | 102/102 | `.eu-probe/eu7-13-Grant_amounts_parties_11_2014_pdf.pdf` |
| 2015 | Foundations | 85 | 1 | 85/85 | 62/62 | `.eu-probe/eu7-14-Grant_amounts_foundations_2003_2015_new_20logo_pdf.pdf` |
| 2015 | Parties | 127 | 3 | 127/127 | 102/102 | `.eu-probe/eu7-16-Grant_amounts_parties_2003_2015_new_20logo_pdf.pdf` |
| 2016 | Foundations | 102 | 4 | 102/102 | 89/89 | `.eu-probe/eu7-19-Grant_amounts_foundations_09_2016_pdf.pdf` |
| 2016 | Parties | 144 | 0 | 144/144 | 129/129 | `.eu-probe/eu7-21-Grant_amounts_parties_09_2016_pdf.pdf` |
| 2017 | Foundations | 122 | 3 | 122/122 | 104/104 | `.eu-probe/eu7-24-Grant_amounts_foundations_10_2017_pdf.pdf` |
| 2017 | Parties | 160 | 0 | 160/160 | 143/143 | `.eu-probe/eu7-26-Grant_amounts_parties_10_2017_pdf.pdf` |
| 2018 | Foundations | 132 | 0 | 132/132 | 105/105 | `.eu-probe/eu7-27-Grant_amounts_foundations_2001_2018_pdf.pdf` |
| 2018 | Parties | 170 | 0 | 170/170 | 142/142 | `.eu-probe/eu7-28-Funding_amounts_parties_2001_2018_pdf.pdf` |
| 2019 | Foundations | 142 | 0 | 142/142 | 121/121 | `.eu-probe/eu7-30-grant_amounts_foundations_01_2019_pdf.pdf` |
| 2019 | Parties | 180 | 0 | 180/180 | 158/158 | `.eu-probe/eu7-32-funding_amounts_parties_01_2019_pdf.pdf` |
| 2020 | Foundations | 131 | 1 | 131/131 | 77/77 | `.eu-probe/eu7-33-en_grant_amounts_foundations_2020_pdf.pdf` |
| 2020 | Parties | 184 | 1 | 184/184 | 151/151 | `.eu-probe/eu7-34-en_funding_amounts_parties_2020_pdf.pdf` |
| 2021 | Foundations | 162 | 4 | 162/162 | 141/141 | `.eu-probe/eu7-35-en_grant_amounts_foundations_2021_pdf.pdf` |
| 2021 | Parties | 202 | 0 | 202/202 | 181/181 | `.eu-probe/eu7-36-en_funding_amounts_parties_2021_pdf.pdf` |
| 2022 | Foundations | 172 | 10 | 172/172 | 151/151 | `.eu-probe/eu7-37-en_grant_amounts_foundations_2022_pdf.pdf` |
| 2022 | Parties | 212 | 0 | 212/212 | 191/191 | `.eu-probe/eu7-38-en_funding_amounts_parties_2022_pdf.pdf` |
| 2023 | Foundations | 182 | 28 | 182/182 | 160/160 | `.eu-probe/eu7-39-en_grant_amounts_foundations_2023_pdf.pdf` |
| 2023 | Parties | 202 | 36 | 202/202 | 178/178 | `.eu-probe/eu7-40-en_funding_amounts_parties_2023_pdf.pdf` |
| 2024 | Foundations | 192 | 0 | 192/192 | 171/171 | `.eu-probe/eu7-41-en_grant_amounts_foundations_2024_pdf.pdf` |
| 2024 | Parties | 230 | 0 | 230/230 | 209/209 | `.eu-probe/eu7-42-en_funding_amounts_parties_2024_pdf.pdf` |
| 2025 | Foundations | 202 | 0 | 202/202 | 181/181 | `.eu-probe/eu7-43-en_grant_amounts_foundations_2025_pdf.pdf` |
| 2025 | Parties | 244 | 0 | 244/244 | 211/211 | `.eu-probe/eu7-44-en_funding_amounts_parties_2025_pdf.pdf` |

## Refusals

No selected edition was refused by the parser. All 31 returned rows and had complete text-layer matches for emitted numeric cells.

Two alternative modern 2019 origin URLs in the existing fetch log were refused by the Parliament WAF. Both returned HTTP 202, `text/html; charset=UTF-8`, and zero bytes. The indexed archived January 2019 parties and foundations PDFs listed above were available and parsed. They are the editions included here.

## Per-year counts and conflicts

The parties and foundations columns count named, unconflicted output rows. Conflict entries are separate because no edition was selected when amounts disagree. Unresolved name counts expose parsed rows that could not safely be attributed to an entity.

| Year | Parties | Foundations | Conflicts | Unresolved names |
|---:|---:|---:|---:|---:|
| 2004 | 22 | 0 | 0 | 0 |
| 2005 | 22 | 0 | 0 | 0 |
| 2006 | 32 | 0 | 2 | 1 |
| 2007 | 34 | 0 | 0 | 1 |
| 2008 | 26 | 46 | 9 | 7 |
| 2009 | 32 | 41 | 0 | 1 |
| 2010 | 16 | 32 | 16 | 1 |
| 2011 | 20 | 45 | 18 | 7 |
| 2012 | 27 | 48 | 21 | 5 |
| 2013 | 25 | 48 | 25 | 2 |
| 2014 | 15 | 39 | 32 | 1 |
| 2015 | 30 | 42 | 24 | 2 |
| 2016 | 28 | 41 | 22 | 3 |
| 2017 | 28 | 38 | 25 | 1 |
| 2018 | 12 | 24 | 18 | 0 |
| 2019 | 10 | 22 | 20 | 0 |
| 2020 | 9 | 20 | 18 | 0 |
| 2021 | 6 | 22 | 15 | 0 |
| 2022 | 4 | 16 | 17 | 0 |
| 2023 | 11 | 6 | 9 | 0 |
| 2024 | 11 | 11 | 0 | 0 |
| 2025 | 12 | 10 | 0 | 0 |

The 291 conflicts are fully enumerated in `out/eu-party-amounts-series.json`. Each entry names the entity, class, and year, and carries all conflicting maximum/final values, reader identifiers, and source files. No conflicting value was selected into `rows`.

The weakest year by named, unconflicted row count is 2023, with 17 rows and 9 conflict entries. The artifact has 32 unresolved names overall, concentrated in 2008, 2011, and 2012-era source pages. Those records retain their printed amounts and source file under `unresolved_rows`; they do not count as named series rows.

## Verification

- Duplicate named `(kind, party_or_foundation, year)` keys in `rows`: 0.
- Edition text-layer mismatch count: 0 of 31 editions.
- Per-year count keys: all 22 years from 2004 through 2025.
- Two consecutive builder reruns produced byte-identical JSON: SHA-256 `e050e9dff846a71292745a29e6b880692c03ad4e4b406f1835d23d8d0c5dc5a6` for both runs.
- Builder command: `python scripts/eu/build_series.py`.
