#!/usr/bin/env python3
"""Assemble the payload out/eu.html renders.

Every figure on the European page is read here from an artifact that already carries a gate, so a correction
upstream moves the page. Sources carry no figures: their URL, publisher, retrieval date and licence position are
recorded here because the amount artifacts hold only a file name and a hash.

An amount the publisher left blank stays `null`. It is never summed as zero and never printed as one.
"""
from __future__ import annotations

import glob
import json
import re
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
OUT = REPO / "out"

# Licence and retrieval text is a statement about a document, not a figure. PROBE-015 records the retrieval and the
# licence position for the Parliament files; the FTS values come from the artifact's own provenance block.
EP_PDF = "https://www.europarl.europa.eu/contracts-and-grants/files/political-parties-and-foundations/"
EP_RETRIEVED = "2026-12-04"
EP_LICENCE = ("No licence statement in the file. Treated as public information cited to the publisher, "
              "not as a CC-0 dataset (PROBE-015).")
LEGACY = {
    "legacy_parties_2004_2008.pdf": (
        "https://web.archive.org/web/20121010202808id_/http://www.europarl.europa.eu/pdf/grants/"
        "grant_amounts_parties_2004_2008.pdf"),
    "legacy_foundations_2011.pdf": (
        "https://web.archive.org/web/20110813121023id_/http://www.europarl.europa.eu/pdf/grants/"
        "grant_amounts_foundations.pdf"),
}


def load(name: str) -> dict:
    return json.loads((OUT / name).read_text(encoding="utf-8"))


def display(name: str) -> str:
    """The PDF prints footnote marks after some names; they are not part of the name."""
    return re.sub(r"[*\s]+$", "", name)


def paid(r: dict):
    return r["final_amount_eur"] is not None


def series(rows: list[dict]) -> dict:
    """Per year: ceiling and payment totals, each over the rows that publish one."""
    years: dict[int, dict] = {}
    for r in rows:
        y = years.setdefault(r["year"], {"year": r["year"], "rows": 0, "ceiling_rows": 0, "paid_rows": 0,
                                         "ceiling": 0, "paid": 0, "printed_zero": 0})
        y["rows"] += 1
        if r["maximum_awarded_eur"] is not None:
            y["ceiling_rows"] += 1
            y["ceiling"] += r["maximum_awarded_eur"]
        if paid(r):
            y["paid_rows"] += 1
            y["paid"] += r["final_amount_eur"]
            if r["final_amount_eur"] == 0:
                y["printed_zero"] += 1
    for y in years.values():
        if y["ceiling_rows"] == 0:
            y["ceiling"] = None
        # A year total is only a payment if every row of the year publishes one. A sum of five of ten rows is not
        # the year's payment, so it is kept apart under `partial_paid` and `paid` stays null.
        if y["paid_rows"] == y["rows"]:
            y["partial_paid"] = None
        elif y["paid_rows"] == 0:
            # No row publishes a payment: an absence, not a zero. Rendering this as EUR 0 is the error the page audit
            # caught, and the gate had learned to expect it.
            y["partial_paid"], y["paid"] = None, None
        else:
            y["partial_paid"], y["paid"] = y["paid"], None
    return years


