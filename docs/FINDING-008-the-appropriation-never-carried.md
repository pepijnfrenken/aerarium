# Finding 008: recipient-register excess over realised appropriations

Vintage 2026-11-28. Store `data/aerarium.duckdb`, read-only. The comparison uses realised expenditure
(`fase='JV'`, `vuo='U'`) and matches year, chapter and instrument type. Grading would require a payment trace.

**Correction, 2026-11-28 — this supersedes every figure in the first version.** That version published
**EUR 177 bn across 13 groups**. It added the draft budget (`fase='OWB'`) to the realised account (`fase='JV'`)
and called the sum an appropriation: chapter XVI 2024 `Bekostiging` read as EUR 436 m because EUR 236 m of draft
had been added to EUR 200 m of realised. The recipient register records payments actually made, so the comparator
is the realised account. On that basis the figure is **EUR 178 bn across 18 groups**, and every number below is
the corrected one. `out/overshoots.json` keeps the all-phase sum only under `diagnostic_all_phases`, labelled as not
a comparator.

## The matched keys

The realised appropriation and the recipient register share **567** year-chapter-instrument keys. On **328**, the
register is at or below the realised amount. On **143**, it is above that amount and within the 2% tolerance.
On **96**, the register amount exceeds `1.02 × realised amount`. Of these, **86** have a positive baseline and
an excess above 2%, and **10** have an observed zero baseline and an undefined percentage excess.

Keep the signed difference as register minus realised amount wherever both amounts are observed. On a zero baseline
that difference equals the register amount. For example, XV 2020 `Bijdrage aan medeoverheden` has a realised
baseline of **EUR 0**, a register amount of **EUR 7.59 m** and a signed difference of **+EUR 7.59 m**. A missing
comparator row leaves the group outside the comparison and the difference undefined.

| instrument type | groups over | overshoot |
|---|---:|---:|
| Bekostiging | 14 | **€ 103.846,7 m** |
| Bijdrage aan sociale fondsen | 4 | **€ 74.615,5 m** |
| the remaining 78 chapter-instrument-years | 78 | € 13.645,3 m |

The **18** `Bekostiging` and `Bijdrage aan sociale fondsen` groups contain **EUR 181 bn** in the register
and **EUR 2.98 bn** on the corresponding JV lines, a measured excess of **EUR 178 bn**. Of their register
rows, **85** are anonymous (**EUR 110 bn**) and **98** name a recipient (**EUR 71.0 bn**).

## Bekostiging in chapter XVI

Chapter XVI in 2024:

- Realised appropriation (`JV`), `Bekostiging`: **EUR 200 m**.
- Draft appropriation (`OWB`), same line: EUR 236 m, excluded from the comparison.
- Recipient register, `Bekostiging`: **EUR 24.4 bn** across **34 rows** and **30 distinct printed recipient labels**.

Three rows are anonymous and account for **EUR 77.6 m**. The other **31** rows name a recipient and account for
**EUR 24.3 bn**.

The chapter's real appropriation instruments in 2024 are policy lines, on the realised account: `Geneeskundige
geestelijke gezondheidszorg` EUR 5.56 bn, `Subsidies (regelingen)` EUR 2.61 bn, `Geriatrische revalidatiezorg en
eerstelijnsverblijf` EUR 1.34 bn. An earlier version of this paragraph published EUR 10.5 bn, EUR 5.50 bn and
EUR 2.65 bn, which were the draft and realised phases added together on a page that exists to insist they are never
added. The realised figures are the ones that can be compared with a payment register.

In 2023 the same instrument has EUR 245 m realised and EUR 32.2 bn in the register. In 2022 the realised
line is EUR 236 m (EUR 414 m in the superseded two-phase sum), and the register has no `Bekostiging` row.
Without a register row the 2022 amounts cannot be compared.

## Bijdrage aan sociale fondsen in chapter XV

Chapter XV appropriates **EUR 10.0 m** on this line in *each* phase, in each of 2018–2021, against a register
showing:

| year | realised appropriation | register |
|---|---:|---:|
| 2018 | € 10.000 k | € 13.862.630 k |
| 2019 | € 10.000 k | € 17.436.873 k |
| 2020 | € 10.000 k | € 20.172.859 k |
| 2021 | € 10.000 k | € 23.183.151 k |

From 2022 to 2024 the appropriation line stays at EUR 10.0 m and the register publishes **no row** for the
instrument, so those years cannot be compared at all. The register's coverage moves; the appropriation does not.

## Financing hypothesis

All **six** register rows in the 2021 social-fund group are anonymous and together carry **EUR 23.2 bn**.
The matched keys provide an aggregate excess. A grade from appropriation to recipient would require tracing the
payments.

One hypothesis is that chapter XVI `Bekostiging` includes flows through the Zorginstituut from the
Zorgverzekeringsfonds and Wlz. The chapter-level comparison in `PROBE-006` motivates this hypothesis. Another is
that chapter XV `Bijdrage aan sociale fondsen` includes flows financed through social insurance contributions.
The funding sources of these register payments remain unverified.

## Unexplained excesses in the other 78 groups (EUR 13.6 bn)

For **35** groups, the same chapter-year has a positive JV `Bijdrage aan (andere) begrotingshoofdstukken`
comparator. Four of those excesses occur on the transfer instrument itself. The transfer amounts provide chapter-year
context and leave the causes of the excesses unresolved. Of the other **43** groups, **23** have transfer rows
whose JV amounts sum to zero and **20** have no JV transfer row.

Two of the largest groups with no JV transfer row (shown to four figures because three would make the two
excesses identical):

- **VI 2022, `Bijdrage aan medeoverheden`** — EUR 1.634 bn over.
- **A 2018, `Bijdrage aan agentschappen`** — EUR 1.626 bn over.

The cause of the residual excesses remains open. So does the **XVII BHOS ODA** question from `PROBE-006`, which
needs a scheme-level crosswalk. The signed differences compare aggregates and leave individual payments unassessed.
