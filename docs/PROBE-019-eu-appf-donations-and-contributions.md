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
- **365 named legal-person donation disclosures** (2022–2026 combined), totalling **EUR 3.06 m** across **268** distinct normalised corporate/organisational donors.
- Natural-person small donor names remain redacted or omitted from named tables; legal caps under Regulation 1141/2014 remain EUR 18.0 k per donor per year and EUR 12.0 k for immediate disclosure.
- **Cross-register donor links:** In `out/eu-data.json`, `scripts/eu/build_eu_payload.py` matches normalised donor names against the Transparency Register name index (`tr_name_index`), attaching `tr_url` and `website_url` to **2** of the top 40 corporate donors and **20** of the **365** named donation disclosures, alongside official `appf_url` links (`registered-parties` / `registered-foundations`) on all **19** party and **15** foundation historical entities.

## APPF statutory political programmes (`political_profiles`)

`scripts/eu/ingest_appf_donations.py` fetches the Authority's [Registered European Political Parties](https://www.appf.europa.eu/en/parties-and-foundations/registered-parties) page (`registered_parties.html`, **53.7 kB**) and emits **12** `political_profiles` entries mapping each active party (`EL`, `ELA`, `EGP`, `EFA`, `PES`, `ALDE`, `EDP`, `EPP`, `ECR`, `ECPP`, `Patriots.eu`, `ESN`) to its affiliated foundation, `political_family`, `ep_group` / `ep_group_abbr`, `spectrum_order` (`1` to `8`), and `appf_url`. `parse_appf_programmes` extracts verbatim `appf_programme` summary quotes directly from the APPF HTML for **11** of the **12** parties (`Patriots.eu` remains `null` because no matching quoted programme paragraph appears in the fetched HTML).

## EP political group spectrum mapping (`by_political_group`)

Across the **8** European Parliament political groups ordered left-to-right (`spectrum_order` `1` to `8`), `out/eu-data.json` aggregates **EUR 68.0 m** in 2025 EP grant ceilings alongside **EUR 17.0 m** in 2022–2024 APPF member contributions and **EUR 3.51 m** in 2022–2026 APPF donations (the `EUR 996 k` 2025 ceiling for `European Left Alliance for the People and the Planet` is mapped under `ELA` in `political_profiles` while remaining outside `The Left` in `by_political_group` due to an abbreviation rule overlap).

| Order | EP group (`ep_group_abbr`) | Mapped parties | Mapped foundations | 2025 EP parties ceiling | 2025 EP foundations ceiling | 2025 EP combined ceiling | 2022–2024 APPF contributions | 2022–2026 APPF donations |
|---:|---|---|---|---:|---:|---:|---:|---:|
| 1 | `The Left` | `EL`, `ELA` | `TE` | EUR 1.41 m | EUR 816 k | EUR 2.23 m | EUR 864 k | EUR 54.5 k |
| 2 | `Greens/EFA` | `EGP`, `EFA` | `GEF`, `Coppieters` | EUR 4.11 m | EUR 2.35 m | EUR 6.47 m | EUR 2.05 m | EUR 226 k |
| 3 | `S&D` | `PES` | `FEPS` | EUR 9.14 m | EUR 5.14 m | EUR 14.3 m | EUR 4.59 m | EUR 74.0 k |
| 4 | `Renew` | `ALDE`, `EDP` | `ELF`, `IED` | EUR 4.69 m | EUR 2.68 m | EUR 7.37 m | EUR 2.28 m | EUR 1.12 m |
| 5 | `EPP` | `EPP` | `WMCES` | EUR 12.0 m | EUR 6.79 m | EUR 18.8 m | EUR 5.16 m | EUR 587 k |
| 6 | `ECR` | `ECR`, `ECPP` | `ND`, `Sallux` | EUR 5.60 m | EUR 3.18 m | EUR 8.77 m | EUR 1.28 m | EUR 1.40 m |
| 7 | `PfE` | `Patriots.eu` | `PfE` | EUR 5.41 m | EUR 2.71 m | EUR 8.12 m | EUR 788 k | EUR 44.0 k |
| 8 | `ESN` | `ESN` | — | EUR 1.99 m | EUR 0 | EUR 1.99 m | EUR 0 | EUR 16.0 k |
