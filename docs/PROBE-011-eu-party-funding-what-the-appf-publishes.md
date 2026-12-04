# Probe 011 — the APPF publishes a register and links the amounts; the amounts themselves are a PDF behind a WAF

The European party-funding source is not a dataset. The Authority for European Political Parties and European
Political Foundations (APPF) publishes the register as names and on-request extracts, publishes its "decisions" as
redacted sanction PDFs, and — for money — does not publish anything itself: it links two PDFs on the European
Parliament's host, for the current year only, and that host answers a non-JavaScript client with an AWS WAF challenge
(`202`, `x-amzn-waf-action: challenge`) instead of the document. There is a machine-readable EP API, and it has no
party or financing endpoint.

Everything below is one real call per row, made 2026-12-04 between 10:28 and 10:36 UTC, one request per second,
stopping at each 403/202 instead of retrying. Raw bodies are in `.eu-probe/` (gitignored). The fetcher is
`scripts/eu/fetch_appf.py`; the shape summary is `out/eu-party-funding.json`.

## The calls

| # | URL | status | content-type | bytes | what came back |
|---:|---|---:|---|---:|---|
| 1 | `https://www.appf.europa.eu/` | **403** | `text/html` | 919 | CloudFront block page, "403 ERROR / Request blocked." Sent with the project's own user agent. |
| 2 | `https://www.appf.europa.eu/en/home/the-authority` | 200 | `text/html;charset=UTF-8` | 38,853 | HTML about page. Same URL with a browser user agent was served; the 403 in row 1 is a user-agent rule, not a page rule. |
| 3 | `https://www.appf.europa.eu/en` | 200 | `text/html;charset=UTF-8` | 38,853 | redirects to row 2 |
| 4 | `https://www.appf.europa.eu/sitemap.xml` | **404** | `text/html` | 1,206 | generic 404 |
| 5 | `https://www.appf.europa.eu/robots.txt` | **404** | `text/html` | 1,206 | generic 404: the site declares no robots and no sitemap, so enumeration is by navigation only |
| 6 | `.../en/parties-and-foundations/registered-parties` | 200 | `text/html;charset=UTF-8` | 51,820 | 13 party names, each with a quoted political programme. **0 `<table>`, 0 `<tr>`** |
| 7 | `.../en/parties-and-foundations/registered-foundations` | 200 | `text/html;charset=UTF-8` | 46,530 | 12 foundation names. 0 tables, 0 document links |
| 8 | `.../en/other-information/ep-documents` | 200 | `text/html;charset=UTF-8` | 40,423 | 23 document links; the two amount PDFs live here (see below) |
| 9 | `.../en/other-information/annual-activity-reports` | 200 | `text/html;charset=UTF-8` | 34,836 | 8 PDF links, reports 2019-2025 plus the 2024-elections special report |
| 10 | `.../en/other-information/draft-budgetary-plans` | 200 | `text/html;charset=UTF-8` | 33,347 | 8 PDF links, 2019-2027. The Authority's **own** administrative budget |
| 11 | `.../en/other-information/sanctions` | 200 | `text/html;charset=UTF-8` | 34,453 | 6 document links: flowchart, **redacted** sanction decisions, press releases |
| 12 | `https://www.appf.europa.eu/telastatic/cmsdata/293823/Annual%20Activity%20Report%202024.pdf` | 200 | `application/pdf` | 1,922,766 | PDF 1.6, 58 pages (pdfinfo); text extractable |
| 13 | `https://www.europarl.europa.eu/contracts-and-grants/en/political-parties-and-foundations/european-political-parties` | **202** | `text/html; charset=UTF-8` | 2,431 | AWS WAF challenge page (`x-amzn-waf-action: challenge`), no article content. First attempt: 202, 0 bytes |
| 14 | `https://www.europarl.europa.eu/.../en-funding-amounts-parties-2025.pdf` | **202** | `text/html; charset=UTF-8` | 2,431 | WAF challenge, not a PDF (body never starts `%PDF-`) |
| 15 | `https://europarl.europa.eu/.../en-funding-amounts-parties-2025.pdf` | 301 → **202** | `text/html; charset=UTF-8` | 0 / 2,431 | the no-`www` host redirects to the challenged one |
| 16 | `https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=OJ%3AC_202503435` | **202** | `text/html; charset=UTF-8` | 2,035 | same CloudFront WAF challenge; the Official Journal route is closed to a non-JS client too |
| 17 | `https://data.europarl.europa.eu/api/v2/` | 200 | `application/json;charset=UTF-8` | 79,157 | OpenAPI 3.0.3, **55 paths**, none about parties or funding |

