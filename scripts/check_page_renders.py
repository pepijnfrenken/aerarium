#!/usr/bin/env python3
"""Execute the shipped page script under node with DOM stubs; fail on any exception.

Why: the page is the only artifact whose logic never runs in any of the other checks. A missing
variable declaration in one panel's render loop threw a ReferenceError that killed every panel after
it, and every python-side gate stayed green because they only compare numbers in the payload. The
payload was correct; the page was blank. This runs the real script against the real embedded JSON.

Not a browser test: it proves the code parses and executes end to end without throwing, which is the
failure that shipped. Layout and CSS are not checked.

Exit codes: 0 executed clean, 1 threw, 2 harness problem (no node, no payload).
"""

from __future__ import annotations

import json
import pathlib
import re
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
PAGE = ROOT / "out" / "index.html"

PRELUDE = r"""
function __el(id) {
  const o = {
    id: id, textContent: '', innerHTML: '', outerHTML: '', value: '',
    className: '', checked: false, disabled: false, href: '', src: '', title: '',
    style: new Proxy({}, { get: () => '', set: () => true }),
    dataset: {},
    classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
    children: [], childNodes: [],
    appendChild(c){ this.children.push(c); return c; },
    removeChild(){}, remove(){}, setAttribute(){}, getAttribute(){ return null; },
    addEventListener(){}, removeEventListener(){}, focus(){}, blur(){}, click(){},
    querySelector(){ return __el('q'); }, querySelectorAll(){ return []; },
    getBoundingClientRect(){ return {top:0,left:0,right:0,bottom:0,width:800,height:600}; },
    insertAdjacentHTML(){}, cloneNode(){ return __el('c'); },
  };
  return o;
}
const __payload = globalThis.__PAYLOAD__ || '';
const __state = globalThis.__STATE__ || '';
const __prov = globalThis.__PROV__ || '';
const __timing = globalThis.__TIMING__ || '';
const __byId = {
  data: Object.assign(__el('data'), { textContent: __payload }),
  'state-data': Object.assign(__el('state-data'), { textContent: __state }),
  'prov-data': Object.assign(__el('prov-data'), { textContent: __prov }),
  'timing-data': Object.assign(__el('timing-data'), { textContent: __timing }),
};
Object.assign(__byId, { 'eu-data': Object.assign(__el('eu-data'), { textContent: globalThis.__EU__ || '' }) });
globalThis.document = {
  getElementById: (id) => (__byId[id] || (__byId[id] = __el(id))),
  querySelector: () => __el('q'), querySelectorAll: () => [],
  createElement: (t) => __el(t), createTextNode: (t) => ({ textContent: t }),
  addEventListener(){}, removeEventListener(){},
  body: __el('body'), documentElement: __el('html'),
  head: __el('head'), title: '',
};
globalThis.window = {
  addEventListener(){}, removeEventListener(){},
  matchMedia: () => ({ matches: false, addEventListener(){}, addListener(){} }),
  location: { href: 'https://example.invalid/', hash: '' },
  localStorage: { getItem: () => null, setItem(){}, removeItem(){} },
  innerWidth: 1280, innerHeight: 900, devicePixelRatio: 1,
  requestAnimationFrame: (f) => setTimeout(f, 0), cancelAnimationFrame(){},
  getComputedStyle: () => ({ getPropertyValue: () => '' }),
  scrollTo(){},
};
globalThis.addEventListener = globalThis.window.addEventListener;
globalThis.requestAnimationFrame = globalThis.window.requestAnimationFrame;
globalThis.matchMedia = globalThis.window.matchMedia;
globalThis.localStorage = globalThis.window.localStorage;
globalThis.navigator = { userAgent: 'node' };
"""


