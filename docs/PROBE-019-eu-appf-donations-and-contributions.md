# PROBE-019 — APPF contributions and donations workbooks (2022–2026)

*Source:* [APPF Donations and Contributions](https://www.appf.europa.eu/en/donations-and-contributions) (Authority for European Political Parties and European Political Foundations)  
*Producer:* `scripts/eu/ingest_appf_donations.py` → `out/eu-party-donations.json`  
*Scope:* European political parties and European political foundations under Regulation (EU, Euratom) No 1141/2014

## What the Authority publishes

Whereas [PROBE-011](PROBE-011-eu-party-funding-what-the-appf-publishes.md) established that the APPF statutory register lists names without EU grant amounts, the Authority publishes a dedicated Donations and Contributions archive carrying Excel workbooks alongside PDFs:

- **2022–2024 annual accounts workbooks (parties and foundations):** A consolidated `EUPPs All Totals` / `EUPFs All Totals` sheet splitting income into legal-person contributions, natural-person contributions, legal-person donations, and natural-person donations, followed by per-entity sheets listing member contributors and named legal-person donors.
- **2025–2026 immediate disclosure workbooks:** Periodic tables listing donations exceeding EUR 12.0 k prior to the close of the annual accounts.

## What was extracted

- **62 entity-years** in the 2022–2024 annual summaries:
  - European political parties: **EUR 12.8 m** in member contributions (`contributions_legal_eur` + `contributions_natural_eur`) and **EUR 1.31 m** in donations.
  - European political foundations: **EUR 4.24 m** in member contributions and **EUR 1.41 m** in donations.
- **365 named legal-person donation disclosures** (2022–2026 combined), totalling **EUR 3.06 m** across **272** distinct normalised corporate/organisational donors.
- Natural-person small donor names remain redacted or omitted from named tables; legal caps under Regulation 1141/2014 remain EUR 18.0 k per donor per year and EUR 12.0 k for immediate disclosure.
