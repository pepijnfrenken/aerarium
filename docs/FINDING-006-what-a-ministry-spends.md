# Finding 006 — How big is a ministry, and what is it spending?

**Correction, 2026-11-21.** The first version of this finding reported a gross chapter sum of EUR 493 bn and
programme spending of EUR 336 bn. Both were wrong, and the cause was a column I never filtered on.
`budget_line` carries a `vuo` axis with three values: **`O` = ontvangsten (receipts)**, **`U` = uitgaven
(expenditure)**, **`V` = verplichtingen (commitments)**. I summed all three. On the 2016 realised account (`JV`), the
three axes sum to EUR 788 bn against EUR 327 bn on the expenditure axis alone — **2.41×** — and I published the 2024
total without checking it against a neighbouring year. The check that caught it was an eleven-year series in
`scripts/flow.py`: a fall of more than half in a single year was not a budget cut, it was my query.

The magnitudes this paragraph carried before the correction (EUR 698 bn, EUR 899 bn, EUR 338 bn) do not reproduce from
the store as it now stands, under any phase or axis rule I can reconstruct. They are withdrawn rather than restated: a
figure that cannot be recomputed does not belong in a correction note.

**Corrected answer, 2024, realised account, expenditure axis only:** **EUR 401 bn**. Of that,
**EUR 59.3 bn** is financial transactions and **EUR 10.6 bn** moves to another budget chapter.
**Programme spending is EUR 331 bn.** Personnel is **EUR 17.5 bn, or 5.3% of programme spending**
(4.4% of the gross expenditure axis) — and that is not the state's wage bill, for the reason in
section 4. The two shares have different denominators and are published side by side in the artifact
(`personnel_share_of_expenditure_pct` over programme spending, `personnel_share_of_axis_pct` over the
gross axis); they are never one number.

Artifact: `out/govrun.json`, built by `scripts/govrun.py`. Bound in `scripts/verify_bindings.py`.

## 1. The three axes

| axis | `vuo` | 2024 (€k) | what it is |
|---|---|---:|---|
| receipts | `O` | 92.034.075 | money coming in, including fund revenues and fines |
| **expenditure** | `U` | **401.303.575** | what the chapters spend |
| commitments | `V` | — (no rows) | verplichtingen; the 2024 JV carries no commitment rows at all, so the artifact publishes `commitments_k: null` with `commitments_rows: 0` — absent, not zero. Present in the store 2016–2022, absent from 2023 onward. |

Commitments are not a smaller version of expenditure and were never additive to it. Where both exist they
differ in timing, not in kind. Adding them is the error this finding used to make.

## 2. Within the expenditure axis

| category | amount (€k) | share of axis | what it is |
|---|---:|---:|---|
| programme spending | 331.469.674 | 82.6% | money leaving for people, goods, subsidies and transfers |
| financial transactions | 59.267.080 | 14.8% | `Leningen` 57.490.007; `Mutaties in rekening-courant en deposito's`; `Vermogensverschaffing/-onttrekking`; `Storting/onttrekking begrotingsreserve` |
| inter-chapter transfers | 10.566.821 | 2.6% | `Bijdrage aan (andere) begroting(shoofdstukken)` — one chapter paying another |

The classification of every instrument is printed inside the artifact, so a reader who disagrees can recompute.

Two rows show why the axis matters. **Financiën** appears in the chapter table at EUR 76.3 bn and is a
**EUR 21.7 bn** ministry with **EUR 54.6 bn** of loans and treasury movements beside it. **IenW** appears at
EUR 13.9 bn and is **EUR 3.51 bn** of spending plus a **EUR 10.4 bn** transfer to the funds.

## 3. Each chapter on programme spending, 2024 (€k)

Personnel percentages in this table divide by the chapter's **programme spending** (column 3), the
same denominator as the national 5.3%. The artifact's per-chapter `personnel_share_of_realised_pct`
divides by the **gross chapter sum** (`realised_k`), which is why IX reads 5.9% there and 20.8% here —
two different denominators, never one number. A dash in the personnel column means the chapter carries
no `Personele uitgaven` rows at all in 2024 (the artifact publishes `personnel_k: null` with
`personnel_rows: 0`), which is not the same as a zero sum over existing rows. Two shares fall below one
percent and carry two decimals under the rule in `docs/STYLE.md` — XV at 0.46% and VIII at 0.68% — because
rounding to one decimal would print them as 0.5 and 0.7, dropping a measured digit.