def amount_block() -> dict:
    parties = load("eu-party-amounts-parties.json")
    found = load("eu-party-amounts-foundations.json")
    out = {}
    for cls, art in (("parties", parties), ("foundations", found)):
        rows = art["data"]
        ys = series(rows)
        names = sorted({r["party_or_foundation"] for r in rows})
        years = sorted(ys)
        last_full = max((y for y in years if ys[y]["paid"] is not None), default=None)
        partial = [ys[y] for y in years if ys[y]["paid"] is None and ys[y]["paid_rows"] > 0]
        unpaid = [ys[y] for y in years if ys[y]["paid"] is None and ys[y]["paid_rows"] == 0]
        # Rows that print a ceiling and no payment while the year is otherwise paid: the document does not say why.
        early_blanks = [r for r in rows if not paid(r) and r["year"] <= (last_full or 0)]
        gap_year = last_full
        gap = None
        if gap_year is not None:
            cand = [r for r in rows if r["year"] == gap_year and paid(r) and r["final_amount_eur"] > 0
                    and r["maximum_awarded_eur"]]
            if cand:
                low = min(cand, key=lambda r: r["final_amount_eur"] / r["maximum_awarded_eur"])
                gap = {"year": gap_year, "name": low["party_or_foundation"], "ceiling": low["maximum_awarded_eur"],
                       "paid": low["final_amount_eur"],
                       "share": low["final_amount_eur"] / low["maximum_awarded_eur"]}
        out[cls] = {
            "years": [ys[y] for y in years],
            "entities": len(names),
            "rows": len(rows),
            "first_year": years[0],
            "last_year": years[-1],
            "last_fully_paid_year": last_full,
            "partial_years": partial,
            "unpaid_years": unpaid,
            "ceiling_without_payment_rows": [{"name": display(r["party_or_foundation"]), "year": r["year"],
                                              "ceiling": r["maximum_awarded_eur"]} for r in early_blanks],
            "largest_gap": gap,
            "cumulative_ceiling": sum(r["maximum_awarded_eur"] for r in rows if r["maximum_awarded_eur"] is not None),
            "cumulative_paid": sum(r["final_amount_eur"] for r in rows if paid(r)),
            "paid_rows": sum(1 for r in rows if paid(r)),
            "unnamed_rows": art["unnamed_rows"],
            "text_layer_check": art["text_layer_check"],
            "source": {"file": art["source"], "sha256": art["sha256"]},
        }
    return out


def edge_2023(am: dict) -> dict:
    """The last year in which any party row publishes a payment, named row by row, with the printed mark kept.

    The first version took last_fully_paid_year + 1, which is 2024: a year that publishes nothing at all. The year a
    reader needs to see is the one that publishes five settled rows and five interim ones.
    """
    p = load("eu-party-amounts-parties.json")["data"]
    paid_years = [r["year"] for r in p if r["final_amount_eur"] is not None]
    year = max(paid_years)
    rows = sorted(({"name": display(r["party_or_foundation"]), "ceiling": r["maximum_awarded_eur"],
                    "paid": r["final_amount_eur"], "mark": r.get("final_mark")} for r in p if r["year"] == year),
                  key=lambda r: -(r["ceiling"] or 0))
    interim = [r for r in rows if r["paid"] == 0 and (r["mark"] or "").endswith("**")]
    return {"year": year, "parties": rows,
            "settled": sum(1 for r in rows if r["paid"] is not None and r["paid"] != 0),
            "interim": len(interim), "unpublished": sum(1 for r in rows if r["paid"] is None)}


def chain(am: dict, nl: dict) -> list[dict]:
    p, f = am["parties"], am["foundations"]
    ceiling_ok = all(y["ceiling"] is not None for c in (p, f) for y in c["years"])
    named_ok = p["unnamed_rows"] == 0 and f["unnamed_rows"] == 0
    matched = sum(t["matched_records"] for t in nl["targets"])
    controls_found = sum(1 for c in nl["controls"] if c["records"] > 0)
    return [
        {"rung": 1, "question": "The Parliament's budget line that carries party funding",
         "status": "not reached",
         "note": "The amounts documents carry no budget line. This layer did not read one."},
        {"rung": 2, "question": "The funding decision per party per year",
         "status": "not reached",
         "note": "No machine-readable decision list has been found. The ceiling stands in for it, and is a different rung."},
        {"rung": 3, "question": "The ceiling: the maximum amount awarded",
         "status": "reached" if ceiling_ok else "not reached",
         "parties": {"rows": p["rows"], "with_ceiling": sum(y["ceiling_rows"] for y in p["years"])},
         "foundations": {"rows": f["rows"], "with_ceiling": sum(y["ceiling_rows"] for y in f["years"])}},
        {"rung": 4, "question": "The recipient: the party or foundation, named",
         "status": "reached" if named_ok else "not reached",
         "parties": p["entities"], "foundations": f["entities"],
         "unnamed_rows": p["unnamed_rows"] + f["unnamed_rows"]},
        {"rung": 5, "question": "The realisation: the final amount paid",
         # Reached through the last year in which every row publishes a payment, as FINDING-010 grades it. The years
         # after that are a lag in publication, not a break in the chain, and the evidence cell says so.
         "status": "reached" if p["last_fully_paid_year"] is not None else "not reached",
         "parties": {"last_fully_paid_year": p["last_fully_paid_year"],
                     "partial_years": [{"year": y["year"], "rows": y["rows"], "paid_rows": y["paid_rows"]}
                                       for y in p["partial_years"]],
                     "unpaid_years": [y["year"] for y in p["unpaid_years"]],
                     "paid_rows": p["paid_rows"], "rows": p["rows"]},
         "foundations": {"last_fully_paid_year": f["last_fully_paid_year"],
                         "partial_years": [{"year": y["year"], "rows": y["rows"], "paid_rows": y["paid_rows"]}
                                           for y in f["partial_years"]],
                         "unpaid_years": [y["year"] for y in f["unpaid_years"]],
                         "paid_rows": f["paid_rows"], "rows": f["rows"]}},
        {"rung": 6, "question": "A Court of Auditors finding on the line",
         "status": "not reached",
         "note": "The Court publishes prose, not a finding bound to a line (PROBE-014). The amounts documents carry no audit reference."},
        {"rung": 4, "question": "The Dutch party institutes in the Commission's beneficiary register, by name",
         "status": "reached" if matched else "not reached",
         "targets": len(nl["targets"]), "matched": matched,
         "controls": len(nl["controls"]), "controls_found": controls_found,
         "note": "A statement about this register's reach, not about whether the institutes receive European money."},
    ]


