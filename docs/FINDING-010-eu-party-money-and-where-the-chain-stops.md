# FINDING-010 — what Europe pays its parties, and where the chain stops

**Corrections, first, and there are two.** This finding first said the last published party payment was 2022, then said
2023 was published for five of ten rows. Both were wrong, and both errors came from the same place: reading the
document's text with the right-hand columns cut off, instead of reading its geometry. At the document's own coordinates
every one of the ten 2023 party rows prints a final amount, and five of those finals print as `0`. The 2016 and 2017 rows
this finding called "no payment published" print `0` as well. What survives is narrower and better evidenced: **2024 and
2025 print no final amount for either class**, and a printed `0` is a mark whose meaning the document does not explain.

The European Parliament publishes, per year, the maximum amount awarded to each European political party and each
European political foundation, and — for older years — the final amount it actually paid. Both classes together received
at most **€45.4 m** and **€23.7 m** in 2025. Neither is a payment: the 2025 column carries a ceiling and no final amount.

That distinction is the finding. This layer follows the money to a ceiling in the current year and to a payment only in
older years, and the line between the two sits at 2024 for both classes.

## What the document carries

`PROBE-015` records the source and how it is read. Two PDFs, one per class, published by the Parliament and reachable
only from a browser session that has passed the host's challenge. The party file runs 2004–2025, the foundation file
2008–2025, one row per entity per year, with two amount columns.

| class | rows | entities | years | ceiling published | payment published |
|---|---:|---:|---|---|---|
| parties | 244 | 22 | 2004–2025 | 244 of 244 | 221 of 244, ten printed as 0** and four as plain 0 |
| foundations | 202 | 19 | 2008–2025 | 202 of 202 | 181 of 202, four printed as plain 0 |

Every amount in the artifact is also found, in the publisher's own notation, in the document's text layer: 236 of 236,
244 of 244, 202 of 202, 221 of 221, 181 of 181. A reader who distrusts the parse can check any row against the PDF by eye.

## The series, at the edge

Ceiling and payment, by year, in euros:

| year | parties ceiling | parties paid | foundations ceiling | foundations paid |
|---|---:|---:|---:|---:|
| 2018 | 30,244,435 | 28,149,801 | 19,084,628 | 17,201,650 |
| 2019 | 47,295,218 | 45,354,051 | 19,700,000 | 18,771,920 |
| 2022 | 43,921,638 | 34,357,107 | 22,895,929 | 19,929,189 |
| 2023 | 43,623,105 | 8,167,462 over five rows, five interim as 0** | 22,920,591 | 21,533,733 |
| 2024 | 48,817,680 | not published | 23,843,021 | not published |
| 2025 | 45,351,695 | not published | 23,662,163 | not published |

All ten 2023 party rows print a final amount. Five carry a sum, and five print `0**`: the European People's Party, the
Party of European Socialists, the European Conservatives and Reformists, Patriots.eu and the European Free Alliance.
The footnote makes those five interim figures — a first part paid, the total to be determined after the 2024 closing — so
the €8.17 m above is the five settled rows, and the printed zeroes are neither a payment nor an absence but a
"not yet closed" that the document says out loud.

Cumulative ceilings across the whole file: **€587 m** to parties over 22 years, **€298 m** to foundations over 19.
Cumulative payments: **€402 m** and **€222 m**.

## Two places the series does not explain itself

**2019 is a break, not a step.** The party ceiling rises from €30.2 m to €47.3 m in one year, a 56.4% increase, and the
payment rises with it from €28.1 m to €45.4 m. The document carries the numbers and no explanation. The change sits in
the same year the funding regulation was replaced, but the file does not say so, and this project does not put a cause
next to a number it did not read in a source. The decision documents are the next rung, and until they are read this is
a break with a date on it.

**A ceiling is not a payment, and here is the size of the gap.** In 2019 the party then filed as Identity and Democracy
was awarded a ceiling of €2.43 m and paid €615 k, which is 25.4% of the ceiling. A reader who took the ceiling for
the payment would overstate that party's year by €1.81 m.

Two rows this finding previously described as carrying a ceiling and no payment at all — Alliance for Direct Democracy in
Europe in 2016 and European Alliance for Freedom in 2017 — print `0` in the final column. They are corrected here to
published zeroes, and the earlier sentence is withdrawn.

The footnotes on the last page answer most of what those marks mean, and the document says it where the mark sits, not
where a reader looks. Ten party rows print `0**`, all ten of the 2023 interim rows among them: `**` reads "final funding
amount: first part. The final total amount will be determined after 2024 closing procedure", so a starred zero is an
interim figure that the document itself declares unfinished. The 2016 and 2017 zeros sit on entities whose names carry
`******`, which reads "does not receive funds from the EU budget anymore": the zero is the last entry of a funding line
that has ended. Both readings are the document's, not this project's inference.

What stays open: four foundation rows print a bare `0` with no footnote of their own, and the artifact carries those as
printed zeroes with the mark recorded, read as neither a payment nor an absence.

## Where the chain grades

| rung | what it is here | grade |
|---|---|---|
| 1 | the Parliament's budget, the line that carries party funding | not established in this artifact |
| 2 | the appropriating decision per party per year | not published in machine-readable form |
| 3 | the ceiling: maximum amount awarded | **reached for all 22 years** |
| 4 | the recipient: the party or foundation, named | **reached, 19 parties and 15 foundations** |
| 5 | the realisation: final amount paid | **through 2023 for both classes: 221 of 244 party rows and 181 of 202 foundation rows, ten party zeroes interim, four foundation zeroes unexplained** |
| 6 | a Court of Auditors finding on the line | prose only, see `PROBE-014` |

So a euro to a European party grades at **rung 5 through 2023 and rung 3 for 2024 and 2025**, with the ten interim zeroes
graded as what the footnote calls them: first parts, not settled years.
The chain did not break through error; it broke because the Parliament publishes a ceiling before it publishes a payment,
and the lag is one to two years.

## What this does not say

It does not say what any party received in total, because these are two registers of one flow and a party can hold a
ceiling in one year and an unpaid balance in the next. It does not compare European funding to Dutch party income: that
join needs both sides clean, and the party side of this project carries donor money, not state money. And it does not
name a cause for 2019.

Source, vintage, licence, retrieval date: `PROBE-015`. The Parliament publishes these PDFs as public documents; the file
carries no licence statement of its own, and this project treats it as public information cited to the publisher, not as
a CC-0 dataset.

Artifacts: `out/eu-party-amounts-parties.json`, `out/eu-party-amounts-foundations.json`, both produced by
`scripts/eu/parse_ep_amounts.py` from the two PDFs.
