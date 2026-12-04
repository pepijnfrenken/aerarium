# Probe 014 — What the European Court of Auditors publishes
ECA annual reports give budget-wide assurance with assessments by MFF spending area. Special reports can describe findings about named programmes and budget lines in prose. The reports probed supply no general finding-to-budget-line or finding-to-beneficiary key.

## Evidence

The ECA's reports index distinguishes annual financial and compliance reports, specific annual financial audits of agencies and similar bodies, and separately numbered special reports on performance and compliance in selected spending and policy areas. The 2024 annual report is a 557-page, text-extractable PDF covering the EU budget and European Development Funds, with the institutions' replies. Its introduction §0.5 and table of contents show the structure.

- Chapter 1 contains the EU-wide statement of assurance on the reliability of the accounts and the legality and regularity of underlying transactions. It is supplemented by specific assessments. Chapters 5–10 cover expenditure by MFF heading, from Single market, innovation and digital to European public administration. Chapter 4 covers revenue. Chapter 11 covers the Recovery and Resilience Facility, for which the statement gives a separate expenditure opinion. The EDF report has its own statement. Annual PDF, pp. 7–10, chapter 1 and chapter 11.
- Some annual findings name programmes or describe sampled projects. Box 6.9 describes pricing criteria in two Italian ERDF projects. Annex 6.1 groups sampled shared-management transactions by Member State under MFF subheading 2a, with EU contribution, number of transactions audited, and counts of quantifiable and non-quantifiable errors. Those rows carry neither appropriation codes nor beneficiary or grant IDs. Annual PDF, chapter 6, box 6.9 and Annex 6.1.
- Special Report 32/2026, *EU budget decommitments*, is a 60-page PDF with numbered observations, recommendations and annexes. Paragraphs 52–53 cover transfers between budget lines under NDICI–Global Europe and IPA III and identify the “Caribbean” budget programme in one finding. Paragraphs 61–62 cover Horizon Europe cluster-related lines and name “Digital, Industry and Space” and “Climate, Energy and Mobility”. These examples use names and periods in prose, with no numerical budget-line code in the cited passages. Annex V reports yearly amounts by external-action programme. The report number's year is 2026 and the examined transfers span 2021–2025. Special report PDF, pp. 26–30 and Annex V.

The ECA's open-data page says selected reports publish underlying datasets, methods and source documentation under Decision 6-2019. The retrieved open-data annex to Special Report 28/2023 documents a dashboard dataset, with distributions such as CSVs of bid counts by year, market and country, and details of sources and calculations. It describes report-specific evidence. The report landing and catalogue returned HTML (`ReportLandingPage` and a JavaScript app shell respectively). The PDF annex names `datavisualisation_data.zip`, but the candidate URL beside the annex returned 404. The CSV schema here is documented in the retrieved annex. The archive contents were unverified.

## Attachment to the ledger

Use `financial year + MFF heading + report section` to cite an annual assessment at its published granularity. For a programme or named line in a special report, retain `report number + paragraph/table + period + printed label` as evidence. Where the report supplies only a label, a budget-line attachment requires matching it against the relevant year's budget nomenclature and recording the adjudication. This probe did not perform that match. The documents cannot serve as a general row-level audit register. A policy-area error rate or a paragraph mentioning a programme cannot establish a finding on an individual beneficiary. The FTS sample supplies a line number and commitment reference, but the audit examples carry no shared commitment or beneficiary identifier. [EU scope](SCOPE-EU.md#the-chain-mapped) · [Grading](GRADING.md#the-chain)

### HTTP capture

All captures were made on 2026-12-04 UTC. Length is bytes received. The ECA legal notice and the two report PDFs declare CC BY 4.0 for ECA-owned material by default, with exclusions for third-party content. The open-data annex states CC BY 4.0 by default for data sources and files, and lists source-specific exceptions. Raw captures use the `eu3-eca-` prefix in `.eu-probe/`.

| Fetched URL | HTTP | Content-Type | Bytes | Format, structure and licence |
|---|---:|---|---:|---|
| <https://www.eca.europa.eu/> | 302 | `text/html; charset=UTF-8` | 173 | HTML redirect to `VariationRoot.aspx`. No content licence assessed. |
| <https://www.eca.europa.eu/Pages/VariationRoot.aspx> | 302 | `text/html; charset=utf-8` | 145 | HTML redirect to `/en`. No content licence assessed. |
| <https://www.eca.europa.eu/en> | 200 | `text/html; charset=utf-8` | 156,705 | HTML homepage navigation includes reports, open data and legal notice. ECA default. |
| <https://www.eca.europa.eu/en/multiple-reports> | 200 | `text/html; charset=utf-8` | 159,522 | HTML describing publication types and a dynamic listing web part. ECA default. |
| <https://www.eca.europa.eu/en/publications/AR-2024> | 200 | `text/html; charset=utf-8` | 161,426 | HTML landing metadata names the annual reports for financial year 2024. ECA default. |
| <https://www.eca.europa.eu/ECAPublications/AR-2024/AR-2024_EN.pdf> | 200 | `application/pdf` | 15,492,484 | PDF 1.4, 557 pages, consolidated assurance, chapters, tables, annexes and replies. Embedded ECA reuse notice. |
| <https://www.eca.europa.eu/ECAPublications/SR-2026-32/SR-2026-32_EN.pdf> | 200 | `application/pdf` | 2,894,840 | PDF 1.7, 60 pages, numbered observations, recommendations and annexes. Embedded ECA reuse notice. |
| <https://www.eca.europa.eu/en/reports-open-data> | 200 | `text/html; charset=utf-8` | 158,631 | HTML, open-data policy and links, dynamic reports listing. ECA default. |
| <https://data.europa.eu/data/datasets?catalog=eca&showcatalogdetails=true&locale=en> | 200 | `text/html` | 1,599 | HTML SPA shell with `#app` and external JavaScript. No dataset licence in shell. |
| <https://www.eca.europa.eu/en/publications?ref=SR-2023-28> | 200 | `text/html; charset=utf-8` | 161,670 | HTML metadata for the procurement special report and a dynamic landing web part. ECA default. |
| <https://www.eca.europa.eu/OpenData/SR-2023-28/README.pdf> | 200 | `application/pdf` | 582,512 | PDF data annex, with distributions, filenames, descriptions and licensing. Default CC BY 4.0, with stated source exceptions. |
| <https://www.eca.europa.eu/OpenData/SR-2023-28/datavisualisation_data.zip> | 404 | `text/html` | 698 | HTML error at inferred archive URL. No archive licence obtained from this response. |
| <https://www.eca.europa.eu/en/legal-notice> | 200 | `text/html; charset=utf-8` | 156,974 | HTML legal notice, CC BY 4.0 default with exceptions. |

## Confidence

The annual and special report attachment levels and the annual annex columns were verified in the PDFs. The procurement annex directly documents machine-readable companion data, but the archive distribution remains unverified. A report-specific archive download would settle its current accessibility. A published crosswalk containing a finding, an exact appropriation code and where applicable an FTS commitment reference would be needed to establish direct joins at that granularity.
