# PROBE-022 — the series adjudicated by one stated rule

`PROBE-021` left the 2004–2025 series with 291 conflicts: places where two editions print different amounts for the same
entity and the same year. Keeping them as conflicts is honest, but a reader cannot chart a conflict. This probe records
the one rule used to choose a value, and everything the rule preserves instead of discarding.

Artifact: `out/eu-party-amounts-series-adjudicated.json`, produced by `scripts/eu/adjudicate_series.py` from
`out/eu-party-amounts-series.json`. The original series is not altered; its conflicts stay readable beside the adjudicated
rows.

## The rule, stated once

Take the value from the latest edition that prints that entity and year. Editions tied on year use their recorded order
in the input. Every earlier differing value is kept in a `revisions` list with the edition it came from. If the latest
edition itself prints several distinct values for one key, the key is left unresolved: the rule chooses between editions,
never inside one.

## What the conflicts were, before any were resolved

| kind | count | meaning |
|---|---:|---|
| later restatement | 213 | a later edition prints the same ceiling and adds or changes the payment |
| notation only | 0 | the same number in two notations |
| remaining numeric disagreement | 78 | editions that print different ceilings for one year |

A restatement is the normal shape of this document: an edition published before a year closed prints its ceiling, and the
next edition adds the payment. A disagreement is a ceiling that moved between editions and is not explained by the file.

## Result

| measure | value |
|---|---:|
| entity-year rows | 1,269 |
| revisions kept | 442 |
| unresolved before | 32 |
| unresolved after | 37 |
| duplicate named keys outside unresolved | 0 |

The 37 unresolved are the 32 rows the reader could not name, plus 5 keys whose latest edition prints more than one
distinct value. None of the 32 unnamed rows could be matched to a named entity: each carries no name at all, so there is
nothing to match on, and inventing one would be imputation.

Five conflicts were read back against the printed text of both editions, and the adjudicated value is the later
edition's in each case. Two runs of the script produce byte-identical output.

## A defect found while checking the artifact

The first build of the adjudicated file carried years and amounts as strings, inherited from the conflict path of the
series builder, although the series rows themselves hold integers. A consumer adding those values would have joined them.
The adjudicator now writes integers and refuses a value it cannot read. The string-typed cells in the series builder's
conflict entries are an open defect in `scripts/eu/build_series.py`, recorded here rather than patched twice.

## What the rule cannot settle

It cannot say whether a later value is a correction or a substantive change, because the editions do not say. It cannot
name an unnamed row. And it takes the latest edition on trust: if a later edition withdrew a figure rather than restating
it, this rule would read the withdrawal as the value. The revisions list exists so that reading can be checked.
