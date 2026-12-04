# Scope, widened: the European layer

The project began at the Rijk and said so: national government only, top down from the appropriation, with
municipalities, provinces, waterschappen and EU funds explicitly parked until the national chain held. This document
declares that one of those parked layers is now open.

## What the national chain established before we widened

The chain runs appropriation → article ceiling → amendment → instrument → recipient → realisation → audit finding, and
each euro is graded by how far down it survives. At the time of writing the join between the budget register and the
recipient register covers 48.6% of realised 2024 expenditure, 50.4% carries a policy label the recipient register never
prints, and 0.97% is blank or a literal zero. The national layer therefore holds at rung 4 for about half the money and
says so for the rest. That is the footing this layer is built on.

## Why the EU layer belongs in the same ledger

Three reasons, and only the first is about size.

1. **The Rijk's own money passes through it.** Co-financing and MFF contributions mean a euro can leave The Hague for a
   programme and be spent by a beneficiary the national recipient register never names. A chain that stops at the
   ministry omits the last leg of money it already counts.
2. **Party money has an EU twin.** European political parties and European political foundations are financed directly
   from the European Parliament's budget, under their own regulation, and the amounts are published per party per year.
   That is the same object this project already studies at national level, one level up.
3. **Think tanks are funded on both levels.** A foundation receiving a Dutch chapter V subsidy and an EU grant is one
   entity with two money edges. Nothing in either register links them; establishing the link is the join problem again,
   with a new pair of registers.

## The chain, mapped

The EU layer uses the same six rungs and the same grading vocabulary in `docs/GRADING.md`. Only the names change.

| Rung | National | European |
|---|---|---|
| 1 | begroting chapter, beleidsartikel | MFF heading, programme, budget line |
| 2 | Voorjaarsnota, Najaarsnota, suppletoire wet | amending and transfer budgets (AB/transfer) |
| 3 | instrument, regeling, opdracht | call for proposals, grant agreement, direct award |
| 4 | recipient in the recipient register | beneficiary in the Financial Transparency System |
| 5 | Financieel Jaarverslag, Rijksrekening | annual accounts, budget execution reports |
| 6 | Rekenkamer finding | European Court of Auditors finding |

Party financing is a separate, shallower chain with its own top: the European Parliament's financing decision, the
Authority for European Political Parties and European Political Foundations, and the party's or foundation's own
accounts. It is graded on the same scale and joined to the party ledger by name only.

## Sources in scope

- **Authority for European Political Parties and European Political Foundations (APPF).** Decisions and published
  amounts per European party and per European political foundation, per year.
- **European Parliament.** The financing decisions and the published annual amounts that precede the APPF register.
- **European Commission budget.** MFF headings, programmes, budget lines, and the amending and transfer budgets that
  move money between them.
- **Financial Transparency System (FTS).** Beneficiaries of EU funds, with programme, amount, year and country.
- **European Court of Auditors.** Annual reports, statements of assurance per policy area, and special reports naming
  budget lines.

Each source is used only after one real call has established what it returns, recorded in its own `PROBE` document with
status code, content type, licence and retrieval date. A source described from memory is not a source.

## Out of scope, still

- Member-state spending that no EU instrument touches.
- The EU Transparency Register. It is a declaration of lobbying activity, not a payment, and a registration is not a
  euro. It may be cited as context; it may never enter an amount.
- Procurement by EU agencies and institutions outside the grant and subsidy instruments the FTS publishes.
- Municipal, provincial and waterschap money, which remain parked.

## The join rules for this layer

No shared identifier exists between the APPF's party names, the FTS beneficiary strings and the Dutch registers. Every
link is therefore a claim, and every claim names the matched field and the false-positive rate the rule produces before
it is trusted. Name matching is done on normalised strings only, never on inferred identity, and a matched pair is
published with the rule that matched it.

Absence in the FTS is not absence of payment: the system publishes beneficiaries above a threshold and in a stated
scope. A party or foundation with no FTS row is "not published", never "not paid".
