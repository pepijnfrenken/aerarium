# PROBE-018 — Reading the older European Parliament amount editions

`scripts/eu/parse_ep_amounts.py` reads the 2025 layout and returns `0 rows in 0 blocks` on the 2004–2008
party PDF. This probe adds `scripts/eu/parse_ep_legacy.py`, which reads the older layouts by table
structure instead of fixed coordinates, and documents where it stops. The artifact is
[`out/eu-party-amounts-legacy.json`](../out/eu-party-amounts-legacy.json).

## Files

All raw PDFs stay in the gitignored `.eu-probe/`. Every file below was fetched with a browser user
agent and checked to begin with `%PDF-`.

| File | Edition | Class | Bytes | Origin |
|---|---|---|---:|---|
| `.eu-probe/legacy_parties_2004_2008.pdf` | 2004–2008 coverage | Parties | 42,564 | [2012-10-10 Wayback](https://web.archive.org/web/20121010202808id_/http://www.europarl.europa.eu/pdf/grants/grant_amounts_parties_2004_2008.pdf) |
| `.eu-probe/legacy_foundations_2011.pdf` | April 2011, 2008/2–2011 coverage | Foundations | 104,525 | [2011-08-13 Wayback](https://web.archive.org/web/20110813121023id_/http://www.europarl.europa.eu/pdf/grants/grant_amounts_foundations.pdf) |
| `.eu-probe/parties_2018_retry.pdf` | January 2018 | Parties | 176,602 | [2018-06-24 Wayback](https://web.archive.org/web/20180624093426id_/http://www.europarl.europa.eu/pdf/grants/Funding_amounts_parties%2001-2018.pdf) |
| `.eu-probe/parties_2020.pdf` | February 2020 | Parties | 201,631 | [2020-04-11 Wayback](https://web.archive.org/web/20200411031805id_/https://www.europarl.europa.eu/contracts-and-grants/files/political-parties-and-foundations/european-political-parties/en-funding-amounts-parties-2020.pdf) |

The first extraction of the 2018 party PDF (`.eu-probe/parties_2018.pdf`, 1,867 B) was an HTML 429
page, not a PDF. A spaced refetch from the Wayback URL in PROBE-017 with a browser user agent returned
the real 176,602-byte PDF. Two attempts at the 2019 party replay
(`20190328091746id_/…/funding_amounts_parties_01-2019.pdf`) both returned the same 1,867-byte HTML 429
page, so the 2019 edition is **not** covered here; the 2020 edition stands in as the later modern file.

## The legacy layout

The 2004–2008 file prints one party per block of five year rows:

- heading `Grants from the European Parliament to political parties at European level`, years `2004-2008`;
- columns `Party | Abbreviated title | Year | Grant awarded (in EUR) | Final grant (in EUR)*`;
- amounts with **spaces** as thousands separators (`1 587 587`), split by the layout engine into
  digit tokens (`1`, `587`, `587`);
- a missing final printed `N/A`;
- a party with no grant at all printed as `-` in both money cells;
- an abbreviated title in its own column (EPP, PES, ELDR, …) and a `Total` block.

The 2011 foundation file has different coordinates again: the identity column starts at x≈52, the year
column is at x≈436 rather than x≈331, amounts are right-aligned, and a final that does not exist yet is
printed as a **blank**, not `N/A`. Blank finals are null; the printed `0` in the `2009**` row is a real
zero and stays zero.

## How the reader works

- A candidate row is a visual line (baseline clustering, 1.5 pt) with a year token and **only amount
  tokens to its right**. The year column is wherever the token is, so 331 and 436 both work. Prose to
  the right disqualifies the line: the 2011 footnote `… September - December 2008` contains a year and
  a dash but is not a row.
- Amount tokens are grouped into cells by horizontal gap: gaps over 6 pt break a cell, gaps inside a
  printed number are under 3 pt in every edition inspected. Printed forms `1 587 587` and `1.587.587`
  both reduce to the same integer.
- The first cell is the maximum awarded, the second the final. A blank second cell is null. `N/A` is
  null. A lone `-` is zero and is counted apart (`dash_as_zero`) because it is an explicit no-grant
  cell, not a missing value.
- A recipient block ends where the year sequence falls back (2004 after 2008). `Total` blocks are
  dropped.
- The name is the leftmost cell of each printed line (split from the next column at the same 6 pt
  gap), attached to the nearest row block. The 2011 file puts two different foundation names into one
  layout block, so the block cannot be the unit; the printed line can.
- The layout text layer is deduplicated by position; the number removed is reported
  (`duplicate_words_removed`). None of the four downloaded files carries a duplicate layer, so the
  dedupe path was exercised with a synthetic chunk (`Alpha` twice at one position → one word, one
  duplicate removed).
- Every emitted numeric amount is searched for in the document's own `pdftotext -layout` output in the
  form the document prints it, allowing any whitespace between digit groups.

## Results

| File | Rows | Blocks | Awarded in text | Final in text | Null finals (N/A) | Dash zeros | Anomalies | Unnamed |
|---|---:|---:|---|---|---:|---:|---:|---:|
| legacy_parties_2004_2008.pdf | 50 | 10 | 46/46 | 36/36 | 10 (10) | 8 | 0 | 0 |
| legacy_foundations_2011.pdf | 39 | 14 | 39/39 | 19/19 | 20 (0) | 0 | 0 | 0 |
| parties_2018_retry.pdf | 170 | 19 | 170/170 | 142/142 | 28 (0) | 0 | 0 | 0 |
| parties_2020.pdf | 182 | 19 | 182/182 | 150/150 | 32 (0) | 0 | 0 | 1 |
| parties_2025.pdf | 237 | 20 | 237/237 | 215/215 | 22 (0) | 0 | 0 | 0 |
| foundations_2025.pdf | 198 | 18 | 198/198 | 178/178 | 20 (0) | 0 | 0 | 0 |

The artifact combines the two legacy editions: 89 rows, `text_layer_check` 85/85 awarded and 55/55
final, 30 null finals of which 10 are printed `N/A`, 8 dash zeros, 0 unnamed rows.

Acceptance checks, all run against `out/eu-party-amounts-legacy.json`:

1. `European People's Party`, 2004 → awarded € 1.59 m, final € 1.05 m; `Party of European Socialists`,
   2006 → € 2.58 m awarded and paid. The exact cents are in the artifact, not in this sentence.
2. 140/140 numeric cells (85 awarded, 55 final) found in the text layer. The 8 dash cells emit `0` and
   are counted separately; the document prints `-`, not `0`, for those cells.
3. The 10 `N/A` finals are JSON `null`; `na_final_count` is 10 and no row carries the string `N/A`.
4. Two runs produce byte-identical output: `sha256 894232a3…639faa` for both.

## Refusals

The reader writes nothing and exits 1 when a file is not a PDF, when it finds no year-plus-amount
lines, when more than 10% of the numeric cells cannot be found in the file's own text layer, or when a
row resolves to more than two money columns. Verified:

```
$ parse_ep_legacy.py /tmp/refuse1.json .eu-probe/parties_2019.pdf parties
REFUSED .eu-probe/parties_2019.pdf: not a PDF (first bytes b'<!doctyp')
exit=1
$ parse_ep_legacy.py /tmp/refuse2.json .eu-probe/AAR-2024.pdf parties
REFUSED .eu-probe/AAR-2024.pdf: layout not readable — zero rows, zero year-plus-amount lines
exit=1
```

No artifact file was created in either case.

## Cross-check against the 2025 parser

Running the new reader on the 2025 party PDF gives 237 rows against 236 from `parse_ep_amounts.py`.
The differences are amounts the old parser could not read: `4.121.409**` and `0**` carry footnote
markers inside the cell, and `0` is a single digit that fails the old `\d{1,3}(\.\d{3})+` pattern. The
old output has `null` where the PDF prints `0`, and `null` for the 2023 final of ALDE; the new reader
reads `0` and `4.121.409`. Text-layer verification is 237/237 and 215/215.

One 2020 row is unnamed: its 2020 amount sits at the top of page 3 while its party name is at the foot
of page 2. The reader does not carry a name across a page break, so the row is emitted with
`party_or_foundation: null` rather than guessed; `unnamed_rows` counts it.

## What would break it next

The reader assumes a row's year is followed by at most two printed money columns. An edition that
prints three (for example requested / awarded / paid) produces three cells, which is counted as an
anomaly and refused rather than resolved by picking two. A second break is an edition that prints the
year *after* the amounts: every amount would then be left of the year token and the file would yield
zero rows and be refused.
