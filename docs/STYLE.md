# Style: how a number is written here

This file is the standard. It is short on purpose, and every rule in it exists because a reader was asked to do
arithmetic to understand a sentence.

## The rule for money

Money is written at the scale that fits it: **k** (thousand), **m** (million), **bn** (billion), **tn** (trillion).
The mantissa carries **three significant figures**. The exact amount lives in two places and only two: the table cell
that holds the observation, and the artifact or tooltip behind it.

    € 25.0 m        not  € 25,038,264.64
    € 178 bn        not  € 178,462.2 m   (a billion-scale figure with a million-scale suffix)
    € 401 bn        not  401,303,575     (a bare nine-digit integer under a "thousand" header)
    € 3.48 tn       not  3,480,871,547

Three significant figures is a choice, not a law. Two figures compared directly against each other may carry a
fourth digit when three would make them identical: two excesses of EUR 1,63 bn tell a reader nothing about which
is larger, and the comparison is the claim. The extra digit is the smallest that keeps them apart, and the
reason appears in the sentence.
 It is chosen because 401 and 48.6 in the same column invite the eye
to compare digits of unequal meaning, and because 401.3 in front of a reader who wants one number is noise.

## Percentages

Three significant figures, one decimal in the usual case: `48.6%`, `5.28%`. **A share below 1% carries two decimals**:
`0.97%`, never `1%`. Rounding 0,97 to 1 puts a one-significant-figure claim beside a three-significant-figure claim and
turns a rounding sliver into a category.

## Exact figures belong in tables

A table cell may hold an exact disclosed amount, because that is the observation: a gift of €1,300,000.00 is the
number the party published, and shortening it in the table it is the point of would be a loss. Prose, chips, ledes and
headline figures use the scaled form. When a document needs the exact figure in prose, it writes it once and says what
it is: "€32,246,736k, the register's realised figure for that instrument".

## No cell asks the reader to divide

No rendered page may print a bare integer with seven or more digits in a money column. If a figure needs a unit in a
column header to be understood, the unit is doing work the number should do itself.

## Every table has a lede

Each section opens with one sentence that states the finding and its numbers, before the table that proves it. A
reader who stops after the first sentence should still know something true.

## Absence is not zero

A missing year, an unpublished recipient and an unmeasured quantity are `null`, and the page says which of the three
it is. `0` is a measurement: it means the register published a row and the row was zero. Where a component is zero by
absence rather than by measurement, the cell says so.

## Identifiers are not amounts

KvK numbers, Kamerstuk numbers, dossier numbers and index numbers are written as they are, with no separators inserted
and no scaling applied. A formatting rule that treats `40346246` as an amount is wrong about what it is reading.

## Where the standard is enforced

`scripts/check_style.py` scans markdown prose and reports violations. `docs/style-baseline.json` records the legacy
count per document; the gate fails when a document exceeds its baseline, so legacy debt cannot grow and every edit
pays some of it down. The rendered pages are held to the same rule by `scripts/check_page_renders.py`, which fails on a
bare seven-digit figure in a money table and on a share that has been rounded below one percent.

Refactoring an existing document is a bound edit: change the figures, re-run the verifier, and if a bound value moves,
change it in the same commit.
