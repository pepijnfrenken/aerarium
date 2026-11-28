# Probe 009: archived Rekenkamer coverage and chapter matches by title

Vintage 2026-11-22. Scripts `scripts/fetch_rekenkamer.py`, `scripts/classify_rekenkamer.py`. Artifact
`out/rekenkamer.json`. Corpus `corpus/rekenkamer/` (gitignored).

Rung 6 asks whether a Rekenkamer finding can be linked to a budget line. `PROBE-008` found no machine-readable link
between reports and begrotingsartikelen. The archived metadata supports a chapter-level title rule. An article-level
assessment would require reading the reports.

## Scope from the archived sitemap

`robots.txt` carries no `Disallow` and points at `sitemap.xml`, which is an index of **55 sub-sitemaps** listing
**5.260 distinct URLs**, **3.942** of them under `/documenten` (3.941 after excluding the index page itself). Filtering to non-video document pages from 2016
gives **2.677 pages** in scope.

`corpus/rekenkamer/urls.json` holds the archived sitemap URLs. The expected set applies the fetcher's
`document_pages()` filter to that archive. Coverage is bounded by the archived scope.

URLs follow `/documenten/YYYY/MM/DD/slug`; each page carries `pageTitle`, `publicationDate` and `contentType` in
an embedded JSON payload, and report pages are `pro:downloadDocument` linking a PDF under
`/site/binaries/site-content/collections/documents/...` — the same pattern as rijksoverheid.

## Exact match to the archived URL set

The expected set contains **2.677** URLs. The observed set is the distinct URLs of successful metadata rows in
`corpus/rekenkamer/pages.jsonl`. Comparing both directions gives **zero missing** and **zero extra** URLs.
Of the observed pages, **1.463** came from the direct crawl and **1.214** from Firecrawl. **2.013** have at least one
PDF link. By year, the counts are 2016 249, 2017 351, 2018 213, 2019 222, 2020 247, 2021 258, 2022 230, 2023 229,
2024 270, 2025 206 and 2026 202.

Every row records its transport (`via: "firecrawl"` or the direct path), because a reader is entitled to know
which documents were retrieved through a third-party fetcher.

## What the direct path cost, and why a second transport exists

The direct crawl stopped at 1.463 pages when the host began answering **403 in 27 milliseconds** to everything,
including the sitemap: **2.434 requests refused**. The cause was my rate — four concurrent connections at roughly
seven requests a second. The crawler now runs one connection at one request per second, stops on a 403 instead of
retrying into it, and does not record a failed row as done, which would have frozen a transient block into a
permanent hole and made the corpus a silent sample of whatever succeeded.

Firecrawl then fetched from its own infrastructure. Its own limit was the next lesson: five concurrent requests
earned **302 refusals with HTTP 429**, and my first response — a backoff of my own devising — scraped nothing for
minutes because it kept the cooldown window refreshed. `Retry-After` counts down to a fixed boundary (observed
25 → 22 → 19 → 15 across three seconds), so the transport now sleeps exactly what it says and runs sequentially
at about four seconds. **1.231 credits** were spent, against a declared ceiling of 1.250 and a balance of 11.343.

The publications are public, `robots.txt` disallows nothing, and they are declared in the publisher's own
sitemap: what was refused was this client after it crawled too hard, not the documents.

## Chapter attachments from title vocabulary

The title rule attaches a publication to a chapter when its own title contains a term assigned to that chapter.
Terms can name a ministry, an agency or a subject. The rule was applied to **2.677** publication titles.

| title-rule result | count |
|---|---:|
| publications with at least one chapter match | **1.003** |
| chapter attachments | **1.202** |
| chapter attachments from selected title forms | **574** (253 study-form, 184 appendix, 137 attention-note) |
| publications without a chapter match | 1.674 |

A publication can attach to several chapters. The classifier also assigns a document form from the title.

| title form | publications | chapter attachments |
|---|---:|---:|
| `overzicht fouten en onzekerheden` (`bijlage`) | 646 | 184 |
| `reactie` | 465 | 389 |
| `verantwoordingsonderzoek` | 242 | 253 |
| `beantwoording` | 156 | 106 |
| `aandachtspunten` | 146 | 137 |
| `brief` | 30 | 28 |
| `overig` | 992 | 105 |

By chapter, the largest attachment counts are **IX Financiën 149**, **VII Binnenlandse Zaken 129**,
**IV Koninkrijksrelaties 109**, **X Defensie 107** and **VI Justitie en Veiligheid 66**.

No PDF has been downloaded for this pass. `out/rekenkamer.json` records body matches as `null` because the body
text was unread.

## Checks on chapter vocabulary

Short or broad terms can match titles with several meanings. The examples below describe what the rule matched.

- **Chapter I (`de koning`), 27 matches.** The titles span several forms, including studies and responses.
  One is `Resultaten verantwoordingsonderzoek 2024 De Koning`.
- **Chapter H (BES-fonds), 35 matches.** Of those, **30** also match chapter IV, including titles with
  `Koninkrijksrelaties en BES-fonds`.
- **Chapter XVII, 45 matches**, of which **35** contain the full phrase `Buitenlandse Handel en
  Ontwikkelingssamenwerking`. Shorter terms supply the other **10**, including a title about cuts to
  `ontwikkelingssamenwerking`.
- **One of 1.202 attachments** rests solely on a term of four characters or fewer. The title `Reactie ACM op het
  rapport Een koud bad voor warmtenetten` matches `acm` for chapter XIII.

These checks describe selected title matches. The rule's precision across the corpus remains unmeasured.

## Rung 6 remains unverified

The title matches identify chapter vocabulary for locating documents. The rule leaves the contents of those
documents and their relation to individual budget articles unassessed. Rung 6 therefore stays open.

The archive identifies **2.013** pages with PDF links. Reading PDF text would let the body rule look for chapter
terms beyond the title, including for the **1.674** publications without a title match. Assessing a finding on a
budget line would then require checking the relevant passage against the article.