def extract(html: str, page: pathlib.Path | None = None) -> tuple[str, str, str, str]:
    """Return (payload_json, app_script, state_payload, eu_payload).

    The payload is the application/json block. The app script used to be inline; it now lives in
    `assets/app.js` and is referenced by `<script src=...>`, so a gate that only reads inline blocks would
    find no script at all and pass on nothing. Every non-JSON script counts, inline or linked, concatenated
    in document order: a second file added later is then included here instead of being silently skipped.
    """
    payload = ""
    m = re.search(r'<script[^>]*id="data"[^>]*>(.*?)</script>', html, re.S)
    if m:
        payload = m.group(1)
    state = ""
    ms = re.search(r'<script[^>]*id="state-data"[^>]*>(.*?)</script>', html, re.S)
    if ms:
        state = ms.group(1)

    parts: list[str] = []
    base = (page.parent if page else PAGE.parent)
    for tag, body in re.findall(r"<script([^>]*)>(.*?)</script>", html, re.S):
        if "application/json" in tag or 'id="data"' in tag:
            continue
        src = re.search(r'src="([^"]+)"', tag)
        if src:
            # Assets are requested under a content hash (`app.js?v=7e099d39`); the query string is a cache key, not
            # part of the filename on disk.
            path = (base / src.group(1).split("?")[0]).resolve()
            if not path.exists():
                raise FileNotFoundError(f"page references a missing script: {path}")
            parts.append(path.read_text(encoding="utf-8", errors="replace"))
        elif body.strip():
            parts.append(body)
    eu = ""
    me = re.search(r'<script[^>]*id="eu-data"[^>]*>(.*?)</script>', html, re.S)
    if me:
        eu = me.group(1)
    return payload, "\n".join(parts), state, eu


PAGES = [("index.html", "data"), ("state.html", "state-data"), ("eu.html", "eu-data")]

# Tables whose cells are amounts. Everything else may carry identifiers (KvK, dossier numbers) and is not held to the
# scale rule.
MONEY_TABLES = ["st-spend-table", "st-chapter-table", "st-join-table", "st-outside-table", "budget-table",
                "eu-series-table", "eu-edge-table", "eu-corpus-table"]


def main() -> int:
    """Run the real script against each page's real payload.

    Two pages, one ledger each. A page is checked against its own payload id: the state page carries no #data block,
    and requiring one would fail on a page that is correct. The strongest assertion available without hardcoding ids
    is the markup's own promise: every element the page declares as a tablewrap must hold content after the script
    runs, so a section that throws early and leaves the rest empty fails here.
    """
    node = shutil.which("node")
    if not node:
        print("node not found", file=sys.stderr)
        return 2
    wanted = [(name, bid) for name, bid in PAGES]
    if len(sys.argv) > 1:
        wanted = [(sys.argv[1], dict(PAGES).get(sys.argv[1], "data"))]
    for name, bid in wanted:
        if not (ROOT / "out" / name).exists():
            print(f"out/{name} missing", file=sys.stderr)
            return 2
        rc = check_page(ROOT / "out" / name, bid, node)
        if rc != 0:
            return rc
    print("PASS  every declared table on every page renders")
    return 0


def bind_state_text(stdout: str) -> int:
    """Bind the state page's rendered money text to the payload it was drawn from.

    A rendered table is the only place a rounding error is visible: the payload can hold 0,0097 and the page can print
    "1%", and every JSON-side gate stays green. Each expectation below is recomputed from out/state-data.json, never
    typed in.
    """
    import math

    texts: dict[str, str] = {}
    for line in stdout.splitlines():
        if line.startswith("MONEYTEXT "):
            _, tid, txt = line.split(" ", 2)
            texts[tid] = txt

    st = json.loads((ROOT / "out" / "state-data.json").read_text(encoding="utf-8"))
    sp, j = st["spend"], st["join"]

    def sig(x, sf=3):
        if x == 0:
            return "0"
        d = max(0, sf - 1 - int(math.floor(math.log10(abs(x)))))
        return format(round(x, d), f",.{d}f")

    expect: list[tuple[str, str, str]] = [
        ("spend", sig(sp["expenditure_axis_k"] / 1e6), "expenditure axis in bn"),
        ("spend", sig(sp["programme_k"] / 1e6), "programme spending in bn"),
        ("spend", sig(sp["personnel_k"] / 1e6), "personnel instrument in bn"),
        ("join", sig(100 * j["joinable_share"], 3) + "%", "joinable share"),
        ("join", sig(100 * j["other_policy_share"], 3) + "%", "policy-vocabulary share"),
        ("join", sig(100 * j["blank_or_zero_share"], 2) + "%", "blank-or-zero share at two decimals"),
    ]
    bad: list[str] = []
    for table, want, what in expect:
        key = f"st-{table}-table"
        body = texts.get(key, "")
        # the page separates the number from the sign with a non-breaking space
        if want.replace("%", "") not in body.replace("\u00a0", " "):
            bad.append(f"{what}: expected {want!r} in {key}")
    if bad:
        print("FAIL  rendered state figures disagree with the payload")
        for b in bad:
            print("   ", b)
        return 1
    print(f"PASS  {len(expect)} rendered state figures match the payload at three significant figures")
    return 0