def legacy_block() -> list[dict]:
    art = load("eu-party-amounts-legacy.json")
    return [{"class": s["kind"], "file": s["source"], "rows": s["rows"],
             "null_finals": s["final_amount_null"], "na_finals": s["na_final_count"],
             "dash_as_zero": s.get("dash_printed_null", 0), "unnamed_rows": s["unnamed_rows"],
             "sha256": s["sha256"]} for s in art["sources"]]


def main() -> int:
    am = amount_block()
    ch = chain(am, load("eu-nl-overlap.json"))
    nl = load("eu-nl-overlap.json")
    fts = load("eu-fts-2024.json")["provenance"]
    prov = fts["licence"]
    sources = [
        {"id": "ep_parties", "label": "Funding amounts: European political parties (PDF, 2025 edition)",
         "publisher": "European Parliament", "url": EP_PDF + "european-political-parties/en-funding-amounts-parties-2025.pdf",
         "retrieved": EP_RETRIEVED, "licence": EP_LICENCE, "sha256": am["parties"]["source"]["sha256"]},
        {"id": "ep_foundations", "label": "Grant amounts: European political foundations (PDF, 2025 edition)",
         "publisher": "European Parliament",
         "url": EP_PDF + "european-political-foundations/en-grant-amounts-foundations-2025.pdf",
         "retrieved": EP_RETRIEVED, "licence": EP_LICENCE, "sha256": am["foundations"]["source"]["sha256"]},
        {"id": "fts", "label": "Financial Transparency System, 2024 dataset (CSV)",
         "publisher": "European Commission", "url": fts["url"], "retrieved": fts["retrieved_at"],
         "licence": prov["statement"] + " Stated on the Commission's legal notice, not on the CSV.", "sha256": fts["sha256"]},
        {"id": "institutes", "label": "The list of Dutch party institutes that was matched against the register",
         "publisher": "Aerarium (project artifact out/thinktanks.json, via scripts/eu/join_nl_recipients.py)",
         "url": "", "retrieved": "", "licence": "Project selection, not a published register."},
    ]
    for s in legacy_block():
        sources.append({"id": "legacy_" + s["file"], "label": f"Earlier edition, {s['class']} ({s['file']})",
                        "publisher": "European Parliament, via the Internet Archive", "url": LEGACY[s["file"]],
                        "retrieved": "not recorded in the artifact", "licence": EP_LICENCE, "sha256": s["sha256"]})

    payload = {
        "amounts": am,
        "edge": edge_2023(am),
        "chain": ch[:6],
        "institute_grade": ch[6],
        "legacy": legacy_block(),
        "nl": {
            "corpus": nl["corpus"],
            "targets": [{"entity": t["entity"], "matched_records": t["matched_records"]} for t in nl["targets"]],
            "controls": nl["controls"],
            "rule": nl["rule"],
            "fts_records": fts["record_count"],
            "fts_sha256": fts["sha256"],
        },
    }
    compact = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    body = json.dumps(payload, ensure_ascii=False, indent=1)
    (OUT / "eu-view-data.json").write_text(body, encoding="utf-8")
    page = TEMPLATE.replace("/*EU_DATA*/", compact(payload)).replace("/*PROV_DATA*/", compact({"sources": sources}))
    (OUT / "eu.html").write_text(page, encoding="utf-8")
    print("wrote out/eu-view-data.json and out/eu.html")
    return 0


