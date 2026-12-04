# PROBE-020 — EU Transparency Register & EP accredited passes (June 2026)

*Sources:*  
- Organisations in the EU Transparency Register (2026-06-30 export, CC BY 4.0 via `data.europa.eu`)  
- Accredited persons for access to the European Parliament (2026-12-03 XML, `transparency-register.europa.eu`)  
*Producer:* `scripts/eu/ingest_transparency_register.py` → `out/eu-lobbying.json`

## What the register returns

Streaming the June 2026 XML export (`113` MB, XML 1.1) and joining organisation IDs against the Parliament accreditation list yields:

- **17,424 registered organisations** declaring **69,626 FTE lobbyists** across Brussels and EU policy fields.
- **8,958 active European Parliament accredited passes** held by **3,194 pass-holding organisations** (counted per `orgIdentificationCode`; individual lobbyist names, addresses, postcodes, and phone numbers are never extracted).
- **Self-declared EU lobbying spend brackets:** **EUR 1.74 bn** lower bound / **EUR 2.06 bn** bracket midpoint across intermediary cost brackets (`costs`) and consultancy/law-firm turnover (`totalAnnualRevenue`).
- **Think tanks & research institutions (Category IV):** **746 organisations** declaring **2,000+ passes** and **EUR 18.3 bn** of non-outlier grants elsewhere in the register (tracked separately from lobbying spend brackets).

## Methodological cautions observed in the XML

1. **Cost brackets vs. NGO budgets (`interestRepresented` split):** In the XML, `<costs>` and consultancy `<totalAnnualRevenue>` capture EU representation cost brackets (`cost_min_eur`, `cost_mid_eur`), whereas non-commercial registrants report `<totalBudget>` (`declared_budget_eur`) — their entire organisational budget, kept strictly separate so general research or charitable budgets are never mistaken for lobbying spend.
2. **Self-reporting outlier in `<grants>`:** One registrant (*Diakonie Deutschland*) declared **EUR 260 bn** in domestic/church grants under `<grants>`, inflating the unadjusted XML grant sum from **EUR 18.3 bn** to **EUR 278 bn**. Both figures are published with the outlier flagged explicitly.
3. **Strict privacy and clickable URL fields:** Individual lobbyist names, street addresses (`address`), postcodes (`postCode`), and phone numbers (`phone`) are never extracted. Every surfaced organisation record carries an official `tr_url` (`https://transparency-register.europa.eu/searchregister-or-update/organisation-detail_en?id=<id>`) and a scheme-validated `website_url` parsed from `<webSiteURL>` (`http://` or `https://`, prepending `https://` for bare domains, or `null` when empty or unsafe). `tr_name_index` in `out/eu-lobbying.json` enables `scripts/eu/build_eu_payload.py` to attach matching `tr_url` and `website_url` links onto APPF donors and **3** of the top 40 FTS beneficiaries (omitted from `out/eu-data.json` to keep payload size compact).

## `interestRepresented` reporting split (`by_interest_represented`)

All **17,424** registrants fall into **3** statutory `<interestRepresented>` classes: **66.8%** (`11,634` organisations) represent commercial or member interests (`EUR 1.93 bn` cost midpoint), **29.1%** (`5,065`) represent non-commercial interests (`EUR 0` lobbying `<costs>`, **EUR 1.26 tn** declared `<totalBudget>`), and **4.16%** (`725`) advance client interests (`EUR 136 m` cost midpoint).

| `short_key` | XML `<interestRepresented>` class | Organisations | Share of orgs | FTE lobbyists | EP passes | Lobbying cost midpoint | Declared `<totalBudget>` | Commission forums orgs | EP intergroup orgs |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `commercial_member` | Promotes their own interests or the collective interests of their members | 11,634 | 66.8% | 41,918 | 5,257 | EUR 1.93 bn | EUR 0 | 4,145 | 2,066 |
| `non_commercial` | Does not represent commercial interests | 5,065 | 29.1% | 24,117 | 2,239 | EUR 0 | EUR 1.26 tn | 2,288 | 1,077 |
| `client_advocacy` | Advances interests of their clients | 725 | 4.16% | 3,591 | 1,333 | EUR 136 m | EUR 0 | 139 | 100 |

## Four institutional lobbying channels across 6 camps (`channels_by_camp`)

`out/eu-lobbying.json` groups the **13** Transparency Register categories into **6** lobbying camps and tracks **4** distinct institutional channels: **EP accredited passes** (`8,829` matched across camp totals out of `8,958` total accreditation rows), **self-declared lobbying spend** (`EUR 2.06 bn` midpoint), **Commission-supported forums and platforms** (`<EUSupportedForumsAndPlatforms>`), and **EP intergroups and unofficial groupings** (`<interOrUnofficalGroupings>`), plus EU grant declarations (`<grants>`).

| Camp | Organisations | Share of orgs | EP passes | Passes per 100 orgs | Lobbying cost midpoint | Commission forums orgs | EP intergroups orgs | EU grants orgs |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Business & Corporate | 8,213 | 47.1% | 4,084 | 49.7 | EUR 1.47 bn | 2,727 (33.2%) | 1,200 (14.6%) | 1,121 |
| NGOs & Civic | 4,702 | 27.0% | 2,219 | 47.2 | EUR 185 m | 2,269 (48.3%) | 1,194 (25.4%) | 1,502 |
| Consultancies & Law | 1,126 | 6.46% | 1,359 | 121 | EUR 156 m | 263 (23.4%) | 158 (14.0%) | 67 |
| Trade Unions | 1,109 | 6.36% | 441 | 39.8 | EUR 122 m | 412 (37.2%) | 293 (26.4%) | 114 |
| Think Tanks & Academia | 1,225 | 7.03% | 356 | 29.1 | EUR 32.8 m | 492 (40.2%) | 182 (14.9%) | 540 |
| Public, Faith & Other | 1,049 | 6.02% | 370 | 35.3 | EUR 91.7 m | 409 (39.0%) | 216 (20.6%) | 284 |

