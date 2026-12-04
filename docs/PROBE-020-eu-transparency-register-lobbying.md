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

1. **Cost brackets vs. NGO budgets:** Companies and associations report EU representation costs (`CostRange`), consultancies report EU representation turnover, whereas NGOs, think tanks, and universities report `totalBudget` — their entire organisational budget, kept strictly separate here so general research budgets are never mistaken for lobbying spend.
2. **Self-reporting outlier in `<grants>`:** One registrant (*Diakonie Deutschland*) declared **EUR 260 bn** in domestic/church grants under `<grants>`, inflating the unadjusted XML grant sum from **EUR 18.3 bn** to **EUR 278 bn**. Both figures are published with the outlier flagged explicitly.
