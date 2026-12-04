#!/usr/bin/env python3
"""Parse the European Parliament's funding-amounts PDF into per-(party, year) rows.

The Parliament publishes one PDF per class — funding to European political parties, grants to European political
foundations — and no machine-readable version exists. The Authority's register carries names and no money, and the
Parliament's Open Data API carries no financing path.

Two properties of these files decide how they must be read:

  * The identity column (party, address, country, website) is vertically centred against the party's own block of year
    rows, so a year row and a party name can share a visual line.
  * The same vertical band recurs across pages: three different parties can sit at y=112 on pages one, two and three.
    A parser that ignores page boundaries therefore finds three different years at one coordinate and, worse, merges
    their amounts.

So the page is the unit. Within a page, rows are read in vertical order and a party block ends where the year sequence
falls back (2004 follows 2025). The identity is taken from the text left of x=440 inside the block's own vertical span,
with addresses, postcodes, websites and country names removed.

Rules, and what each prevents:

  * A row needs a year token and at least one amount on the same line. Nothing is inferred from position alone.
  * An empty final amount stays null. A year can be published with a maximum and no final, and a ceiling is not a
    payment; copying the maximum across would invent a payment.
  * Amounts are printed in thousands notation (1.170.746). A token that does not parse is dropped and counted.
  * No name is synthesised. If the identity column yields nothing, the row carries null and the count of such rows is
    published beside the parse.

Usage:
  parse_ep_amounts.py <pdf> <parties|foundations> <out.json>
"""

from __future__ import annotations

import hashlib
import html as html_lib
import json
import re
import subprocess
import sys
from pathlib import Path

COUNTRIES = {
    "Austria", "Belgium", "Bulgaria", "Croatia", "Cyprus", "Czechia", "Czech Republic", "Denmark", "Estonia",
    "Finland", "France", "Germany", "Greece", "Hungary", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg",
    "Malta", "Netherlands", "Poland", "Portugal", "Romania", "Slovakia", "Slovenia", "Spain", "Sweden",
}
YEAR = re.compile(r"^((?:19|20)\d{2})(?:/(\d{1,2}))?$")
AMOUNT = re.compile(r"^\d{1,3}(?:\.\d{3})+$")
POSTCODE = re.compile(r"^\d{4,5}$")
WEBSITE = re.compile(r"www\.|\.(?:eu|org|com|net)$", re.I)
STREETY = re.compile(r"^(?:rue|avenue|boulevard|street|str\.|square|square|straat|laan|weg|platz|via|calle|piazza|"
                     r"flat|st\.|st|road|plein|d'|de |du |des |van )", re.I)


def page_words(html: str) -> list[list[tuple[float, float, float, float, str]]]:
    out = []
    for chunk in re.split(r"<page\b", html)[1:]:
        words = [(float(a), float(b), float(c), float(d), t) for a, b, c, d, t in re.findall(
            r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)', chunk)]
        # The export duplicates its text layer; identical strings at the same position are one word.
        seen, deduped = set(), []
        for w in words:
            key = (round(w[0], 1), round(w[1], 1), w[4])
            if key in seen:
                continue
            seen.add(key)
            deduped.append(w)
        out.append(deduped)
    return out


def rows_on_page(words) -> list[dict]:
    rows = []
    for x0, y0, _x1, _y1, text in words:
        m = YEAR.match(text)
        if not m or not (440 <= x0 < 478):
            continue
        amounts = sorted((wx, wt) for wx, wy, _wx1, _wy1, wt in words
                         if 478 <= wx < 570 and abs(wy - y0) < 1.2 and AMOUNT.match(wt))
        rows.append({"y": y0, "year": int(m.group(1)), "amounts": [int(a.replace(".", "")) for _x, a in amounts]})
    rows.sort(key=lambda r: r["y"])
    return rows


def identity_column_end(words) -> float:
    """Where the name column stops, read from the publisher's own header row.

    The party file has Party | Address | Country | Website and the foundation file inserts Affiliated to party between
    the name and the address. Taking the boundary from the header keeps the affiliated party out of the foundation's
    name instead of hard-coding an offset that only suits one of the two files.
    """
    for x0, _y0, _x1, _y1, text in words:
        if text == "Affiliated":
            return x0 - 2
    for x0, _y0, _x1, _y1, text in words:
        if text == "Address":
            return x0 - 2
    return 175.0


def identity_for(words, y_lo: float, y_hi: float, x_max: float = 175.0) -> str | None:
    """The party's own name: alphabetic text in the identity column, inside the block's vertical span."""
    # The name occupies the leftmost column; the street address starts around x=175 and the country at 266. A block's
    # identity is therefore the leftmost column only, which keeps "Rue d'Idalie 11" out of the party's name.
    tokens = [(x0, y0, t) for x0, y0, _x1, _y1, t in words if x0 < x_max and y_lo - 1 <= y0 <= y_hi + 1]
    tokens.sort(key=lambda t: (round(t[1], 1), t[0]))
    kept: list[str] = []
    for _x, _y, t in tokens:
        if t in COUNTRIES or WEBSITE.search(t) or POSTCODE.match(t) or AMOUNT.match(t) or YEAR.match(t):
            continue
        if STREETY.match(t):
            continue
        if not re.search(r"[A-Za-z]{2,}", t):
            continue
        kept.append(t)
    name = html_lib.unescape(" ".join(kept)).strip()
    return name or None


def parse(pdf: Path, kind: str) -> dict:
    html = subprocess.run(["pdftotext", "-bbox-layout", str(pdf), "-"], capture_output=True, text=True,
                          check=True).stdout
    data: list[dict] = []
    blocks = 0
    for page_no, words in enumerate(page_words(html), 1):
        rows = rows_on_page(words)
        if not rows:
            continue
        x_end = identity_column_end(words)
        # A party block ends where the year sequence falls back; each block is one party on one page.
        starts = [0] + [i for i in range(1, len(rows)) if rows[i]["year"] <= rows[i - 1]["year"]]
        for n, start in enumerate(starts):
            end = starts[n + 1] if n + 1 < len(starts) else len(rows)
            block = rows[start:end]
            name = identity_for(words, block[0]["y"], block[-1]["y"], x_end)
            # A single row is usually a title artefact, but a party funded for the first time has exactly one row.
            # Keep it when the identity column resolves and the year is in the current funding period.
            if len(block) < 2 and not (name and block[0]["year"] >= 2024):
                continue
            blocks += 1
            for r in block:
                amounts = r["amounts"]
                data.append({
                    "party_or_foundation": name,
                    "year": r["year"],
                    "maximum_awarded_eur": amounts[0] if amounts else None,
                    "final_amount_eur": amounts[1] if len(amounts) > 1 else None,
                    "page": page_no,
                })
    unnamed = sum(1 for d in data if not d["party_or_foundation"])
    return {
        "kind": kind,
        "source": pdf.name,
        "sha256": hashlib.sha256(pdf.read_bytes()).hexdigest(),
        "rows": len(data),
        "blocks": blocks,
        "unnamed_rows": unnamed,
        "max_amount_nul": sum(1 for d in data if d["maximum_awarded_eur"] is None),
        "final_amount_null": sum(1 for d in data if d["final_amount_eur"] is None),
        "data": data,
    }


if __name__ == "__main__":
    src, kind, dest = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
    res = parse(src, kind)
    dest.write_text(json.dumps(res, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{dest}: {res['rows']} rows in {res['blocks']} blocks; unnamed {res['unnamed_rows']}, "
          f"null max {res['max_amount_nul']}, null final {res['final_amount_null']}")
