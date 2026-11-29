#!/usr/bin/env python3
"""Embed the exported payloads into the two pages under out/.

The site is two pages, one ledger each, and both are self-contained by design (no fetch, works from file://), so
every data block is a copy of a JSON artifact. Any change to an export has to be written into its page, or that page
silently keeps showing yesterday's numbers.

  out/index.html   parties and gifts      #data        out/view-data.json
                                          #prov-data   out/provenance.json
  out/state.html   the Rijk               #state-data  out/state-data.json
                                          #prov-data   out/provenance.json

The payload ids are not interchangeable with section ids: `state-data`, not `state`, because the state page also has
`<section id="state">`, and when the two shared an id getElementById returned the section, whose textContent is markup,
so the section rendered nothing while the Python side saw a perfect payload.

Each page carries only its own ledger. That is the point of the split: a party page that also embedded the state
payload was a party page whose byte weight was mostly a document it never rendered.

The blocks are created by the markup and filled here. A missing block is an error, never an insertion: a build that
quietly invents document structure is a build whose output nobody reviewed.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
OUT = REPO / "out"

PAGES: dict[str, list[tuple[str, str]]] = {
    "index.html": [("data", "view-data.json"), ("prov-data", "provenance.json")],
    "state.html": [("state-data", "state-data.json"), ("prov-data", "provenance.json")],
}


def block_re(bid: str) -> re.Pattern:
    return re.compile(r'(<script[^>]*id="' + re.escape(bid) + r'"[^>]*>)(.*?)(</script>)', re.S)


def encode(obj) -> str:
    # `</` inside JSON would close the script element early, so it is escaped.
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def main() -> int:
    failures: list[str] = []
    report: dict[str, list[str]] = {}

    for page_name, blocks in PAGES.items():
        path = OUT / page_name
        if not path.exists():
            print(f"FAIL: {page_name} is missing", file=sys.stderr)
            return 1
        page = path.read_text(encoding="utf-8")
        before = len(page)
        lines: list[str] = []

        for bid, filename in blocks:
            artifact = OUT / filename
            if not artifact.exists():
                print(f"FAIL: {filename} is missing; refusing to embed a partial page", file=sys.stderr)
                return 1
            data = json.loads(artifact.read_text(encoding="utf-8"))
            payload = encode(data)
            rx = block_re(bid)
            m = rx.search(page)
            if not m:
                print(f'FAIL: {page_name} has no <script id="{bid}"> block', file=sys.stderr)
                return 1
            old_len = len(m.group(2))
            page = page[: m.start(2)] + payload + page[m.end(2):]

            check = rx.search(page)
            if not check:
                print(f"FAIL: block {bid} vanished during the rewrite of {page_name}", file=sys.stderr)
                return 1
            if json.loads(check.group(2)) != data:
                print(f"FAIL: roundtrip mismatch in {page_name} block {bid}", file=sys.stderr)
                return 1
            lines.append(f"  {bid}: {old_len:,} -> {len(payload):,} chars")

        path.write_text(page, encoding="utf-8")
        report[page_name] = lines + [f"  page: {before:,} -> {len(page):,} bytes"]

        # One page must not carry the other page's ledger: that is the regression the split exists to prevent.
        other = "state-data" if page_name == "index.html" else "data"
        if block_re(other).search(page):
            failures.append(f"{page_name} still embeds the {other} block")

    for name, lines in report.items():
        print(f"embedded payloads into {name}:")
        print("\n".join(lines))

    idx = (OUT / "index.html").read_text(encoding="utf-8")
    _vm = block_re("data").search(idx)
    assert _vm, "index.html lost its data block"
    view = json.loads(_vm.group(2))
    print(f"party page: parties={len(view['subsidy']['parties'])} donors={len(view['gifts']['donors'])} "
          f"cross={len(view['gifts']['cross_party'])} budget={len(view['budget'])} nfrp={len(view['nfrp'])} "
          f"rules={len(view['meta']['rules'])}")
    st = (OUT / "state.html").read_text(encoding="utf-8")
    _sm = block_re("state-data").search(st)
    assert _sm, "state.html lost its state-data block"
    state = json.loads(_sm.group(2))
    print(f"state page: sources={len(state.get('sources', []))} year={state.get('year')} "
          f"sections={len(re.findall(r'<section id=', st))}")

    if failures:
        for f in failures:
            print("FAIL:", f, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
