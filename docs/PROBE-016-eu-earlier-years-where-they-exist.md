# PROBE-016 — Earlier European Parliament funding amount editions
Directly published URLs exist for both funding classes before 2025. The 14 November 2019 Parliament party and foundation pages carry the modern 2019 links, and the 4 December 2011 Parliament legacy page carries older amount links for both classes.

## WAF

A plain `curl -L` received `202`, `text/html; charset=UTF-8`, and 0 bytes with `x-amzn-waf-action: challenge` on the Parliament contracts-and-grants root, section home, parties, foundations, audit reports and donations, Authority and legal framework pages. Live navigation stopped at the challenge. The [14 November 2019 archived party page](https://web.archive.org/web/20191114033217id_/https://europarl.europa.eu/contracts-and-grants/en/political-parties-and-foundations/european-political-parties) exposes the six section routes in its own navigation (`.eu-probe/eu5-replay-oldest.body:298–318`). The [APPF European Parliament documents page](https://www.appf.europa.eu/en/other-information/ep-documents) corroborates the parties, foundations and audit links and carries the 2025 pair (`.eu-probe/appf-ep-documents.html:853,873,949,1126,1146`).

## APPF activity reports

The [APPF reports index](https://www.appf.europa.eu/en/other-information/annual-activity-reports) lists the seven annual reports for 2019–2025 and the special report on the 2024 elections (`.eu-probe/appf-annual-reports.html:850,877,904,931,958,985,1012,1124`). The eight direct plain GETs returned `403 text/html`, 919 bytes each, with a CloudFront block. The saved 2024 PDF from PROBE-011 remains readable. Its table of contents (p. 3) lists member parties, non-EU political formations, national contact points and the Authority’s own budget implementation as appendices. There is no financing-decision annex or per-party amount in that contents listing. Contents and annexes of the other seven reports remain unverified where no readable public copy was available.

## Funded-recipient pages and press releases

The archived funded-recipient pages link the amount tables. The press-room queries targeted the rules and named recipients. The six checked live press releases all returned `202 text/html; charset=UTF-8`, 0 bytes after redirect to `www` (2021-10-19, 2025-06-17, 2022-07-13, 2021-05-26, 2022-03-16 and 2025-09-11). Search excerpts concern changes to funding rules and electoral integrity, with no individual award data suitable for the index. The ex-post grants page surfaced in search and also returned `202 text/html; charset=UTF-8`, 0 bytes. The archived audit page’s caveat and the 2011 legacy page explain that amounts shown in submitted financial reports may differ from actual Parliament grants (`.eu-probe/eu5-legacy-index-2011.body:1079–1080`).