TEMPLATE = r"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AERARIUM — what Europe publishes about party money</title>
<meta name="description" content="Ceiling against payment for European political parties and foundations, where publication stops, and why the Commission's beneficiary register names no Dutch party institute.">
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='4' fill='%231b263b'/%3E%3Ctext x='16' y='22' text-anchor='middle' font-family='Georgia,serif' font-size='18' font-weight='bold' fill='%23f5f1e6'%3EA%3C/text%3E%3C/svg%3E">
<link rel="stylesheet" href="assets/styles.css?v=a1f06439">
<style>
.mast-plain{padding:26px 0 14px;border-bottom:3px solid var(--ink);margin-bottom:6px}
.mast-plain h1{margin:0 0 6px;font-size:30px;letter-spacing:.06em}
.mast-plain .kicker{margin:0}
.eu-mark{display:inline-block;padding:1px 8px;border:1px solid var(--rule);border-radius:10px;font-size:12.5px;white-space:nowrap}
.eu-mark.yes{border-color:var(--ink);font-weight:600}
.eu-mark.no{border-style:dashed}
.eu-table th,.eu-table td{padding:7px 10px;font-size:13.5px;text-align:left;vertical-align:top}
.eu-table td.nw,.eu-table th.nw{text-align:right}
.eu-table td.nw{white-space:nowrap}
</style>
</head>
<body>
<div class="wrap">
<header class="mast-plain">
  <h1>AERARIUM</h1>
  <p class="kicker">Europe · what the Parliament publishes about party money, and what it does not</p>
</header>

<main>
<section id="eu-series">
  <div class="sec-head"><span class="sec-no">01</span><h2>Ceiling against payment, by year</h2><span class="sec-meta" id="eu-series-meta"></span></div>
  <p class="lede" id="eu-series-lede"></p>
  <p class="panelnote" id="eu-series-note"></p>
  <div class="tablewrap" id="eu-series-table"></div>
  <p class="panelnote" id="eu-series-gap"></p>
</section>

<section id="eu-edge">
  <div class="sec-head"><span class="sec-no">02</span><h2>The year that is half published</h2><span class="sec-meta" id="eu-edge-meta"></span></div>
  <p class="lede" id="eu-edge-lede"></p>
  <div class="tablewrap" id="eu-edge-table"></div>
  <p class="panelnote" id="eu-edge-zero"></p>
</section>

<section id="eu-chain">
  <div class="sec-head"><span class="sec-no">03</span><h2>Where the chain stops</h2><span class="sec-meta" id="eu-chain-meta"></span></div>
  <p class="lede" id="eu-chain-lede"></p>
  <div class="tablewrap" id="eu-chain-table"></div>
</section>

<section id="eu-nl">
  <div class="sec-head"><span class="sec-no">04</span><h2>The Dutch join: records without the party institutes</h2><span class="sec-meta" id="eu-nl-meta"></span></div>
  <p class="lede" id="eu-nl-lede"></p>
  <div class="subhead"><h3>a · The corpus</h3></div>
  <div class="tablewrap" id="eu-corpus-table"></div>
  <p class="panelnote">The two totals differ because the register repeats a commitment across its beneficiaries. Neither is what the Netherlands received: these are contracted amounts on commitments, not payments made, and the register covers Commission-managed expenditure only.</p>
  <div class="subhead"><h3>b · The control set that makes the negative meaningful</h3></div>
  <p class="panelnote" id="eu-nl-rule"></p>
  <div class="tablewrap" id="eu-controls-table"></div>
  <div class="subhead"><h3>c · The party institutes, each looked for</h3></div>
  <p class="panelnote" id="eu-nl-grade"></p>
  <div class="tablewrap" id="eu-targets-table"></div>
  <p class="panelnote">The absence has structural reasons, and none of them is a missing number. European party and foundation money is paid by the Parliament, not the Commission, so it never enters this register. Programmes run through a national agency record the agency, not the Dutch institute behind it. Money that reaches an institute through a European political foundation is recorded against the foundation.</p>
</section>