## 13 legislative battlegrounds (`policy_battlegrounds`)

Regex matching over self-declared `<EULegislativeProposals>` (and `<goals>` for `csam_encryption`) maps registrants onto **13** active EU legislative battlegrounds, each carrying an official EP Legislative Observatory `oeil_url`, camp/interest breakdowns, and top actors — led by **Green Deal & Climate** (**3,555** organisations, **EUR 668 m** cost midpoint) and extending to **CSAM, Encryption & Online Safety** (**150** organisations, **EUR 65.5 m** cost midpoint).

| Battleground ID | Dossier focus | Matched orgs | EP passes | FTE lobbyists | Cost midpoint | Official OEIL reference |
|---|---|---:|---:|---:|---:|---|
| `green_deal` | Green Deal & Climate (Fit for 55 / ETS / CBAM) | 3,555 | 3,244 | 17,123 | EUR 668 m | `2021/0211(COD)` |
| `digital_ai` | Digital & AI Regulation (AI Act / DSA / DMA / Data) | 2,789 | 2,536 | 12,459 | EUR 552 m | `2021/0106(COD)` |
| `csrd_omnibus` | Sustainability Reporting & Simplification (CSRD / CSDDD / Omnibus) | 1,872 | 2,179 | 9,728 | EUR 502 m | `2022/0051(COD)` |
| `health_pharma` | Health, Pharma & Chemicals (Pharma Package / EHDS / REACH) | 1,719 | 2,031 | 8,632 | EUR 414 m | `2023/0131(COD)` |
| `mff_industrial` | EU Budget & Industrial Policy (MFF 2028–2034 / FP10 / Competitiveness) | 1,902 | 1,986 | 9,792 | EUR 304 m | `2023/0081(COD)` |
| `energy` | Energy & Transition (RED III / Electricity / Hydrogen / Nuclear) | 1,537 | 1,700 | 7,852 | EUR 354 m | `2021/0218(COD)` |
| `finance_cmu` | Finance & Capital Markets (CMU / SIU / Basel / AML) | 1,416 | 1,529 | 7,607 | EUR 403 m | `2021/0342(COD)` |
| `transport` | Transport & Mobility (CO2 Vehicles / Aviation / Rail / TEN-T) | 1,347 | 1,472 | 6,354 | EUR 296 m | `2021/0420(COD)` |
| `agri_nature` | Agriculture, Food & Nature (CAP / Farm to Fork / EUDR) | 1,490 | 1,385 | 7,568 | EUR 230 m | `2022/0195(COD)` |
| `trade_geopolitics` | Trade & Economic Security (Mercosur / WTO / Raw Materials) | 852 | 1,226 | 5,244 | EUR 227 m | `2023/0079(COD)` |
| `defence_migration` | Security, Defence & Migration (EDF / EDIP / Asylum Pact) | 609 | 804 | 3,538 | EUR 114 m | `2024/0061(COD)` |
| `labour_social` | Labour & Social Rights (Minimum Wage / Platform Work / Equality) | 517 | 694 | 3,353 | EUR 88.8 m | `2021/0414(COD)` |
| `csam_encryption` | CSAM, Encryption & Online Safety (COM(2022) 209 / Chat Control) | 150 | 407 | 1,089 | EUR 65.5 m | `2022/0155(COD)` |

## Live flagship case study: CSAM / Encryption (`codex_case_study`)

For **COM(2022) 209** (`2022/0155(COD)`), `codex_case_study` indexes **150** Transparency Register actors holding **407** EP accredited passes and **1,089** FTE lobbyists with **EUR 65.5 m** in declared cost midpoints, linking both the [EP OEIL procedure file](https://oeil.europarl.europa.eu/oeil/en/procedure-file?reference=2022/0155(COD)) (`oeil_url`) and [EUR-Lex CELEX 52022PC0209](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:52022PC0209) (`eurlex_url`). Every actor carries `tr_url`, `website_url`, and verbatim `goals_excerpt` / `leg_excerpt` quotes with zero inferred motives (`methodology_note`), organised into **6** `by_camp` rows and **4** curated actor lists:

- **Business & Corporate** (`57` orgs, `118` EP passes, **EUR 54.9 m** cost midpoint) and **Consultancies & Law** (`15` orgs, `196` passes, **EUR 8.49 m**) account for most declared commercial spend and EP passes, alongside **Trade Unions** (`3` orgs, `12` passes, **EUR 1.31 m**), **NGOs & Civic** (`65` orgs, `69` passes, **EUR 650 k** commercial cost midpoint), **Think Tanks & Academia** (`4` orgs, `6` passes, **EUR 150 k**), and **Public, Faith & Other** (`6` orgs, `6` passes, **EUR 37.5 k**).
- The **4** actor lists track `child_safety_ngos` (**6** actors), `digital_rights_privacy_ngos` (**6** actors), `tech_telecom_industry` (**8** actors), and `think_tanks_research` (**4** actors).
