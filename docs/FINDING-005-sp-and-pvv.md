# FINDING 005 — the two ends: SP's millions are its own MPs, PVV's are nothing

Two parties, opposite ends of the same register. Both are correct filings. Neither means what a reader would assume.

## SP: EUR 6.23 m in "gifts", of which the 2024 comparison is 95.28% salary surrender

SP's gift total for 2022-2024 is the largest of any party apart from GroenLinks/PvdA. It is not outside money.

The 2024 report states the arrangement on one line:

    Totaal ontvangen bijdragen volksvertegenwoordigers 2024                          1.999.889
    Totale netto-afdracht volksvertegenwoordigers 2024 cf jaarrekening 2024 SP       1.999.889

The register's gift total for SP in 2024 is EUR 2.10 m, and the report's EUR 2.00 m netto-afdracht line is **95.28%
of that 2024 comparison**. It is a ratio between two independently documented totals with no shared key: nothing in
either document matches a gift row to that report line, so it does not show that 95.28% of the
individual gifts have been traced to elected representatives, and it says nothing about the 2022 and 2023 gifts
inside the EUR 6.23 m three-year total. Inside the report the same line is 72.4% of its own EUR 2.76 m total received
contributions for 2024, which is why the percentage moves with the denominator. The mechanism is the party's rule
that a representative surrenders the parliamentary allowance and takes back a fixed salary; the difference flows to
the party and is filed as a contribution, because under the Wfpp that is what it is.

- 270 distinct SP "donors" across the three years on the **raw published name string**, median EUR 20.58 k. On
  the page's lowercased-and-whitespace-normalised convention the same set is 269 keys and EUR 20.63 k, because
  one spelling pair differs only in case. Both are stated because the count depends on which rule you name.
- Top 12 are all named representatives: S. Beckerman EUR 156 k, M. van Nispen EUR 148 k, P. Kwint
  EUR 92.8 k, J. Dijk EUR 89.2 k, M. Alkaya EUR 87.8 k, and so on. Together they are 17.9% of the total. The
  register records no tenure, and these gifts span 2022-2024, so a 2024 seat cannot be asserted for a 2022 gift:
  the entries identify the donors, they do not establish that each was sitting in the year the money moved.
- Entity share of SP's money: **0.03%** (EUR 1.81 k of EUR 6.23 m). SP takes essentially nothing from
  companies or foundations.

So a chart of "private gifts per party" puts SP second, and that reading is wrong. SP is the party that funds
itself out of its own salaries. The page's income ratio is labelled "gift share, gross" for exactly this reason: it
is gifts ÷ (gifts + state subsidy), the two income components both sources publish, so a share of that observed
subtotal rather than of total income.

SP also reports its parliamentary group budgets separately: **Fractiebudget Tweede Kamer 2024 EUR 2.51 m** and
**Eerste Kamer 2024 EUR 135 k**. That is Kamer money for the group, distinct from the Wfpp subsidy the party
receives from BZK (EUR 1.77 m in 2024). Three flows, three names, and none of them is a gift from the public.

## PVV: no subsidy, two members, EUR 75 of contributie in 2023 and EUR 150 in 2021, 2022 and 2024

PVV's 2021, 2022, 2023 and 2024 reports state the same three income lines, but the contributie is not the same in
all four. By year, from the filed reports:

| report | file and lines | subsidies | bijdragen | overige inkomsten |
|---|---|---|---:|---:|
| 2021 | `corpus/text/2021_PVV_1_e9ca3631.txt` :22-24 | EUR 0 | EUR 150 | EUR 0 |
| 2022 | `corpus/text/2022_PVV_1_3cb39429.txt` :544-546 | EUR 0 | EUR 150 | EUR 0 |
| 2023 | `corpus/text/2023_PVV_1_a72e9aa9.txt` :124-126 | EUR 0 | EUR 75 | EUR 0 |
| 2024 | `corpus/text/2024_PVV_1_c36603f3.txt` :65-67 | EUR 0 | EUR 150 | EUR 0 |

Each `bijdragen` cell is the line the report prints as `€ N contributie`. The 2023 report prints EUR 75 where the
other three print EUR 150, so a blanket "EUR 150 a year" is false for 2023.

The 2024 report adds "Jaarlijks betalen de twee leden van de vereniging € 75 aan contributie", and a result of
**−EUR 9.20 k** (2023: −EUR 4.08 k). Its activities in 2024 "bestonden hoofdzakelijk uit het in stand houden van de
ledenadministratie".

**On the EUR 12.8 k: the report contradicts itself and this file does not resolve it.** A summary line calls that
amount `Schulden`, but the balance sheet presents the same order of magnitude as negative equity, alongside
separate liability rows — EUR 8.62 k long-term and EUR 4.50 k in payable accountant costs. Until the two presentations
are reconciled, the honest statement is that PVV's 2024 filing shows a small negative position and small
liabilities, not a debt total of EUR 12.8 k. Neither figure establishes how the party's wider political operation
is financed.

- PVV appears in **none** of the 19 parties in the subsidy table for 2022-2024. Its own reports state EUR 0 in
  subsidies received, which is the only ground in this project for reading that missing row as a zero rather than an
  absence; it is a statement by the filer, not a measurement by the register.
- The page's gift share is private gifts ÷ (private gifts + state subsidy), computed from the two published income
  components. For PVV there is no subsidy row, so it prints 100.0% against the gift figure alone: a share of an
  observed subtotal with a component missing, not a statement that gifts are PVV's whole income or that its income
  is fully observed.
- Gifts: EUR 35.0 k (2022), EUR 15.0 k (2023), EUR 0 (2024), all to Stichting Vrienden van de PVV, which is its only
  neveninstelling. No scientific bureau, no youth wing, nothing else named.
- 2025, to 8 October: **EUR 1.00 k** from M. Vinogradovs to Stichting Vrienden van de PVV, flagged in the source as an
  anonymous gift above EUR 250. Nothing in the final three weeks. Debt: **not stated as nil here**, because the
  two documents do not agree (see the contradiction above): the summary line calls the amount a debt while the
  balance sheet presents the same magnitude as negative equity.
- Seats: 17 (2021), 37 (2023), 26 (2025). Gifts per seat in 2025: **EUR 38.5**.

## What this means for the chain

The Wfpp chain ends at the party. For SP it ends inside the party's own payroll. For PVV it ends almost
immediately, because there is nothing there to follow: a party that won 37 seats at the 2023 election reports
EUR 150 of contributie income for 2021, 2022 and 2024 and EUR 75 for 2023, and is not
financed by what it reports. Where that money comes from is an **open question, not a finding**. Two readings are
consistent with the documents and neither is established here: a reporting category this project does not cover,
or funding outside the Wfpp categories. No document found in this project identifies the route, and inferring one
from a low reported total would be exactly the kind of claim the registers do not support.

That somewhere else is the parliamentary group, whose budget runs through the Tweede Kamer's own appropriation
(chapter II), not chapter VII. Following it would widen the scope beyond the Rijk party line, so it is recorded
here as the next widening candidate rather than assumed.

## Receipts

- `out/gifts_donors_public.csv`, partij = SP: 579 donor-total rows, 1.361 contribution rows.
- `corpus/text/2024_SP_1_626e6537.txt` lines 4346-4350 (volksvertegenwoordigers), 691-692 (fractiebudget).
- `corpus/text/2024_PVV_1_c36603f3.txt` lines 65-67 (income), 662 (two members), 450 (result).
- `out/gifts-2025-election.csv`, partij = 01. PVV, one row.