<section id="eu-legacy">
  <div class="sec-head"><span class="sec-no">05</span><h2>Earlier editions of the same document</h2></div>
  <p class="lede" id="eu-legacy-lede"></p>
  <div class="tablewrap" id="eu-legacy-table"></div>
</section>

<section id="eu-sources">
  <div class="sec-head"><span class="sec-no">06</span><h2>Sources</h2></div>
  <p class="lede">Every figure on this page comes from one of the documents below. Each carries its publisher, retrieval date and licence position.</p>
  <div class="tablewrap" id="eu-sources-table"></div>
</section>

<section id="eu-reading">
  <div class="sec-head"><span class="sec-no">07</span><h2>How to read this page</h2></div>
  <p class="panelnote">Money in sentences is scaled to k, m, bn or tn at three significant figures. A table cell shows the same scaled figure, and its tooltip holds the exact euro amount. Shares are given at three significant figures, with two decimals below one percent.</p>
  <p class="panelnote"><b>Absence is not zero.</b> "Not published" means the document prints a ceiling and leaves the payment column empty. It does not mean nothing was paid. A printed zero is a published measurement and is shown as zero.</p>
  <p class="panelnote">A ceiling is the maximum amount awarded. A payment is the final amount paid. The two are different rungs of the same chain and are never added to each other.</p>
</section>
</main>
</div>