| ch | ministry | programme | not programme | personnel | personnel % of programme |
|---|---|---:|---:|---:|---:|
| XV | Sociale Zaken en Werkgelegenheid | 110.211.151 | 59.366 | 511.117 | 0.46% |
| VIII | Onderwijs, Cultuur en Wetenschap | 53.448.818 | 3.014.965 | 365.321 | 0.68% |
| B | Gemeentefonds | 43.835.927 | 0 | — | — |
| VI | Justitie en Veiligheid | 25.483.438 | 0 | 1.447.008 | 5.7% |
| IX | Financiën en Nationale Schuld | 21.725.430 | 54.586.916 | 4.521.103 | 20.8% |
| XVI | Volksgezondheid, Welzijn en Sport | 15.729.481 | 21.438 | 509.869 | 3.2% |
| X | Defensie | 12.358.734 | 89.477 | 8.308.166 | 67.2% |
| VII | Binnenlandse Zaken en Koninkrijksrelaties | 10.762.328 | 162.943 | 466.542 | 4.3% |
| V | Buitenlandse Zaken | 10.187.379 | 0 | — | — |
| XIII | Economische Zaken | 8.775.808 | 1.233.862 | 551.702 | 6.3% |
| C | Provinciefonds | 3.954.345 | 0 | — | — |
| XVII | Buitenlandse Handel en Ontwikkelingssamenwerking | 3.945.006 | 40.800 | — | — |
| XIV | Landbouw, Natuur en Voedselkwaliteit | 3.937.436 | 106.519 | 196.179 | 5.0% |
| XII | Infrastructuur en Waterstaat | 3.510.189 | 10.408.456 | 602.353 | 17.2% |
| A | Infrastructuurfonds | 3.397.282 | 0 | — | — |
| H | BES-fonds | 103.883 | 0 | — | — |
| IV | Koninkrijksrelaties | 103.039 | 109.159 | 24.388 | 23.7% |

Four chapters are funds rather than ministries (B Gemeentefonds, C Provinciefonds, A Infrastructuurfonds, H
BES-fonds): money passing through to municipalities, provinces and the Caribbean Netherlands. They are listed
because they are chapters of the Rijksbegroting, not because they are organisations.

## 4. Personnel: why 5.3% is not the wage bill

`Personele uitgaven` is an instrument line, and ministries do not use it uniformly.

- **Defensie** books EUR 8.31 bn there — 67.2% of its programme spending. A defence force whose cost is mostly
  people is plausible.
- **Buitenlandse Zaken** (V) and **BHOS** (XVII) have **no `Personele uitgaven` rows at all** in 2024 —
  absence, not a zero sum — while their other-year personnel totals are not zero. Their staff costs are
  booked as contributions or opdrachten. The artifact now publishes this as `personnel_k: null` beside
  `personnel_rows: 0`.
- Six chapters — B, V, XVII, C, A, H — have no personnel row at all in 2024.

A national share over this instrument measures **which ministries use the label**, not how much of the Dutch
state's money goes on pay. The per-chapter column is what the account says; the national 5.3% (of programme
spending; 4.4% of the gross expenditure axis) carries that warning in the artifact. Answering the wage-bill
question properly needs the apparaatskosten tables, or the Jaarrapportage Bedrijfsvoering Rijk — a separate
ingest, named rather than approximated.

## 5. Draft against realisation, and why the artifact's year is 2024

The API serves `OWB` (draft) and `JV` (realised) and **not O1/O2**, the suppletoire wetten. "Ceiling" here
means the draft ceiling, and the distance to the account contains every Voorjaarsnota and Najaarsnota this
source cannot show. No budget-versus-actual percentage is published for that reason.

The artifact's per-chapter `delta_pct` therefore carries an explicit label (`delta_pct_note` beside each
chapter, and a `limits.delta_pct` entry in the artifact): it is a **phase-to-phase diagnostic** — the
draft beside the account of the same year — and not a variance against a budget. It inherits every
limitation in this section and is not comparable across years that changed the suppletoire structure.

**Why the artifact's year is 2024.** The generator's earlier comment claimed 2024 was the last year with
both a draft and a realised account. That was false: 2025 carries both phases in the store (18 JV and 20
OWB chapter codes). The actual selection criterion, verified against the store, is: **the latest year
whose JV leaves no chapter realised without an OWB row beside it** (no JV-only chapter). 2025 fails it
because chapter IX is realised there with no OWB rows at all. Partial coverage is a property of the store
in every year and is labelled rather than hidden: 2024 itself has no JV rows for III (Algemene Zaken) and
F (Diergezondheidsfonds), both of which carry OWB rows that year.

## 6. Two more columns that do not do what their names suggest

**`beleid_of_niet_beleid` is blank in all 51.146 rows of every year 2016-2026** — the whole-row-distinct count,
measured across the whole table, not just the expenditure axis, and printed under `column_integrity`. It does not
split policy from apparatus spending. I claimed it did, from the column's presence alone.

**`index_id` is a hierarchy node, not a row key.** Up to six rows share one index carrying different amounts —
separate price-level adjustments, not repeats.

**One row policy: whole-row-distinct observations.** `budget_line` holds **51.240 physical rows** and **51.146
whole-row-distinct rows**, and the summed `bedrag_k` is identical over both, so the 94 exact duplicates move a row
count and never an amount. `scripts/govrun.py` applies `SELECT DISTINCT *` once at read time, which means every
figure in `out/govrun.json` — the `column_integrity` counts as much as the national totals — counts
whole-row-distinct observations rather than physical rows. The duplicates stay in the store pending a provenance
decision, and no step rebuilds a table other steps read.

## 7. Coverage

Twenty-three chapter identifiers, eleven years. Structural, named, not failures:

- XVIII (Wonen en Rijksdienst) ends 2018; XIV (LNV) begins 2019 — the ministry was merged and recreated.
- XX (Asiel en Migratie) exists from 2025; H (BES-fonds) from 2020; XIX (Nationaal Groeifonds) only 2021-2022.
- I (De Koning) has no rows for 2021-2024; III (Algemene Zaken) none for 2021.
- II and XI serve no rows in any year.

A series across those boundaries reconciles a renamed ministry or shows the break. It does not silently
continue.
