# Probe 013 — What the Financial Transparency System returns
FTS can be filtered by commitment year, programme and budget line. Its annual CSV links published commitments to named beneficiaries, with country and registration or VAT identifiers where supplied.

## Evidence

The Commission's *Analyse* page embeds a Qlik dashboard for post-2014 publications. The Help page documents year, programme name, country, department and budget-line filtering, with Excel export and annual CSV and XLSX downloads. Help still describes VAT search, but the newer FAQ §24 says the main registration number replaced VAT as a filter from the 2025 release. VAT remains in project details. The first annual download listed is 2007 and the last is 2025. The published material establishes a dashboard and static bulk files. No documented public recipient query API was found in the entry, Help or FAQ pages, and the dashboard's private implementation was outside this probe.

The 2024 English export is UTF-8 with a BOM, a comma-delimited header of 39 fields and 106,358 data records. Identity fields include `Name of beneficiary`, `Main registration number of beneficiary`, `VAT number of beneficiary`, `Beneficiary country`, address components and NUTS2. The Commission says main registration numbers are available for the 2025 financial year and partially available for previous years. The 2024 CSV prints both identifier columns, which can contain placeholders. A country qualifies the beneficiary label. A separate `Benefiting country` describes where funds benefit, which can differ, especially under indirect management. Award fields include legal commitment and budget references, funding and management type, project and call fields, budget-line code and name, and a code-prefixed programme name.

### Narrow query against the downloaded CSV

Using Python's `csv.DictReader` with `encoding="utf-8-sig"`, select `Year == "2024"`, `Programme name == "1.0.23 - Digital Europe Programme"`, `Budget line number == "02 04 05 01"`, `Beneficiary country == "Luxembourg"`, and `"BEE SECURE FOR KIDS 8" in Subject of grant or contract`. The programme-year alone returned 3,066 rows, the line plus country returned 225, and the subject filter returned two. The query ran locally on the HTTP 200 export. The dashboard control behaviour was read from the Commission's documentation.

Both rows carry the line name `Deployment`, legal commitment `JAG.1504690`, budget reference `JAG.1504690.1`, and the same project-wide total and consumed amounts. Both print `N/A - Not applicable` for the main registration number and `-` for VAT. Values below are in EUR and quoted from the 2024 export.

| Printed beneficiary | Beneficiary’s contracted amount | Beneficiary’s estimated consumed amount |
|---|---:|---:|
| `GRAND DUCHE DE LUXEMBOURG - COMMISSION GROUSS HERZOGTUM VU LETZEBURG*GRAND DUCHY OF LUXEMBOURG` | 1,026,692.17 | 616,014.96 |
| `CARITAS-JEUNES ET FAMILLES ASBL*KJT CJT KAJUTEL` | 178,581.83 | 107,149.04 |

`Year` is the year the commitment was booked. The FAQ distinguishes the beneficiary's initial contracted amount, estimated contracted amount after changes and estimated consumed amount, all in EUR. The commitment-level columns track contracted, additional/reduced, total and consumed amounts. The project-wide total of 1,205,274.00 and consumed amount of 723,164.00 each repeat on both sampled rows. The CSV's `Source of (estimated) detailed amount` explains the allocation method, including estimates or reliance on an invoicing party or coordinator when shares are unavailable. This source cannot establish an annual cash-payment ledger by named legal entity or reconcile a budget line's outturn to recipients.

### Publication boundary

The FAQ dates coverage from 2007, procurement from 2009 and indirect management from 2020. The Commission describes direct management, covered indirect management and the European Development Fund. The 2025 release adds final-recipient data for decentralised agencies, joint undertakings and other EU institutions. For shared management, the landing page points to separate sources for agriculture and other Member State-managed funds. The declared cutoff is below EUR 15,000 for public procurement contracts from financial year 2012. This cutoff applies to procurement. The About page also sets out Article 38 exclusions, including certain direct support to natural persons, financial instruments and budgetary guarantees below EUR 500,000, and disclosure risks. Security exceptions, personal-data removal rules, and missing consortium breakdowns also limit visible attribution. A missing beneficiary is never evidence that no money was paid. [EU scope](SCOPE-EU.md#the-join-rules-for-this-layer) · [Grading](GRADING.md#identity)

### HTTP capture

All captures were made on 2026-12-04 UTC. Length is bytes received. The Commission legal notice sets CC BY 4.0 as the default for EU-owned content, subject to exceptions. The CSV response supplies no separate licence statement. Raw captures use the `eu3-fts-` prefix in `.eu-probe/`.

| Fetched URL | HTTP | Content-Type | Bytes | Format, structure and licence |
|---|---:|---|---:|---|
| <https://ec.europa.eu/budget/fts> | 301 | — | 0 | Empty redirect to the Commission landing path. No body licence. |
| <https://ec.europa.eu/budget/financial-transparency-system/index.html> | 200 | `text/html; charset=UTF-8` | 37,403 | HTML with the Overview and Analyse links and management scope. Commission default. |
| <https://ec.europa.eu/budget/financial-transparency-system/analysis.html> | 200 | `text/html; charset=UTF-8` | 35,499 | HTML, Qlik `exploreIframe` and Help download link. Commission default. |
| <https://ec.europa.eu/budget/financial-transparency-system/help.html> | 200 | `text/html; charset=UTF-8` | 56,483 | HTML, search field definitions, export instructions and year/file dropdown. Commission default. |
| <https://ec.europa.eu/budget/financial-transparency-system/faq.html> | 200 | `text/html; charset=UTF-8` | 59,340 | HTML, coverage, scope, amount definitions and 2025 identifier changes. The first attempt timed out with zero bytes and no HTTP status. Commission default. |
| <https://ec.europa.eu/budget/financial-transparency-system/about.html> | 200 | `text/html; charset=UTF-8` | 53,967 | HTML, funding types, publication and confidentiality rules and Article 38. Commission default. |
| <https://ec.europa.eu/budget/financial-transparency-system/download/2024_FTS_dataset_en.csv> | 200 | `text/csv` | 106,848,485 | CSV begins `Year,Budget,Reference of the Legal Commitment (LC),Reference (Budget),Name of beneficiary`. Commission default where applicable. |
| <https://commission.europa.eu/legal-notice_en> | 200 | `text/html; charset=UTF-8` | 153,954 | HTML, Copyright notice and Commission reuse terms. CC BY 4.0 for EU-owned content by default. |

## Confidence

The 2024 field names, example, missing identifiers and repeated totals are directly observed. Coverage and the 2025 identifier change come from the Commission's FAQ and download menu. A dashboard export or a sample of the 2025 CSV would establish the corresponding live UI or 2025 row shape. The budget-line number can reach published beneficiary commitments in the demonstrated case. Coverage gaps, intermediate recipients and absent splits can stop the chain before a final recipient, and missing identifiers can prevent linking the published beneficiary to a national register.
