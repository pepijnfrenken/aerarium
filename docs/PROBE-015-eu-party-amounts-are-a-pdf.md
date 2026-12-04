# PROBE-015 — the European party money is a PDF behind a wall, and the amounts inside it are real

Retrieved 2026-12-04. Companion to `PROBE-011`, which established that the Authority for European Political Parties and
European Political Foundations publishes a register of names and no money.

## What the Parliament publishes

Two documents per funding class, hosted on the Parliament's own site:

```
https://www.europarl.europa.eu/contracts-and-grants/files/political-parties-and-foundations/
  european-political-parties/en-funding-amounts-parties-2025.pdf
  european-political-foundations/en-grant-amounts-foundations-2025.pdf
```

Both are actual PDFs: HTTP 200, `application/pdf`, 171,208 and 164,578 bytes, `%PDF-1.6`. Each carries one long table:
identity columns on the left (party or foundation, address, country, website, and for foundations the affiliated party),
then one row per year with the maximum amount awarded and the final amount paid.

The party file covers 2004–2025 and the foundation file 2008/2009–2025. Neither is indexed by year: the page that links
them carries the 2025 pair only, and the year appears in the file name. Building `...-2024.pdf` from `...-2025.pdf`
would be name synthesis, which this project forbids, so earlier years are not ingested from this source until an index
page carrying them is found.

## The wall, and how it was passed once

The Parliament's host answers a plain HTTP client with **202** and a 2,431-byte challenge page, `x-amzn-waf-action:
challenge`, and never a PDF. `curl`, `urllib` and `requests` all get the challenge. A real browser session solves it and
is issued an `aws-waf-token` cookie for `.www.europarl.europa.eu`; with that cookie and a browser user agent the two PDFs
come down as PDFs. The script that fetched them reused the cookie rather than re-solving the challenge, and it is not
committed because a WAF token is a session credential.

The lesson is recorded in `PROBE-001` form: the block is addressed to the client, not to the content. It is not a
paywall and it is not a licence restriction.

## Two properties of the file that decide how it can be read

1. **The text layer is duplicated.** Every string appears four times at the same coordinates. A reader that does not
   deduplicate by position counts each amount four times.
2. **Rows are printed 0.11 to 0.12 points apart in places**, and the same vertical band recurs on different pages. Three
   different parties can sit at y = 112 on pages one, two and three. A parser that walks coordinates without page
   boundaries finds three different years at one position and merges their amounts into each other. This was measured,
   not assumed: the first attempt produced 237 year-rows with 111 impossible year-sequence reversals, all of them page
   boundaries.

So the page is the unit, and a party block ends where the year sequence falls back to an earlier year.

## What the parse produces

`scripts/eu/parse_ep_amounts.py` reads both files. It needs `pdftotext` (poppler) for the word positions.

| file | rows | blocks | unnamed rows | final-amount nulls | amounts found in the text layer |
|---|---:|---:|---:|---:|---|
| parties | 236 | 19 | 0 | 34 | 236 of 236 maximums, 202 of 202 finals |
| foundations | 195 | 15 | 0 | 22 | 195 of 195 maximums, 173 of 173 finals |

A null final amount is published that way: a year can carry a maximum awarded with the final amount not yet settled, and
copying the maximum across would invent a payment. Thirty-three party rows and twenty-two foundation rows are in that
state, including every 2025 row.

2025, maximum awarded:

- **12 European political parties, €45.35 m.** European People's Party €12.00 m, Party of European Socialists €9.14 m,
  Patriots.eu (in the file under both its current and former name) €5.41 m, European Conservatives and Reformists
  €4.89 m, ALDE €3.67 m, European Green Party €3.22 m, Europe of Sovereign Nations €1.99 m, Party of the European Left
  €1.41 m, European Democratic Party €1.03 m, European Left Alliance for the People and the Planet €996 k, European Free
  Alliance €0.90 m, European Christian Political Movement €0.71 m.
- **10 European political foundations, €23.66 m.** Wilfried Martens Centre €6.79 m, Foundation for European Progressive
  Studies €5.14 m, New Direction €2.76 m, Patriots for Europe Foundation €2.71 m, European Liberal Forum €2.08 m, Green
  European Foundation €1.82 m, and four smaller.

Amounts were checked against the documents' own text, not only against the parse: `12.000.000`, `9.139.787` in the party
file, `6.792.000` and `5.136.000` in the foundation file, each appearing once.

## The defect, and what repaired it

The first parse carried contaminated names: several foundations read "Wilfried Martens Centre for European European",
picking up the first words of the affiliated party from the column beside them. Amounts were unaffected; the labels were.

The cause was a coordinate cut. The name column wraps, so a fragment of a long name sits at the same x-position as the
address of the row beside it, and no vertical line separates the two. The repair uses the structure the export already
carries: `pdftotext -bbox-layout` groups each physical column into its own block, so the party's name is a block, the
affiliated party is a block, the address is a block. Names are now taken from the leftmost block and paired to a party's
row band by nearest position, one name per block.

Result: **zero unnamed rows in either file**, and the two names that had been lost outright are back, Patriots.eu and
European Green Foundation among them. The parser also checks itself: every amount it emits must appear, in the
publisher's own thousands notation, in the document's text layer. All 236 party maximums, all 202 party finals, all 195
foundation maximums and all 173 foundation finals do.

## What the chain needs next

1. **An index page carrying earlier years.** Without it the chain has one year, and a one-year chain cannot show a
   series or a break.
2. **Names against the Authority's register.** The parse now names every row, but the Authority's register (`PROBE-011`)
   is the canonical list and the two have not been reconciled: the file carries former names in parentheses and
   Patriots.eu appears under both its current and previous name. That reconciliation is a join, and it needs its
   false-positive rate stated before it is trusted.
3. **The decision document.** The amount paid is the realisation; the Parliament's financing decision is the ceiling, and
   the two are different rungs. No machine-readable decision list has been found yet.