<script type="application/json" id="eu-data">/*EU_DATA*/</script>
<script type="application/json" id="prov-data">/*PROV_DATA*/</script>
<script>
(function(){
  'use strict';
  var el = document.getElementById('eu-data');
  if (!el || !el.textContent) return;
  var D = JSON.parse(el.textContent);
  var P = JSON.parse(document.getElementById('prov-data').textContent);
  var NF = new Intl.NumberFormat('en-GB');
  var NP = new Intl.NumberFormat('en-GB', {minimumFractionDigits: 2, maximumFractionDigits: 2});

  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function put(id, html){ document.getElementById(id).innerHTML = html; }
  function int(n){ return NF.format(n); }
  function sig(x, sf){
    sf = sf || 3;
    if (x === 0) return '0';
    var d = Math.max(0, sf - 1 - Math.floor(Math.log10(Math.abs(x))));
    var s = x.toFixed(d);
    var parts = s.split('.');
    parts[0] = NF.format(Number(parts[0]));
    return parts.join('.');
  }
  function scaled(x){
    var a = Math.abs(x), u, v;
    if (a >= 1e12) { u = 'tn'; v = x / 1e12; } else if (a >= 1e9) { u = 'bn'; v = x / 1e9; }
    else if (a >= 1e6) { u = 'm'; v = x / 1e6; } else if (a >= 1e3) { u = 'k'; v = x / 1e3; } else { return sig(x); }
    return sig(v) + '\u00a0' + u;
  }
  function exact(x){
    var whole = Math.abs(x - Math.round(x)) < 0.005;
    var f = whole ? NF.format(Math.round(x)) : NP.format(x);
    return '\u20ac' + f;
  }
  function money(x, extra){
    if (x == null) return '<span class="na" title="No final amount is published for any row of this year">not published</span>';
    return '<span class="nw" title="' + esc(exact(x) + (extra ? ' \u00b7 ' + extra : '')) + '">\u20ac\u00a0' + scaled(x) + '</span>';
  }
  function share(x){
    if (x == null) return 'n/a';
    var p = 100 * x;
    return (p < 1 ? p.toFixed(2) : sig(p)) + '%';
  }
  function mark(ok){ return ok ? '<span class="eu-mark yes">reached</span>' : '<span class="eu-mark no">not reached</span>'; }
  function table(head, rows){
    return '<table class="eu-table"><thead><tr>' + head.map(function(h){ return '<th' + (h.r ? ' class="nw"' : '') + '>' + esc(h.t) + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows.map(function(r){ return '<tr>' + r.map(function(c, i){ return '<td' + (head[i].r ? ' class="nw"' : '') + '>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  function yearCell(y, cls){
    if (y.paid != null) return money(y.paid, 'all ' + y.rows + ' rows');
    if (y.paid_rows > 0) return money(y.partial_paid, 'published rows only: ' + y.paid_rows + ' of ' + y.rows + '; no payment is published for the other ' + (y.rows - y.paid_rows));
    return money(null);
  }
  function listOf(words, joiner){ return words.length === 1 ? words[0] : words.slice(0, -1).join(', ') + ' ' + joiner + ' ' + words[words.length - 1]; }

  var A = D.amounts, p = A.parties, f = A.foundations;
  var years = [];
  p.years.concat(f.years).forEach(function(y){ if (years.indexOf(y.year) < 0) years.push(y.year); });
  years.sort(function(a, b){ return b - a; });
  var byYear = function(cls, y){ for (var i = 0; i < cls.years.length; i++) if (cls.years[i].year === y) return cls.years[i]; return null; };

  put('eu-series-meta', esc(p.first_year + '\u2013' + p.last_year + ' · exact euro in each tooltip'));
  function clsSentence(c, label){
    var stop = c.unpaid_years.map(function(y){ return y.year; });
    return 'For ' + label + ' the ceilings add to \u20ac\u00a0' + scaled(c.cumulative_ceiling) + ' over ' + c.years.length + ' years, and the payments that are published add to \u20ac\u00a0' + scaled(c.cumulative_paid) + '. Every row carries a payment through ' + c.last_fully_paid_year + '. No payment at all is published for ' + listOf(stop, 'or') + '.';
  }
  put('eu-series-lede', esc('The European Parliament publishes a maximum amount awarded to every European political party and foundation each year. It published a final amount paid for every party row through ' + p.last_fully_paid_year + ' and for every foundation row through ' + f.last_fully_paid_year + '. After that the ceiling continues and the payment stops: ' + listOf(p.unpaid_years.map(function(y){ return y.year; }), 'and') + ' carry a ceiling and no payment for either class.') );
  put('eu-series-note', esc(clsSentence(p, 'parties') + ' ' + clsSentence(f, 'foundations') + ' Those payment sums stop where publication stops, so they are not the total of what was paid.'));
  put('eu-series-table', table(
    [{t:'Year'}, {t:'Parties: ceiling', r:1}, {t:'Parties: payment', r:1}, {t:'Rows with a payment', r:1}, {t:'Foundations: ceiling', r:1}, {t:'Foundations: payment', r:1}, {t:'Rows with a payment', r:1}],
    years.map(function(y){
      var a = byYear(p, y), b = byYear(f, y);
      return [esc(String(y)),
        a ? money(a.ceiling, 'all ' + a.rows + ' rows') : '<span class="na">no row this year</span>', a ? yearCell(a) : '<span class="na">no row this year</span>',
        a ? (a.paid_rows + ' of ' + a.rows) : '<span class="na">n/a</span>',
        b ? money(b.ceiling, 'all ' + b.rows + ' rows') : '<span class="na">no row this year</span>', b ? yearCell(b) : '<span class="na">no row this year</span>',
        b ? (b.paid_rows + ' of ' + b.rows) : '<span class="na">n/a</span>'];
    })));
  var g = p.largest_gap, gapText = '';
  if (g) gapText = 'A ceiling is not a payment. In ' + g.year + ' the party ' + g.name + ' was awarded a ceiling of \u20ac\u00a0' + scaled(g.ceiling) + ' and paid \u20ac\u00a0' + scaled(g.paid) + ', which is ' + share(g.share) + ' of the ceiling.';
  if (p.ceiling_without_payment_rows.length) gapText += ' ' + p.ceiling_without_payment_rows.length + ' party rows before the unpublished years print a ceiling and no payment: ' + listOf(p.ceiling_without_payment_rows.map(function(r){ return r.name + ' in ' + r.year; }), 'and') + '. The document gives no reason, so they are reported as ceilings with no payment published, not as zero payments.';
  var rise = null;
  p.years.forEach(function(y, i){ if (i && p.years[i-1].ceiling) { var r = y.ceiling / p.years[i-1].ceiling - 1; if (!rise || r > rise.r) rise = {r: r, from: p.years[i-1], to: y}; } });
  if (rise) gapText += ' The largest one-year jump in the party ceiling is ' + share(rise.r) + ': from \u20ac\u00a0' + scaled(rise.from.ceiling) + ' in ' + rise.from.year + ' to \u20ac\u00a0' + scaled(rise.to.ceiling) + ' in ' + rise.to.year + '. The document carries the numbers and no explanation.';
  put('eu-series-gap', esc(gapText));

  var E = D.edge, ep = byYear(p, E.year), ef = byYear(f, E.year);
  function sumOf(rs){ var t = 0; rs.forEach(function(r){ t += r.paid; }); return t; }
  put('eu-edge-meta', esc(String(E.year) + ' · ' + E.parties.length + ' party rows'));
  // Three states, said three ways: a settled payment, an interim first part printed as 0**, and a cell the document
  // leaves blank. Folding any two of them together is the error the page audit returned.
  var settledRows = E.parties.filter(function(r){ return r.paid !== null && r.paid !== 0; });
  var interimRows = E.parties.filter(function(r){ return r.paid === 0; });
  var blankRows = E.parties.filter(function(r){ return r.paid === null; });
  function cell(r){
    if (r.paid === null) return '<span class="na" title="The payment cell is blank in the document">not published</span>';
    if (r.paid === 0) return '<span class="na" title="Printed ' + esc(r.mark || '0') + ': first part only, the total is fixed after the 2024 closing procedure (document footnote)">interim, first part ' + esc(r.mark || '0') + '</span>';
    return money(r.paid);
  }
  var lede = 'In ' + E.year + ' the Parliament prints a ceiling for all ' + E.parties.length + ' party rows and a final amount for ' + (settledRows.length + interimRows.length) + ' of them: ' + settledRows.length + ' settled and ' + interimRows.length + ' interim, printed as 0**. ' + (blankRows.length ? 'The other ' + blankRows.length + ' are not published. ' : '') + 'The interim rows are first parts, not settled years: the document says the total is fixed after its 2024 closing procedure. The settled rows add to \u20ac\u00a0' + scaled(sumOf(settledRows)) + ' and that is not a total for the year. The foundation file publishes a payment for ' + ef.paid_rows + ' of ' + ef.rows + ' rows that year.';
  put('eu-edge-lede', esc(lede));
  put('eu-edge-table', table([{t:'Party'}, {t:'Ceiling', r:1}, {t:'Payment', r:1}],
    E.parties.map(function(r){ return [esc(r.name), money(r.ceiling), cell(r)]; }).concat([[
      '<b>Rows with a settled payment</b>', '<span class="na">not a ceiling total</span>', settledRows.length ? money(sumOf(settledRows), 'sum of the ' + settledRows.length + ' settled rows only') : '<span class="na">not published</span>'],
      ['<b>All ' + ep.rows + ' rows</b>', money(ep.ceiling), '<span class="na" title="' + blankRows.length + ' of ' + ep.rows + ' rows publish no payment, so no year total exists">' + (blankRows.length ? 'no total: ' + blankRows.length + ' rows are not published' : 'no total: ' + interimRows.length + ' rows are interim') + '</span>']])) );
  put('eu-edge-zero', esc(interimRows.length ? 'A printed zero is different again. ' + listOf(interimRows.map(function(r){ return r.name; }), 'and') + ' print 0** for ' + E.year + ': a first part, with the total to be fixed after the 2024 closing procedure. That is neither a settled zero nor a blank cell.' : 'No party row prints a zero for ' + E.year + '.'));

  var r5 = D.chain[4];
  put('eu-chain-meta', esc(D.chain.length + ' rungs · reached or not'));
  put('eu-chain-lede', esc('A euro to a European party can be followed to a named recipient in every year from ' + p.first_year + ' to ' + p.last_year + ', to a ceiling in every one of those years, and to a payment only through ' + p.last_fully_paid_year + '. In ' + E.year + ' it reaches a payment for ' + ep.paid_rows + ' of ' + ep.rows + ' parties, and for ' + listOf(p.unpaid_years.map(function(y){ return y.year; }), 'and') + ' it stops at the ceiling.'));
  function evidence(r){
    if (r.note && !r.parties) return esc(r.note);
    var parts = [];
    if (r.rung === 3) parts.push(r.parties.with_ceiling + ' of ' + r.parties.rows + ' party rows and ' + r.foundations.with_ceiling + ' of ' + r.foundations.rows + ' foundation rows carry a ceiling.');
    if (r.rung === 4) parts.push(r.parties + ' parties and ' + r.foundations + ' foundations are named; ' + r.unnamed_rows + ' rows are unnamed.');
    if (r.rung === 5) {
      ['parties', 'foundations'].forEach(function(k){
        var c = r[k];
        var s = (k === 'parties' ? 'Parties' : 'Foundations') + ': every row publishes a payment through ' + c.last_fully_paid_year + ', with interim first parts marked 0** where the document prints them';
        c.partial_years.forEach(function(y){ s += '; ' + y.paid_rows + ' of ' + y.rows + ' rows in ' + y.year; });
        if (c.unpaid_years.length) s += '; no row in ' + listOf(c.unpaid_years, 'or');
        parts.push(s + '.');
      });
      parts.push(r.note ? r.note : '');
    }
    return esc(parts.join(' '));
  }
  put('eu-chain-table', table([{t:'Rung'}, {t:'Question'}, {t:'Status'}, {t:'What the documents show'}],
    D.chain.map(function(r){ return [esc(String(r.rung)), esc(r.question), mark(r.status === 'reached'), evidence(r)]; })));

  var N = D.nl, C = N.corpus, G = D.institute_grade;
  put('eu-nl-meta', esc('Financial Transparency System · commitments · one register'));
  put('eu-nl-lede', esc('The Commission\u2019s beneficiary register holds ' + int(C.netherlands_records) + ' records with a Netherlands beneficiary, across ' + int(C.distinct_beneficiary_names) + ' distinct names and ' + int(C.distinct_budget_lines) + ' budget lines, worth \u20ac\u00a0' + scaled(C.contracted_eur_deduplicated_by_commitment) + ' once each commitment is counted once. Not one of the ' + G.targets + ' Dutch party institutes appears among them. That is a statement about this register\u2019s reach, not about whether the institutes receive European money.'));
  put('eu-corpus-table', table([{t:'Measure'}, {t:'Value', r:1}],
    [['Records with a Netherlands beneficiary', int(C.netherlands_records)],
     ['Distinct beneficiary names', int(C.distinct_beneficiary_names)],
     ['Distinct budget lines', int(C.distinct_budget_lines)],
     ['Commitment and beneficiary pairs', int(C.commitment_beneficiary_pairs)],
     ['Contracted amount, as printed (every row)', money(C.contracted_eur)],
     ['Contracted amount, one row per commitment and beneficiary', money(C.contracted_eur_deduplicated_by_commitment)],
     ['Records whose amount could not be read', int(C.unreadable_amounts)],
     ['Records in the whole export, every country', int(N.fts_records)]]));
  var found = N.controls.filter(function(c){ return c.records > 0; }).length;
  put('eu-nl-rule', esc('There is no shared key between the two lists, so names are matched by a rule: ' + N.rule.match + '. Legal-form words are removed from both sides. A name rule of this kind can miss, so the same run looks for organisations that must be found if the rule works. ' + found + ' of ' + N.controls.length + ' were found.'));
  put('eu-controls-table', table([{t:'Control'}, {t:'Name found in the register'}, {t:'Records', r:1}],
    N.controls.map(function(c){ return [esc(c.keyword), esc(c.names.join('; ')), int(c.records)]; })));
  put('eu-nl-grade', esc('The same rule finds ' + found + ' of ' + N.controls.length + ' controls and ' + G.matched + ' of ' + G.targets + ' party institutes. For these institutes the recipient rung is therefore not reached from this register: they are absent by name, not by accident of matching.'));
  put('eu-targets-table', table([{t:'Party institute'}, {t:'Records in the register', r:1}],
    N.targets.map(function(t){ return [esc(t.entity), t.matched_records ? int(t.matched_records) : '<span class="na">not found</span>']; })));

  put('eu-legacy-lede', esc('The series above uses the latest edition only. Earlier editions of the same document were read separately and cover the same early years, so their rows are not added to it.'));
  put('eu-legacy-table', table([{t:'Edition'}, {t:'Class'}, {t:'Rows'}, {t:'Rows with no payment printed', r:1}, {t:'Unnamed rows', r:1}],
    D.legacy.map(function(s){ return [esc(s.file), esc(s.class), int(s.rows), int(s.null_finals), int(s.unnamed_rows)]; })));

  put('eu-sources-table', table([{t:'Source'}, {t:'Publisher'}, {t:'URL'}, {t:'Retrieved'}, {t:'Licence position'}],
    P.sources.map(function(s){ return [esc(s.label), esc(s.publisher), s.url ? '<a href="' + esc(s.url) + '" rel="noopener">' + esc(s.url) + '</a>' : '<span class="na">not a published register</span>', esc(s.retrieved), esc(s.licence)]; })));
})();
</script>
</body>
</html>
"""


if __name__ == "__main__":
    raise SystemExit(main())