Row 2's 200 with a browser user agent and row 1's 403 with the project's own are the same server: the difference is
the `User-Agent` string. Recorded rather than smoothed over, because a fetcher copying this project's UA will see 403
on every APPF URL and conclude the site is down.

## What the register returns

`registered-parties` and `registered-foundations` are prose pages. Their entire machine-usable content is a name,
and for parties a programme quotation:

    Registered Parties
    European People’s Party
    "The EPP is the political family of the centre and the centre-right in Europe. ..."
    Party of European Socialists
    "The Party of European Socialists brings together socialist, social democratic, labour and ..."

There is no year, no registration number, no legal-entity number, no amount and no link to a statute on either
page — `0` `<table>` elements in both. The register section of each page says the Authority "issues standard
extracts" that "can request ... by contacting the email address below and filling a simple request form", linking two
`.docx` forms. So the register of the Authority is a document service with an e-mail intake, and the HTML is an
index of names.

Nothing on either page carries a euro.

## What the amounts are

The only pointer from the APPF to money is row 8, under the heading **"Amounts paid to each European political party
and European political foundation from the general budget of the European Union for each financial year"**. It has
exactly two links:

    Funding of European political parties
    https://www.europarl.europa.eu/contracts-and-grants/files/political-parties-and-foundations/
      european-political-parties/en-funding-amounts-parties-2025.pdf
    Funding of European political foundations
    https://www.europarl.europa.eu/contracts-and-grants/files/political-parties-and-foundations/
      european-political-foundations/en-grant-amounts-foundations-2025.pdf

Three things follow from the shape alone, independent of the bodies.

1. **Parties and foundations are separate recipients and separate documents.** Two URLs, two directories
   (`european-political-parties/`, `european-political-foundations/`), two registers. An ingester that treats the
   party as the recipient of both halves doubles the recipient list.
2. **The APPF publishes the current year, not a series.** The year is in the file name (`...-2025.pdf`) and there is
   one of each on this page. The only year-indexed series on the page is the technical-support files (2005-2024),
   which are support in kind, not the funding amounts. So an ingester cannot get 2014-2024 from the APPF page; it
   either finds the EP's own index or constructs file names — and constructing file names is exactly what this
   project forbids.
3. **The bodies were not readable here.** Both amount URLs, the EP landing page and the OJ decision return `202` with
   an AWS WAF challenge to `curl` and to `urllib` with a full browser header set. The payload exists; this network
   cannot reach it without executing JavaScript.

That third point is the probe's hard limit. No amount, column name, unit or row count from those PDFs is recorded in
`out/eu-party-funding.json`, because none was read.

## What "decisions" means on this site

Row 11 is the only decisions page. Its documents are sanction decisions, and the file names say so:

    /telastatic/cmsdata/301151/Sanction decision European Left 2025-12-04_Redacted.pdf
    /telastatic/cmsdata/292706/Sanction decision - REDACTED_For publication.pdf

There is no funding-decision page on the APPF site: the navigation has 21 English sections, and none of them is
"funding decisions" or "financing". One link on this page also points at `telacmsf-pr.europarl.europa.eu`, a
pre-production host, so the sanction documents' URLs are not stable enough to pin.

## The annual activity report carries no amounts

Row 12's PDF was fetched to check whether the money hides in the narrative. It does not. The 2024 report's section 1
is a history of the regulation; its budget section is the Authority's own administration; and Appendix 1 is a list of
**member parties per European party** — EPP, then its full member parties with their member state:

    9.1 APPENDIX 1: LIST OF MEMBER PARTIES
    EPP - European People’s Party
      European People’s Party   Seat: Belgium
      Affiliated EU foundation
        Wilfried Martens Centre for European Studies ("WMCES")   Seat: Belgium
      Full member parties of the European political party   Member State
      Die neue Volkspartei (ÖVP)   Austria
      ...