def bind_eu_text(stdout: str) -> int:
    """Bind the rendered text of the European page to out/eu-view-data.json.

    The page draws an unpublished payment as "not published", never as a sum over the rows that do exist. Each
    expectation is recomputed here from the payload, never typed in.
    """
    import math

    texts: dict[str, str] = {}
    for line in stdout.splitlines():
        if line.startswith("EUTEXT "):
            _, tid, txt = line.split(" ", 2)
            texts[tid] = txt
    d = json.loads((ROOT / "out" / "eu-view-data.json").read_text(encoding="utf-8"))
    am = d["amounts"]

    def sig(x, sf=3):
        if x == 0:
            return "0"
        dd = max(0, sf - 1 - int(math.floor(math.log10(abs(x)))))
        whole, _, frac = f"{x:.{dd}f}".partition(".")
        whole = f"{int(whole):,}"
        return whole + ("." + frac if frac else "")

    def scaled(x):
        for cut, unit in ((1e12, "tn"), (1e9, "bn"), (1e6, "m"), (1e3, "k")):
            if abs(x) >= cut:
                return sig(x / cut) + " " + unit
        return sig(x)

    def yr(cls, year):
        return next(y for y in am[cls]["years"] if y["year"] == year)

    last = am["parties"]["last_year"]
    series = texts.get("eu-series-table", "").replace("\u00a0", " ")
    bad: list[str] = []
    for cls in ("parties", "foundations"):
        for y in am[cls]["unpaid_years"]:
            if scaled(yr(cls, y["year"])["ceiling"]) not in series:
                bad.append(f"{cls} {y['year']} ceiling {scaled(yr(cls, y['year'])['ceiling'])!r} missing from the series table")
    n_unpublished = series.count("not published")
    want_unpublished = sum(len(am[c]["unpaid_years"]) for c in ("parties", "foundations"))
    if n_unpublished != want_unpublished:
        bad.append(f"series table prints 'not published' {n_unpublished} times, payload has {want_unpublished} unpublished years")
    checks = [
        ("eu-series-lede", f"through {am['parties']['last_fully_paid_year']}", "parties paid through"),
        ("eu-series-lede", f"through {am['foundations']['last_fully_paid_year']}", "foundations paid through"),
        ("eu-series-lede", f"{am['parties']['unpaid_years'][-1]['year']} carry a ceiling and no payment", "unpaid years named"),
        ("eu-series-note", scaled(am["parties"]["cumulative_ceiling"]), "cumulative party ceiling"),
        ("eu-series-note", scaled(am["parties"]["cumulative_paid"]), "cumulative party payment"),
        ("eu-edge-lede", f"{d['edge']['settled']} settled and {d['edge']['interim']} interim", "settled and interim rows counted apart"),
        # The year total is the settled rows only. A year with no settled row is an absence and must say so.
        ("eu-edge-table", (lambda settled: scaled(settled) if settled else "not published")(
            sum(r["paid"] for r in d["edge"]["parties"] if r["paid"] not in (None, 0))), "sum of the settled rows, or absence"),
        ("eu-edge-table", f"interim, first part", "interim rows named as interim"),
        ("eu-nl-lede", f"{d['nl']['corpus']['netherlands_records']:,}", "Dutch record count"),
        ("eu-nl-lede", scaled(d["nl"]["corpus"]["contracted_eur_deduplicated_by_commitment"]), "Dutch contracted amount"),
        ("eu-nl-lede", str(d["institute_grade"]["targets"]), "institute count"),
    ]
    for tid, want, what in checks:
        if want not in texts.get(tid, "").replace("\u00a0", " "):
            bad.append(f"{what}: expected {want!r} in #{tid}")
    # Absence must render as absence. A Payment cell that prints a bare zero is the failure the page audit found, and
    # the figures above cannot see it because a zero and an absence both come out of the payload as "nothing to add".
    edge_text = texts.get("eu-edge-table", "").replace("\u00a0", " ")
    n_na = edge_text.count("not published")
    if n_na != d["edge"]["unpublished"]:
        bad.append(f"edge table prints 'not published' {n_na} times, payload has {d['edge']['unpublished']} blank rows")
    if re.search(r"\u20ac ?0(?!\d)", edge_text) and "first part" not in edge_text:
        bad.append("edge table prints a bare zero where a payment would sit")
    chain = texts.get("eu-chain-table", "")
    reached = len(re.findall(r"(?<!not )reached", chain))
    reached = chain.count(">reached<") + sum(1 for m in re.findall(r"(?:^|\s)(reached)(?=\s|$)", chain.replace("not reached", "")))
    if reached != sum(1 for r in d["chain"] if r["status"] == "reached"):
        bad.append("chain table marks a different number of rungs reached than the payload")
    if texts.get("eu-targets-table", "").count("not found") != d["institute_grade"]["targets"]:
        bad.append("institute table does not list every institute as not found")
    if bad:
        print("FAIL  rendered European figures disagree with the payload")
        for b in bad:
            print("   ", b)
        return 1
    print(f"PASS  {len(checks) + 4} rendered European statements match the payload")
    return 0


