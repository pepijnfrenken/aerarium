# FINDING-010 — what Europe pays its parties, and where the chain stops

The European Parliament publishes, per year, the maximum amount awarded to each European political party and each
European political foundation, and — for older years — the final amount it actually paid. Both classes together received
at most **€45.4 m** and **€23.7 m** in 2025. Neither is a payment: the 2025 column carries a ceiling and no final amount.

That distinction is the finding. This layer follows the money to a ceiling in the current year and to a payment only in
older years, and the line between the two sits at 2023 for parties and 2024 for foundations.

## What the document carries

`PROBE-015` records the source and how it is read. Two PDFs, one per class, published by the Parliament and reachable
only from a browser session that has passed the host's challenge. The party file runs 2004–2025, the foundation file
2008–2025, one row per entity per year, with two amount columns.

| class | rows | entities | years | ceiling published | payment published |
|---|---:|---:|---|---|---|
| parties | 236 | 19 | 2004–2025 | 236 of 236 | 202 of 236, through 2022 |
| foundations | 195 | 15 | 2008–2025 | 195 of 195 | 173 of 195, through 2023 |

Every amount in the artifact is also found, in the publisher's own notation, in the document's text layer: 236 of 236,
202 of 202, 195 of 195, 173 of 173. A reader who distrusts the parse can check any row against the PDF by eye.

## The series, at the edge

Ceiling and payment, by year, in euros:

| year | parties ceiling | parties paid | foundations ceiling | foundations paid |
|---|---:|---:|---:|---:|
| 2018 | 30,244,435 | 28,149,801 | 19,084,628 | 17,201,650 |
| 2019 | 47,295,218 | 45,354,051 | 19,700,000 | 18,771,920 |
| 2022 | 43,921,638 | 34,357,107 | 22,895,929 | 19,929,189 |
| 2023 | 43,623,105 | not published | 22,920,591 | 21,533,733 |
| 2024 | 48,817,680 | not published | 23,843,021 | not published |
| 2025 | 45,351,695 | not published | 23,662,163 | not published |

Cumulative ceilings across the whole file: **€583 m** to parties over 22 years, **€296 m** to foundations over 18.
Cumulative payments: **€394 m** and **€222 m**.

## Two places the series does not explain itself

**2019 is a break, not a step.** The party ceiling rises from €30.2 m to €47.3 m in one year, a 56.4% increase, and the
payment rises with it from €28.1 m to €45.4 m. The document carries the numbers and no explanation. The change sits in
the same year the funding regulation was replaced, but the file does not say so, and this project does not put a cause
next to a number it did not read in a source. The decision documents are the next rung, and until they are read this is
a break with a date on it.

**A ceiling is not a payment, and here is the size of the gap.** In 2019 the party then filed as Identity and Democracy
was awarded a ceiling of €2.43 m and paid €615 k, which is 25.4% of the ceiling. A reader who took the ceiling for
the payment would overstate that party's year by €1.81 m.

Two rows in the party file carry a ceiling and no payment at all: Alliance for Direct Democracy in Europe in 2016 and
European Alliance for Freedom in 2017. The document does not say why. Both are reported as ceilings with no realisation
published, not as zero payments, because absence in a register is not absence of a payment.

## Where the chain grades

| rung | what it is here | grade |
|---|---|---|
| 1 | the Parliament's budget, the line that carries party funding | not established in this artifact |
| 2 | the appropriating decision per party per year | not published in machine-readable form |
| 3 | the ceiling: maximum amount awarded | **reached for all 22 years** |
| 4 | the recipient: the party or foundation, named | **reached, 19 parties and 15 foundations** |
| 5 | the realisation: final amount paid | **reached through 2022 for parties, 2023 for foundations** |
| 6 | a Court of Auditors finding on the line | prose only, see `PROBE-014` |

So a euro to a European party currently grades at **rung 5 for 2022 and earlier, rung 3 for 2023 and later**. The chain
did not break through error; it broke because the Parliament publishes a ceiling before it publishes a payment, and the
lag is two to three years.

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