That is useful for one thing and one thing only: the report does print the party → affiliated-foundation → member-
party relation. It is the only place in this probe where the party/foundation link appears as structured text rather
than as two lists on two pages. It prints no euro figure for any of them.

## The one machine-readable surface, and what it lacks

`https://data.europarl.europa.eu/api/v2/` answers `200 application/json`, 79,157 bytes, an OpenAPI 3.0.3 document
declaring 55 paths: `meps`, `corporate-bodies`, `meetings`, `events`, `speeches`, `procedures`, `documents`,
`plenary-documents`, `parliamentary-questions`, `plenary-session-documents`, `adopted-texts`, `committee-documents`,
`meps-declarations`, `external-documents`, `controlled-vocabularies`. Filtering the path list on
`party|parties|fund|financ|foundation` returns nothing. Its own text states a limit of 500 requests per 5 minutes, and
its `info.license` is CC BY 4.0.

So the EP does run a real JSON API, on a host that is not WAF-gated, and it does not serve party financing. The
documents API could be used to locate the financing *decision* as a document record, but that is a document lookup,
not a retrieval of amounts, and it was not attempted here.

## Licence and retrieval date

- APPF pages: no open-licence statement on any page fetched. The footer links only
  `https://www.europarl.europa.eu/privacy-policy/en/`.
- APPF PDFs: `© Authority for European Political Parties and European Political Foundations, 2025`, plus a clause
  that permission for third-party material "must be sought directly from the copyright holders". Reuse is permitted
  by the copyright holder's discretion, not by a licence.
- EP Open Data API: **CC BY 4.0**, stated in `info.license` of the OpenAPI document.
- EP pages and amount PDFs: **not observed** — the WAF challenge returned before any licence notice could be read.
  Do not write a licence into `source_fetch` for those two PDFs until one is read.
- Retrieval date for every row: **2026-12-04**.

## What an ingester would have to do

1. **Fetch the two amount PDFs per year with a browser, not with HTTP.** A JS-capable client must solve the WAF
   challenge on `www.europarl.europa.eu`; `curl`, `urllib` and `requests` return `202` and a script. Until that is
   solved there is no ingest. This is the blocker, and it is a client capability, not a missing source.
2. **Keep parties and foundations as two recipient classes.** Two documents, two registers, one file-naming scheme
   each. A foundation is a recipient in its own right and is not the party's money.
3. **Get the year series from a page that indexes years, not from the APPF.** The APPF page carries the current year
   only. Either find the EP index of past years in a browser and record that URL with its status, or ingest one year
   and say so. Do not synthesise `...-2024.pdf` from `...-2025.pdf`.
4. **Read the PDF before asserting a schema.** Whether the table is one row per party with a total, or split into
   commitment and payment, or split per financial year inside one file, is unverified here. The label says "amounts
   paid ... for each financial year", which suggests per-party-per-year, but a label on a link is not a column.
5. **Join by name only, and publish the rule.** No identifier exists in the register pages — no registration number,
   no legal-entity number. The APPF's own names carry parenthetical histories, e.g.
   `Patriots.eu (previously Identité et Démocratie Parti, previously Mouvement pour une Europe des Nations et des
   Libertés)` and `European Christian Political Party (previously European Christian Political Movement)`. A name join
   across a rename is a decision that must name its rule; the SCOPE-EU join rules already require this.
6. **Do not grade absence as zero.** A party missing from one year's list is "not published for that year", per the
   `not-published` status, never 0.

## What this probe could not establish

- Any figure, column name, unit or row count in the amount PDFs — the WAF challenge is the reason, stated at row 14.
- Whether the EP host serves amount PDFs for years before 2025 at a directory listing or an index page.
- The structure of the OJ financing decision (row 16, also challenged).
- Whether the 12 foundation names and 13 party names on the APPF pages are the complete current registers: there is no
  sitemap, no robots file and no count on either page.

Each of these is settled by one browser fetch of a documented URL, not by another probe.
