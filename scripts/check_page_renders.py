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
const __eu = globalThis.__EU__ || '';
const __prov = globalThis.__PROV__ || '';
const __timing = globalThis.__TIMING__ || '';
const __byId = {
  data: Object.assign(__el('data'), { textContent: __payload }),
  'state-data': Object.assign(__el('state-data'), { textContent: __state }),
  'eu-data': Object.assign(__el('eu-data'), { textContent: __eu }),
  'prov-data': Object.assign(__el('prov-data'), { textContent: __prov }),
  'timing-data': Object.assign(__el('timing-data'), { textContent: __timing }),
};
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


def extract(html: str, page: pathlib.Path | None = None) -> tuple[str, str, str]:
    """Return (payload_json, app_script).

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
    return payload, "\n".join(parts), state


PAGES = [("index.html", "data"), ("state.html", "state-data"), ("eu.html", "eu-data")]

# Tables whose cells are amounts. Everything else may carry identifiers (KvK, dossier numbers) and is not held to the
# scale rule.
MONEY_TABLES = [
    "st-spend-table", "st-chapter-table", "st-join-table", "st-outside-table", "budget-table",
    "eu-bud-table", "eu-ms-table", "eu-p-table", "eu-p-donors-top-table", "eu-p-donations-table",
    "eu-tt-aff-table", "eu-tt-found-table", "eu-tt-reg-table", "eu-lob-spenders-table",
    "eu-lob-consult-table", "eu-f-dg-table", "eu-f-prog-table", "eu-f-ben-table", "eu-f-countries-table",
]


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
        arg = sys.argv[1]
        bid = "data" if "index" in arg else ("eu-data" if "eu" in arg else "state-data")
        wanted = [(arg, bid)]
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


def bind_index_text(stdout: str, bud: list) -> int:
    """Bind the chapter VII table's rendered cells to the payload, row by row.

    Absence must print as 'absent' exactly where the register publishes no rows of that class, and a genuine zero
    (2017: every recipient anonymised) must survive as a zero. The rendered row is found by its year token so the
    check reads the page a reader sees.
    """
    texts: dict[str, str] = {}
    for line in stdout.splitlines():
        if line.startswith("MONEYTEXT "):
            _, tid, txt = line.split(" ", 2)
            texts[tid] = txt
    cells = texts.get("budget-table", "").replace("\u00a0", " ")
    if not cells:
        print("FAIL  index.html: budget-table rendered no text to bind")
        return 1
    fails_here = []
    n_absent = 0
    for r in bud:
        m = re.search(rf"(?<![\d]){r['jaar']} ([^ ]+) ([^ ]+) ([^ ]+) ([^ ]+) ([^ ]+) ", cells)
        if not m:
            fails_here.append(f"row {r['jaar']} not found in the rendered table")
            continue
        got = list(m.groups())
        for i, (field, rows_field) in enumerate([("named_k", "named_rows"), ("anon_k", "anon_rows")]):
            v, want_absent = r[field], r[rows_field] == 0
            cell = got[2 + i]
            if want_absent:
                n_absent += 1
                if cell != "absent":
                    fails_here.append(f"{r['jaar']} {field}: register publishes no rows, page prints {cell!r}")
            elif v == 0 and cell == "absent":
                fails_here.append(f"{r['jaar']} {field}: a measured zero was rendered as absent")
            elif v != 0 and cell != "absent":
                shown = int(cell.replace(",", "").replace("€", "").replace("k", ""))
                if shown != v:
                    fails_here.append(f"{r['jaar']} {field}: page prints {cell!r}, payload holds {v}")
    if cells.count("absent") != n_absent:
        fails_here.append(f"page prints 'absent' {cells.count('absent')} times, payload carries {n_absent}")
    if fails_here:
        print("FAIL  index.html budget table: " + "; ".join(fails_here[:3]))
        return 1
    print(f"PASS  index.html: the budget table's {n_absent} absent components render as absent, its genuine zeros survive")
    return 0


def check_page(page: pathlib.Path, payload_id: str, node: str) -> int:
    page_text = page.read_text(encoding="utf-8", errors="replace")
    payload, app, state = extract(page_text, page)
    if not app:
        print(f"could not extract the app script from {page.name}", file=sys.stderr)
        return 2
    me = re.search(r'<script[^>]*id="eu-data"[^>]*>(.*?)</script>', page_text, re.S)
    eu_data = me.group(1) if me else ""
    own = payload if payload_id == "data" else (eu_data if payload_id == "eu-data" else state)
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

    if payload_id == "data":
        # The chapter VII table: absence is carried as null in the payload and rendered as 'absent', never as EUR 0.
        # This is checked by shape, not by a year list, because the year list is how the defect survived one audit.
        bud = json.loads(payload)["budget"]
        n_absent = sum(1 for r in bud if r["named_k"] is None or r["anon_k"] is None)
        if any((r["named_k"] is None) != (r["named_rows"] == 0) or (r["anon_k"] is None) != (r["anon_rows"] == 0)
               for r in bud):
            print(f"FAIL  {page.name}: a budget row's null does not match its published row count")
            return 1

    if payload_id == "eu-data":
        # Absence is not zero, and an interim first part is neither. Both are checked in the payload the page renders
        # from, because a chart bar and a tooltip both start there.
        ep = json.loads(eu_data)["parties"]
        absent_as_zero = [y["year"] for y in ep["parties_by_year"]
                          if y["paid_entities"] == 0 and y["final_paid_eur"] is not None]
        if absent_as_zero:
            print(f"FAIL  {page.name}: years with no published payment carry a payment total: {absent_as_zero}")
            return 1
        s23 = ep["summary"]
        if s23.get("parties_2023_interim_count") != 5 or s23.get("parties_2023_settled_count") != 5:
            print(f"FAIL  {page.name}: 2023 party rows are not split into 5 settled and 5 interim: "
                  f"{s23.get('parties_2023_settled_count')} / {s23.get('parties_2023_interim_count')}")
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
        + "globalThis.__EU__ = " + json.dumps(eu_data) + ";\n"
        + "globalThis.__PROV__ = " + json.dumps(prov) + ";\n"
        + "globalThis.__TIMING__ = " + json.dumps(timing) + ";\n"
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
        if page.name == "index.html":
            rc = bind_index_text(r.stdout, json.loads(payload)["budget"])
            if rc != 0:
                return rc
        return 0
    print(f"FAIL  {page.name}: page script threw or a declared table stayed empty")
    for line in out.strip().splitlines()[:14]:
        print("   ", line)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
