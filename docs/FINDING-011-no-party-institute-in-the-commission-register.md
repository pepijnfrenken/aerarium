# FINDING-011 — the Commission's register names 948 Dutch beneficiaries and none of them is a party institute

The Financial Transparency System holds **3,429 records with a Netherlands beneficiary in 2024**, across **948 distinct
names** and **161 budget lines**, worth **€2.22 bn** once each legal commitment is counted once. Not one of the 27 Dutch
party institutes in `out/thinktanks.json` appears among them.

That negative is only worth reporting because the same rule finds the organisations that should be there. It is a
statement about one register's reach, not about whether these institutes receive European money.

## The join, and why it is a claim

There is no shared key. The register carries a beneficiary name, a city, a postal code and a VAT number, and where a
registration number belongs it prints `N/A - Not applicable` for most records. The party institutes carry names and, where
the national subsidy register names them, a KvK number the register never uses.

The rule used here: every distinctive token of the register name appears, in the published order, as a whole token of the
beneficiary name, with legal-form words (`stichting`, `foundation`, `instituut`, `centrum`, `fonds`) removed from both
sides. `Teldersstichting` becomes `teldersstichting`; `Wiardi Beckman Stichting` becomes `wiardi beckman`.

A name rule of this kind produces false positives. To measure them, the same run matches three Dutch research
organisations that must be found if the rule works:

| control | records found | what it proves |
|---|---:|---|
| TNO (Nederlandse Organisatie voor Toegepast Natuurwetenschappelijk Onderzoek) | 80 | long institutional names are reachable |
| SEO Economisch Onderzoek | 3 | a name with a legal form and a suffix is reachable |
| Mondiaal FNV | 1 | a short name with an acronym is reachable |

Three of three controls found, so the matcher reads this register. The party institutes are therefore absent from it by
name, not by accident of matching.

## The corpus, stated carefully

| measure | value |
|---|---:|
| records with a Netherlands beneficiary | 3,429 |
| distinct beneficiary names | 948 |
| commitment–beneficiary pairs | 2,791 |
| sum of the beneficiary column as printed | 2,372,570,665.54 |
| same, one row per legal commitment and beneficiary | 2,221,277,353.71 |
| records whose amount could not be read | 0 |

The two totals differ by 6.4% because the register repeats a commitment across its beneficiaries and sometimes repeats a
beneficiary across rows of one commitment. **Neither figure is "what the Netherlands received"**: these are contracted
amounts on 2024 commitments, not payments made in 2024, and the register is Commission-managed expenditure only.

## What the absence means, and what it does not

It does not mean these institutes receive no European money. It means the Commission's own beneficiary register is not
the pipe that would show it, and the reason is structural rather than clerical:

- **European party and foundation money is paid by the Parliament, not the Commission.** `PROBE-016` found no European
  party or foundation among 106,358 records of the export either. That flow is a separate pipe with its own documents
  (`FINDING-010`).
- **Programmes with national intermediaries do not land here.** Where a programme is executed through a national agency
  or a managing authority, the Commission's register records the intermediary, not the Dutch institute behind it.
- **Indirect funding through European foundations is invisible to this join.** A party institute that works with a
  European political foundation is paid by that foundation; the register names the foundation, and the trail from there to
  the Dutch entity is a different document.

So for these 27 entities the EU chain grades as follows: rung 3 and 4 are **reachable for the European layer in general**
and **not reached for these entities from this source**. The chain does not break through a missing number; it breaks
because the register stops at the intermediary.

## What would close it

1. **Erasmus+, CERV and Europe for Citizens award lists** at the level of the national agency, which name the final
   beneficiary where the Commission register names the agency.
2. **The European political foundations' own annual reports**, which list the member organisations they work with. That is
   rung 4 by disclosure, not by key.
3. **The national subsidy register**, which already names several of these institutes for domestic money; a KvK number
   there plus a VAT number here would give the first real key, at which point the join stops being a name claim.

Until one of those lands, the honest statement is: 27 Dutch party institutes, 3,429 Dutch records in the Commission's
register, zero overlap by name, with a matcher that finds TNO 80 times.

Artifacts: `out/eu-nl-overlap.json` (corpus, targets, controls, and every matched row), produced by
`scripts/eu/join_nl_recipients.py`. Source shape: `PROBE-016`.