EUTEXT_LOG = (
    "Object.keys(__byId).forEach(function(id){ var h = __byId[id].innerHTML || ''; "
    "if (h) { console.log('EUTEXT ' + id + ' ' + h.replace(/<[^>]*>/g, ' ').replace(/\\s+/g, ' ').trim()); } });\n"
)


def check_page(page: pathlib.Path, payload_id: str, node: str) -> int:
    page_text = page.read_text(encoding="utf-8", errors="replace")
    payload, app, state, eu = extract(page_text, page)
    if not app:
        print(f"could not extract the app script from {page.name}", file=sys.stderr)
        return 2
    own = {"data": payload, "state-data": state, "eu-data": eu}[payload_id]
    if not own:
        print(f"FAIL  {page.name} draws its ledger but carries no #{payload_id} payload")
        return 1
    try:
        json.loads(own)
    except json.JSONDecodeError as e:
        print(f"FAIL  {page.name}: embedded #{payload_id} payload is not valid JSON: {e}")
        return 1
    prov = ""
    mp = re.search(r'<script[^>]*id="prov-data"[^>]*>(.*?)</script>', page_text, re.S)
    if mp:
        prov = mp.group(1)
        try:
            json.loads(prov)
        except json.JSONDecodeError as e:
            print(f"FAIL  {page.name}: provenance payload is not valid JSON: {e}")
            return 1
    else:
        print(f"FAIL  {page.name} has no #prov-data block, so its provenance section cannot draw")
        return 1

    ids = re.findall(r'\sid="([^"]+)"', page_text)
    dupes = sorted({i for i in ids if ids.count(i) > 1})
    if dupes:
        print(f"FAIL  duplicate element ids in {page.name}: {', '.join(dupes)}")
        print("       getElementById returns the first match, so the second element silently never renders")
        return 1

    timing = ""
    mt = re.search(r'<script[^>]*id="timing-data"[^>]*>(.*?)</script>', page_text, re.S)
    if mt:
        timing = mt.group(1)
        json.loads(timing)

    # The page's own promise: every tablewrap it declares must hold content once the payload is in.
    wraps = [t for t in re.findall(r"<div[^>]*>", page_text) if "tablewrap" in t]
    wrap_ids = [re.search(r'id="([^"]+)"', t).group(1) for t in wraps if re.search(r'id="([^"]+)"', t)]
    want = json.dumps(wrap_ids)
    harness = (
        "globalThis.__PAYLOAD__ = " + json.dumps(payload) + ";\n"
        + "globalThis.__STATE__ = " + json.dumps(state) + ";\n"
        + "globalThis.__PROV__ = " + json.dumps(prov) + ";\n"
        + "globalThis.__TIMING__ = " + json.dumps(timing) + ";\n"
        + "globalThis.__EU__ = " + json.dumps(eu) + ";\n"
        + PRELUDE
        + "\ntry {\n" + app
        + "\nvar __want = " + want + ";\n"
        + "var __empty = __want.filter(function(id){ var e = __byId[id]; return !e || !e.innerHTML || e.innerHTML.length < 40; });\n"
        + "if (__empty.length) { throw new Error('tables declared in the markup rendered nothing: ' + __empty.join(', ')); }\n"
        # A figure printed to seven digits invites the reader to divide by a thousand. Money is scaled (k/m/bn/tn) and
        # the exact euro amount lives in the tooltip, so a bare long integer in a cell is a formatting failure.
        + "var __money = " + json.dumps(MONEY_TABLES) + ";\n"
        + "var __bare = [];\n"
        + "__want.forEach(function(id){\n"
        + "  var html = (__byId[id] && __byId[id].innerHTML) || '';\n"
        # Only the tables that hold money. An eight-digit KvK number is an identifier: a rule that reads it as an
        # unformatted amount fails on a correct page, and a currency sign is not a reliable proxy because a money
        # table and an identifier table both carry one.
        + "  if (__money.indexOf(id) < 0) { return; }\n"
        # Thousands separators are the whole point: 401,303,575 has no run of seven digits, so a check that looks for
        # a long digit run misses every figure it exists to catch. Separators come out first.
        + "  var stripped = html.replace(/title=\"[^\"]*\"/g, '').replace(/<[^>]*>/g, ' ')"
        + ".replace(/[,\\u00a0\\u202f]/g, '');\n"
        + "  var m = stripped.match(/(?:^|[^\\d.,])(\\d{7,})(?![\\d])/g);\n"
        + "  if (m) { __bare.push(id + ' [' + m.slice(0,3).join(',') + ']'); }\n"
        + "});\n"
        + "if (__bare.length) { throw new Error('unscaled figure with seven or more digits: ' + __bare.join(' | ')); }\n"
        # The rendered text is emitted so the caller can bind it to the payload. A gate that only proves "something
        # drew" cannot see that a share was rounded from 0,97% to 1%.
        + "__money.forEach(function(id){\n"
        + "  var h = (__byId[id] && __byId[id].innerHTML) || '';\n"
        + "  var txt = h.replace(/<[^>]*>/g, ' ').replace(/\\s+/g, ' ').trim();\n"
        + "  console.log('MONEYTEXT ' + id + ' ' + txt);\n"
        + "});\n"
        + (EUTEXT_LOG if payload_id == "eu-data" else "")
        + "console.log('EXECUTED_CLEAN');\n}"
        + " catch (e) { console.error('THREW: ' + (e && e.stack ? e.stack.split('\\n').slice(0,4).join('\\n') : e)); "
        + "process.exitCode = 1; }\n"
    )
    import tempfile
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = pathlib.Path(tmpdir) / "_page_check.js"
        tmp.write_text(harness, encoding="utf-8")
        r = subprocess.run([node, str(tmp)], capture_output=True, text=True, timeout=120)
    out = (r.stdout or "") + (r.stderr or "")
    if "EXECUTED_CLEAN" in r.stdout and r.returncode == 0:
        print(f"PASS  {page.name}: {len(wrap_ids)} declared tables drawn")
        if page.name == "state.html":
            rc = bind_state_text(r.stdout)
            if rc != 0:
                return rc
        if page.name == "eu.html":
            rc = bind_eu_text(r.stdout)
            if rc != 0:
                return rc
        return 0
    print(f"FAIL  {page.name}: page script threw or a declared table stayed empty")
    for line in out.strip().splitlines()[:14]:
        print("   ", line)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
