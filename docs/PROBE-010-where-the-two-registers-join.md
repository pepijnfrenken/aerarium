# Probe 010 — where the two registers actually join

Vintage 2026-11-22, `data/aerarium.duckdb`, read-only. No artifact yet: this probe establishes the join keys
before any euro is graded, because a join built on the wrong key produces a confident number about nothing.

## The schema says the two tables describe the same things. They do not.

`PROBE-006` concluded the r3→r4 edge is instrument-level and not a decomposition of chapter totals. Taking that
literally, the next step was a join on `(hoofdstuk, artikel, instrument, regeling)`. That join cannot be built as
written, because the two tables use the same words for different grains.

| field | `budget_line` | `recipient_line` |
|---|---|---|
| chapter | `hoofdstuk_nummer` (e.g. `I`) | `hoofdstuk` (e.g. `A`) |
| article | `artikel_nummer` (`2`) and `artikel_naam` | `artikel` — **a name**, e.g. `Hoofdwegennet` |
| article part | `artikelonderdeel_nummer` / `_naam` | `detail` |
| instrument | `instrument_naam`, **286 distinct values** | `instrument`, **11 distinct values** |
| scheme | `regeling_naam` | `regeling` |

Distinct keys at the full four-field grain, **with the year in every tuple and expenditure only** (`vuo='U'`, and
`artikel_nummer` on the budget side): **28.391** on the budget side against **8.795** in the recipient
register. A join across them is not a join; it is a filter that keeps whatever happens to collide.

The count depends on which key is used, and the earlier version of this paragraph attached the wrong number to the
wrong change. Measured on `vuo='U'`, with the year in every tuple:

| budget key | distinct keys |
|---|---:|
| `artikel_nummer` (numeric) + year | 28.391 |
| `artikel_naam` (name) + year | 28.365 |
| `artikel_naam` (name), year omitted | 11.451 |

So 28.365 is not what dropping the year gives; it is what swapping the numeric article for the article *name* gives,
with the year still in the key. Dropping the year collapses the budget side to 11.451. The recipient counts below are
of distinct printed `ontvanger` strings — 8.795 with the year — and anonymous labels are counted among them, because
a label is what the register prints.

## What "instrument" means on each side

The budget's `instrument_naam` is mostly a **policy instrument**: `Functionele uitgaven van de Koning`,
`Grondwettelijke uitkering aan de leden vh Koninklijk Huis`. It has 286 distinct values.

The recipient register's `instrument` is an **instrument type**: **ten named types**, plus a blank that is not a type at all but still carries **974 recipients and €224 m**:

| instrument type | recipients | € m |
|---|---:|---:|
| Bekostiging | 2.133 | 423.259 |
| Bijdrage aan medeoverheden | 2.015 | 359.220 |
| Bijdrage aan ZBOs en RWTs | 1.026 | 165.513 |
| Subsidies (regelingen) | 130.701 | 108.803 |
| Bijdrage aan sociale fondsen | 23 | 87.082 |
| Bijdrage aan (inter-)nationale organisaties | 2.246 | 71.329 |
| Bijdrage aan agentschappen | 392 | 51.410 |
| Leningen | 484 | 40.093 |
| Bijdrage aan (andere) begrotingshoofdstukken | 102 | 26.949 |
| Garanties | 485 | 1.045 |
| *(blank)* | 974 | 224 |

Nine of those eleven strings also appear as `instrument_naam` in the budget, on **24.391 rows carrying
€3.38 tn of the €7.39 tn** of expenditure in the store when both phases are summed. On the realised account
alone (`fase='JV'`) the joinable share is **48.6%** of **€ 3.48 tn**, with 50.4% on policy labels and 0.97% blank or
a literal `0` (€33,8bn of € 3.48 tn, 0.9723%; the exact numerator and denominator are in `FINDING-009`'s label
table); `FINDING-009` carries those buckets. What follows in this probe uses the two-phase sum and is a
labelling measurement, not a comparator. The rest of the budget lines are
labelled with policy instruments that the recipient register never uses, so **no recipient row can be expected
to sit under them** — and their absence from the register is not a disclosure failure, it is a naming difference.

That distinction matters more than the join itself. A reachability measure that counts those rows as "money that
stopped at rung 3" is measuring vocabulary, not disclosure.

## The article field cannot carry the join

`recipient_line.artikel` has **238 distinct values**, of which **160 match an `artikel_naam`** and **70 match an
`artikelonderdeel_naam`**. So the recipient register writes the article field at two different grains depending on
the line, without saying which. Joining on `artikel` alone therefore drops or double-counts depending on the year
and the chapter, and any per-article figure built on it inherits that.

This is why the join is built one level up.

## The join that can be built

Chapter × instrument type, over budget (all expenditure) and recipient money:

- **42** year-groups exceed the two-phase sum by more than 2%;
- on the **realised** account, 567 groups join and split **328** at or below the line, **143** above it but inside
  the 2% tolerance, and **96** above it.

The first count is a diagnostic; the second is the comparator, because the recipient register records payments
actually made. The middle bucket is not "within budget" and is not counted as a match.

The 96 groups at this grain break down by what is directly observable from the store:

| sub‑population | count | what is known | what would settle each remaining case |
|---|---|---|---|
| Financed outside the appropriation | 18 | Register amount exceeds budget by more than 2%; the chapter-year has a transfer line documented in FINDING-008/009 and the register instrument is an outside-appropriation type (social fund, fund flow). | No further tracing needed — mechanism is structural, not a join failure. |
| Share a chapter-year with a positive transfer line | 35 | Register exceeds budget and the same year has a matching transfer instrument elsewhere in the same chapter. | Trace which part of the excess corresponds to the transfer amount. That is a separate exercise at the article-instrument-row grain, not done here. |
| Unexplained | 43 | Register exceeds budget with no identified financing mechanism. Sub‑groups: 23 have a zero chapter-year transfer comparator (no transfer row exists in the chapter-year at all), 20 have no comparator row in the store. | For the 23 zero-comparator groups: check whether the register side spans more instrument types than the budget side books, or whether the chapter collects a premium‑funded scheme under a label the budget treats as a transfer. For the 20 missing‑comparator groups: confirm the transfer line was published under a different <chapter, year> tuple or is absent from this store. Each case requires a separate lookup; until that work is done, no single cause label applies to the unexplained set. |

The 18 financed-outside and 35 transfer‑structure groups are accounted for. The 43 unexplained groups remain open — assigning them to "booking difference" or "key collision" without per‑group evidence would overstate what the join can show. That work is next, and until it is done no euro is graded.

## What this changes

The chain's join point is **chapter × instrument type**, with `regeling` as a refinement where both sides print
the same scheme name. It is not an article-level join, and the article-level version published earlier in this
project's own planning was not buildable. The r2 rung is untouched by this and remains the weakest link.
