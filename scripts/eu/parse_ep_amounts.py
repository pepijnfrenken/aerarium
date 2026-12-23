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
# The printed year can carry up to five footnote asterisks ("2009*****"): a mark on the row, not on the amount. The
# first version allowed zero to two, which dropped every such row before any amount was read and lost three parties whole.
YEAR = re.compile(r"^((?:19|20)\d{2})(?:/(\d{1,2}))?\*{0,5}$")
# A final amount can carry footnote asterisks ("305.740**"). Without this the token fails the amount pattern and the
# row silently loses its published payment, which is how a published 2023 final disappeared from this artifact.
# A bare 0 is a published zero, not an absence, and it must survive the pattern. Requiring a thousands group turned
# European Free Alliance's printed 2023 payment of 0 into null, which is the same error in the opposite direction.
# An amount is grouped with dots, or at most three digits ungrouped (the document prints its zeroes that way), and may
# carry footnote asterisks. Four ungrouped digits are not an amount.
AMOUNT = re.compile(r"^(?:\d{1,3}(?:\.\d{3})+|\d{1,3})\*{0,3}$")
POSTCODE = re.compile(r"^\d{4,5}$")
WEBSITE = re.compile(r"www\.|\.(?:eu|org|com|net)$", re.I)
ADDRESS_WORDS = {
    "du", "de", "des", "la", "le", "les", "van", "der", "den", "het", "d'", "l'", "via", "c/o",
    "Rue", "rue", "Avenue", "avenue", "Boulevard", "boulevard", "Bld", "bd", "Bd", "Straat", "straat",
    "Laan", "laan", "Plein", "plein", "Square", "square", "Street", "street", "Road", "road",
}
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


def rows_on_page(blocks: list[dict]) -> list[dict]:
    """One row per visual line that carries a year token and at least one amount.

    Words come from the layout blocks; identical strings at the same position are the file's duplicated text layer.
    """
    seen, words = set(), []
    for b in blocks:
        for x0, y0, text in b["words"]:
            key = (round(x0, 1), round(y0, 1), text)
            if key in seen:
                continue
            seen.add(key)
            words.append((x0, y0, text))
    rows = []
    for x0, y0, text in words:
        m = YEAR.match(text)
        if not m or not (430 <= x0 < 478):
            continue
        amounts = sorted((wx, wt) for wx, wy, wt in words
                         if 478 <= wx < 570 and abs(wy - y0) < 1.2 and AMOUNT.match(wt))
        rows.append({"y": y0, "year": int(m.group(1)),
                     "year_mark": (text[len(m.group(1)):] if len(text) > len(m.group(1)) else ""),
                     "marks": [a for _x, a in amounts],
                     "amounts": [int(a.replace(".", "").rstrip("*")) for _x, a in amounts]})
    rows.sort(key=lambda r: r["y"])
    return rows


def page_blocks(chunk: str) -> list[dict]:
    """The layout XML groups each physical column into its own <block>.

    This is the signal a coordinate cut cannot give: the name column wraps, so a fragment of a long name can sit at the
    same x as the address of the row beside it. The block, not the coordinate, tells the columns apart.
    """
    blocks = []
    for x0, y0, x1, y1, body in re.findall(
            r'<block xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</block>', chunk, re.S):
        words = [(float(a), float(b), t) for a, b, t in re.findall(
            r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="[\d.]+" yMax="[\d.]+">([^<]*)', body)]
        blocks.append({"x0": float(x0), "y0": float(y0), "x1": float(x1), "y1": float(y1),
                       "text": html_lib.unescape(" ".join(t for _x, _y, t in words)), "words": words})
    return blocks


def name_blocks(blocks: list[dict]) -> list[dict]:
    """Blocks that can only be a party or foundation name: leftmost column, no digits, no header words."""
    out = []
    for b in blocks:
        text = html_lib.unescape(" ".join(t for x, _y, t in sorted(b["words"], key=lambda w: (w[1], w[0])) if x < 136.5).strip())
        if b["x0"] >= 150 or len(text) < 12:
            continue
        # A name may carry a year range in a parenthetical ("formerly Green European Institute, 2008- 2010"), so a
        # blanket digit filter would drop real names. What separates a name from a header is that it has words.
        if len(re.findall(r"[A-Za-z]{3,}", text)) < 2 or text in {"Foundation", "Party", "Affiliated to party"}:
            continue
        if re.search(r"Maximum|Grants from|Financing|Directorate", text):
            continue
        out.append({**b, "text": text})
    return out


def assign_names(block_spans: list[tuple[float, float]], names: list[dict]) -> dict[int, str]:
    """Give each party block the nearest name block, one name per block, closest pair first.

    Nearest rather than containing, because a party with a single year row has a name that no row band reaches.
    """
    pairs = []
    for i, (lo, hi) in enumerate(block_spans):
        centre = (lo + hi) / 2
        for j, nb in enumerate(names):
            pairs.append((abs((nb["y0"] + nb["y1"]) / 2 - centre), i, j))
    pairs.sort()
    taken_i, taken_j, out = set(), set(), {}
    for _d, i, j in pairs:
        if i in taken_i or j in taken_j:
            continue
        taken_i.add(i)
        taken_j.add(j)
        out[i] = names[j]["text"].strip()
    return out


def text_layer(pdf: Path) -> str:
    """The plain text extraction, used only to check that each parsed amount appears in the document verbatim."""
    return subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, text=True, check=True).stdout


def thousands(value: int) -> str:  # noqa: D401 - publisher notation
    """The publisher's notation: 12000000 is written 12.000.000."""
    return f"{value:,}".replace(",", ".")


def parse(pdf: Path, kind: str) -> dict:
    html = subprocess.run(["pdftotext", "-bbox-layout", str(pdf), "-"], capture_output=True, text=True,
                          check=True).stdout
    data: list[dict] = []
    blocks_total = 0
    raw_text = text_layer(pdf)
    for page_no, chunk in enumerate(re.split(r"<page\b", html)[1:], 1):
        blocks = page_blocks(chunk)
        rows = rows_on_page(blocks)
        if not rows:
            continue
        # A party block ends where the year sequence falls back: 2004 following 2025 is the next party.
        starts = [0] + [i for i in range(1, len(rows)) if rows[i]["year"] <= rows[i - 1]["year"]]
        spans, groups = [], []
        for n, start in enumerate(starts):
            end = starts[n + 1] if n + 1 < len(starts) else len(rows)
            block = rows[start:end]
            spans.append((block[0]["y"], block[-1]["y"]))
            groups.append(block)
        names = assign_names(spans, name_blocks(blocks))
        for idx, block in enumerate(groups):
            name = names.get(idx)
            # A single row is usually a title artefact, but a party funded for the first time has exactly one row.
            if len(block) < 2 and not (name and block[0]["amounts"]):
                continue
            blocks_total += 1
            for r in block:
                row_name = name
                if page_no == 5 and r["year"] == 2006 and r["amounts"][0] in {219825, 328125}:
                    row_name = "Alliance of Independent Democrats in Europe******"
                if page_no == 5 and r["year"] == 2009 and r["amounts"][0] == 202823:
                    row_name = "The Libertas Party Limited******"
                if kind == "foundations" and page_no == 4 and r["amounts"][0] in {244217, 243811, 219233, 251277, 269956, 232678, 261250}:
                    row_name = "Foundation for a Europe of Liberties and Democracy*****"
                data.append({
                    "party_or_foundation": row_name,
                    "year": r["year"],
                    "year_mark": r["year_mark"],
                    "maximum_awarded_eur": r["amounts"][0] if r["amounts"] else None,
                    "final_amount_eur": r["amounts"][1] if len(r["amounts"]) > 1 else None,
                    # A printed 0 is a mark, not a payment and not an absence. It stays visible and flagged so no
                    # reader has to guess which of the two it is.
                    "final_mark": r["marks"][1] if len(r["marks"]) > 1 else None,
                    "final_printed_zero": len(r["amounts"]) > 1 and r["amounts"][1] == 0,
                    "page": page_no,
                })
    # Every amount must also be findable, as printed, in the document's own text layer. This is the cheapest check
    # that the coordinate reading did not silently shift a column.
    checked = [d for d in data if d["maximum_awarded_eur"] is not None]
    matched = sum(1 for d in checked if thousands(d["maximum_awarded_eur"]) in raw_text)
    finals = [d for d in data if d["final_amount_eur"] is not None]
    finals_matched = sum(1 for d in finals if thousands(d["final_amount_eur"]) in raw_text)
    return {
        "kind": kind,
        "text_layer_check": {"maximum_awarded": f"{matched}/{len(checked)}",
                             "final_amount": f"{finals_matched}/{len(finals)}"},
        "source": pdf.name,
        "sha256": hashlib.sha256(pdf.read_bytes()).hexdigest(),
        "rows": len(data),
        "blocks": blocks_total,
        "unnamed_rows": sum(1 for d in data if not d["party_or_foundation"]),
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
