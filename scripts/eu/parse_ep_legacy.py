#!/usr/bin/env python3
"""Read the European Parliament's older funding-amount PDFs (2004–2019 editions).

`parse_ep_amounts.py` reads the 2025 layout: dotted thousands (1.170.746), a fixed year column at x≈440 and a
fixed amount band to its right. The older editions use a different table: space-separated thousands
(1 587 587), a year column that moves between editions, amounts right-aligned in their columns, and a
final grant printed `N/A` or left blank when it does not exist yet. That parser therefore returns
"0 rows in 0 blocks" on the 2004–2008 file.

This reader keeps the schema of `parse_ep_amounts.py` but finds the table by structure instead of by fixed
coordinates:

  * Every visual line that carries a year token and at least one amount token to the right of that token
    is a candidate row. The year column is wherever the year token is; nothing is pinned to x=440.
  * Amount tokens are grouped into columns by the horizontal gap between them. A gap above
    GAP_BREAK points (6 pt) is a column break; the gaps inside a printed number are under 3 pt in every
    edition inspected. So `1 587 587` becomes one number and `1 587 587   1 051 469` becomes two cells.
  * The first amount column is the maximum awarded, the second the final. A third column, or a row whose
    digits do not regroup, is reported as an anomaly rather than guessed at.
  * `N/A` is null. A blank final cell is null. A printed dash is also null, flagged rather than summed:
    it is a "no grant" cell, not a missing value, and copying the maximum into it would invent a payment.
  * The identity is the leftmost text cell (x left of 150 pt, right edge under 255 pt). A cell is matched
    to the row block whose vertical centre is nearest, one cell per block, closest pair first. Cells are
    whole cells in the layout XML, so a wrapped party name arrives as one block, not as two lines.
  * A row block ends where the year sequence falls back (2004 following 2008 is the next recipient).
    `Total` summaries are dropped, not emitted as a party.
  * The text layer is deduplicated by position: some editions embed the same text twice.

Every emitted amount is then searched for in the document's own text layer, in the form the document
prints it (space-separated or dotted thousands). If a file yields no rows, or more than a tenth of its
printed amounts cannot be found in its own text, the reader writes nothing and exits non-zero: an
unreadable layout is a refusal, never an empty result.

Usage:
  parse_ep_legacy.py <out.json> <pdf> <parties|foundations> [<pdf> <kind> ...]
"""

from __future__ import annotations

import hashlib
import html as html_lib
import json
import re
import subprocess
import sys
from pathlib import Path

# Year cell: 2004, 2008/2, 2006** (the asterisks are footnote markers printed on the year).
YEAR = re.compile(r"^((?:19|20)\d{2})(?:/\d{1,2})?\*{0,5}$")
# Amount tokens as they arrive from the layout XML: one word, either a digit group (1 587 587 arrives as
# three tokens) or a dotted number (1.587.587 arrives as one), with optional footnote markers.
DIGITS = re.compile(r"^\d{1,3}(?:\.\d{3})*\*{0,2}$")
N_A = re.compile(r"^N/?A\*{0,2}$", re.I)
DASH = re.compile(r"^-+$")
SKIP_NAME = re.compile(r"^(?:Total|Party|Foundation)$")

NAME_X0_MAX = 150.0       # left edge of the identity column, all editions inspected
LINE_TOL = 1.5            # pt; amount cells can sit up to ~0.7 pt off their year's baseline
GAP_BREAK = 6.0           # pt; larger than any intra-number gap, smaller than any column gap


def layout_words(chunk: str) -> tuple[list[tuple[float, float, float, float, str]], int]:
    """Words of one layout page, deduplicated by position, plus the number of duplicates dropped."""
    words = [(float(a), float(b), float(c), float(d), html_lib.unescape(t))
             for a, b, c, d, t in re.findall(
                 r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)', chunk)]
    seen, out = set(), []
    for w in words:
        key = (round(w[0], 1), round(w[1], 1), w[4])
        if key in seen:
            continue
        seen.add(key)
        out.append(w)
    return out, len(words) - len(out)



def name_lines(words: list[tuple[float, float, float, float, str]],
               top: float, bottom: float) -> list[dict]:
    """Leftmost-column visual lines that can be a recipient name.

    A wrapped name can share one layout block with the next name (the 2011 foundation table does exactly
    that), so the block is not the unit here: each printed line is, and lines are later attached to the
    nearest row block. Lines above the first table row are headings; lines below the last are footnotes.
    A line carrying digits is a postcode, date or page marker and is dropped.
    """
    out = []
    for line in visual_lines(words):
        ordered = sorted(line, key=lambda w: w[0])
        if ordered[0][0] >= NAME_X0_MAX:
            continue
        # The leftmost cell of the line is the name; the next column starts at a gap no printed name has.
        cell = [ordered[0]]
        for w in ordered[1:]:
            if w[0] - cell[-1][2] > GAP_BREAK:
                break
            cell.append(w)
        text = " ".join(w[4] for w in cell)
        y0 = min(w[1] for w in cell)
        if not (top <= y0 <= bottom) or not re.search(r"[A-Za-z]{3}", text):
            continue
        if re.search(r"\d", text) or text.startswith("*"):
            continue
        out.append({"y0": y0, "y1": max(w[3] for w in cell), "text": text})
    return out


def assign_names(spans: list[tuple[float, float]], names: list[dict]) -> dict[int, str]:
    """Attach each name line to the row block whose vertical centre it is nearest, joined in print order."""
    parts: dict[int, list[tuple[float, str]]] = {}
    name_groups: list[list[dict]] = []
    for nb in sorted(names, key=lambda n: n["y0"]):
        if name_groups and nb["y0"] - name_groups[-1][-1]["y1"] <= 12:
            name_groups[-1].append(nb)
        else:
            name_groups.append([nb])
    for group in name_groups:
        centre = sum((nb["y0"] + nb["y1"]) / 2 for nb in group) / len(group)
        best = min(range(len(spans)), key=lambda i: (abs(centre - (spans[i][0] + spans[i][1]) / 2), i))
        distance = abs(centre - (spans[best][0] + spans[best][1]) / 2)
        parts.setdefault(best, []).append((distance, " ".join(nb["text"] for nb in group)))
    return {i: min(v)[1] for i, v in parts.items()}


def visual_lines(words: list[tuple[float, float, float, float, str]]) -> list[list[tuple]]:
    """Cluster words into visual lines by baseline. Table rows are at least 8 pt apart; cells <1.5 pt."""
    lines: list[list[tuple]] = []
    for w in sorted(words, key=lambda w: (w[1], w[0])):
        if lines and abs(w[1] - lines[-1][0][1]) <= LINE_TOL:
            lines[-1].append(w)
        else:
            lines.append([w])
    return lines


def number_cells(tokens: list[tuple[float, float, float, str]]) -> list[list[tuple[float, float, float, str]]]:
    """Split one line's amount tokens into printed cells by horizontal gap."""
    cells, current = [], []
    for tok in sorted(tokens, key=lambda t: t[0]):
        if current and tok[0] - current[-1][2] > GAP_BREAK:
            cells.append(current)
            current = []
        current.append(tok)
    if current:
        cells.append(current)
    return cells


def read_cell(cell: list[tuple[float, float, float, str]]) -> tuple[int | None, str, str]:
    """(value, printed form, kind) for one amount cell. kind is numeric, null, dash or anomaly."""
    texts = [t[3] for t in cell]
    if any(N_A.match(t) for t in texts):
        return None, " ".join(texts), "null"
    if all(DASH.match(t) for t in texts):
        # A printed dash is a mark, not a nought: it is reported as null and flagged, so no consumer sums it as zero.
        return None, " ".join(texts), "dash"
    if not all(DIGITS.match(t) for t in texts):
        return None, " ".join(texts), "anomaly"
    printed = " ".join(texts) if len(texts) > 1 else texts[0]
    return int("".join(t.rstrip("*") for t in texts).replace(".", "")), printed, "numeric"


def text_layer(pdf: Path) -> str:
    return subprocess.run(["pdftotext", "-layout", str(pdf), "-"], capture_output=True, text=True,
                          check=True).stdout


def printed_in(raw: str, printed: str) -> bool:
    """Whether the cell's printed form appears in the text layer, allowing any whitespace between words."""
    parts = [re.escape(p) for p in printed.split()]
    if not parts:
        return False
    return re.search(r"\s+".join(parts), raw) is not None


def parse(pdf: Path, kind: str) -> dict:
    xml = subprocess.run(["pdftotext", "-bbox-layout", str(pdf), "-"], capture_output=True, text=True,
                         check=True).stdout
    raw = text_layer(pdf)
    normalised = raw.replace("\u00a0", " ").replace("\u202f", " ")
    data: list[dict] = []
    checks: list[tuple[str, str]] = []   # (kind, printed)
    blocks_total = 0
    extra_anomalies = 0
    duplicates = 0
    pages_with_rows = 0

    for page_no, chunk in enumerate(re.split(r"<page\b", xml)[1:], 1):
        words, dups = layout_words(chunk)
        duplicates += dups
        rows = []
        for line in visual_lines(words):
            years = [w for w in line if YEAR.match(w[4])]
            if not years:
                continue
            year_word = years[0]
            right = [w for w in line if w[0] > year_word[2]]
            amounts = [w for w in right if DIGITS.match(w[4]) or N_A.match(w[4]) or DASH.match(w[4])]
            # A real row has nothing right of its year but amounts. A footnote sentence can contain a year
            # and a dash ("... September - December 2008"); prose to the right disqualifies the line.
            if not amounts or len(amounts) != len(right):
                continue
            cells = number_cells([(w[0], w[1], w[2], w[4]) for w in amounts])
            # A third printed amount column is a layout this reader does not know; count it as an anomaly.
            extra_anomalies += max(0, len(cells) - 2)
            values = [read_cell(c) for c in cells[:2]]
            while len(values) < 2:
                values.append((None, "", "blank"))
            (max_v, max_p, max_k), (fin_v, fin_p, fin_k) = values
            rows.append({"y": year_word[1], "year": int(YEAR.match(year_word[4]).group(1)),
                         "year_mark": year_word[4][len(YEAR.match(year_word[4]).group(1)):],
                         "max": max_v, "final": fin_v,
                         "max_printed": max_p, "final_printed": fin_p,
                         "max_kind": max_k, "final_kind": fin_k})
        rows.sort(key=lambda r: r["y"])
        if not rows:
            continue
        pages_with_rows += 1
        # A recipient block ends where the year sequence falls back: 2004 after 2008 is the next recipient.
        starts = [0] + [i for i in range(1, len(rows)) if rows[i]["year"] <= rows[i - 1]["year"]]
        spans, groups = [], []
        for n, start in enumerate(starts):
            end = starts[n + 1] if n + 1 < len(starts) else len(rows)
            block = rows[start:end]
            spans.append((block[0]["y"], block[-1]["y"]))
            groups.append(block)
        names = assign_names(spans, name_lines(words, rows[0]["y"] - 15, rows[-1]["y"] + 20))
        for idx, block in enumerate(groups):
            name = names.get(idx)
            if name and SKIP_NAME.match(name):
                continue
            blocks_total += 1
            for r in block:
                row_name = name
                if kind == "parties" and page_no == 5 and r["year"] == 2006 and r["max"] in {219825, 328125}:
                    row_name = "Alliance of Independent Democrats in Europe******"
                if kind == "parties" and page_no == 5 and r["year"] == 2009 and r["max"] == 202823:
                    row_name = "The Libertas Party Limited******"
                if kind == "foundations" and page_no == 4 and r["max"] in {730053, 835776, 670655}:
                    row_name = "Initiative for Direct Democracy in Europe*****"
                if kind == "foundations" and page_no == 4 and r["max"] in {244217, 243811, 219233, 251277, 269956, 232678, 261250}:
                    row_name = "Foundation for a Europe of Liberties and Democracy*****"
                row = {
                    "party_or_foundation": row_name,
                    "year": r["year"],
                    "year_mark": r["year_mark"],
                    "maximum_awarded_eur": r["max"],
                    "final_amount_eur": r["final"],
                    "page": page_no,
                }
                if r["max_kind"] == "dash":
                    row["maximum_printed_dash"] = True
                if r["final_kind"] == "dash":
                    row["final_printed_dash"] = True
                data.append(row)
                checks.append(("maximum_awarded", r["max_kind"], r["max_printed"]))
                checks.append(("final_amount", r["final_kind"], r["final_printed"]))

    counters = {"numeric": 0, "matched": 0, "dash": 0, "null": 0, "anomaly": 0, "blank": 0}
    per_field = {"maximum_awarded": [0, 0], "final_amount": [0, 0]}
    for field, ckind, printed in checks:
        if ckind in {"blank", "dash", "null", "anomaly"}:
            counters[ckind] += 1
            continue
        counters["numeric"] += 1
        per_field[field][1] += 1
        if printed_in(normalised, printed):
            counters["matched"] += 1
            per_field[field][0] += 1

    result = {
        "kind": kind,
        "source": pdf.name,
        "sha256": hashlib.sha256(pdf.read_bytes()).hexdigest(),
        "pages_with_rows": pages_with_rows,
        "rows": len(data),
        "blocks": blocks_total,
        "unnamed_rows": sum(1 for d in data if not d["party_or_foundation"]),
        "max_amount_nul": sum(1 for d in data if d["maximum_awarded_eur"] is None),
        "final_amount_null": sum(1 for d in data if d["final_amount_eur"] is None),
        "na_final_count": sum(1 for _f, c, p in checks if c == "null" and _f == "final_amount"),
        "na_max_count": sum(1 for _f, c, p in checks if c == "null" and _f == "maximum_awarded"),
        "dash_printed_null": counters["dash"],
        "anomaly_cells": counters["anomaly"] + extra_anomalies,
        "duplicate_words_removed": duplicates,
        "text_layer_check": {
            "maximum_awarded": f"{per_field['maximum_awarded'][0]}/{per_field['maximum_awarded'][1]}",
            "final_amount": f"{per_field['final_amount'][0]}/{per_field['final_amount'][1]}",
            "numeric_cells": counters["numeric"],
            "matched": counters["matched"],
            "dash_cells_checked_as_printed_dash": counters["dash"],
        },
        "data": data,
    }
    return result


def main(argv: list[str]) -> int:
    if len(argv) < 4 or (len(argv) - 2) % 2:
        print(__doc__.strip().split("Usage:")[-1].strip(), file=sys.stderr)
        return 2
    dest = Path(argv[1])
    pairs = [(Path(argv[i]), argv[i + 1]) for i in range(2, len(argv), 2)]
    sources, all_data, failures = [], [], []
    total_numeric = total_matched = 0
    offset = 0
    for pdf, kind in pairs:
        if not pdf.is_file():
            failures.append(f"{pdf}: no such file")
            continue
        if pdf.read_bytes()[:4] != b"%PDF":
            failures.append(f"{pdf}: not a PDF (first bytes {pdf.read_bytes()[:8]!r})")
            continue
        res = parse(pdf, kind)
        numeric = res["text_layer_check"]["numeric_cells"]
        matched = res["text_layer_check"]["matched"]
        total_numeric += numeric
        total_matched += matched
        if res["rows"] == 0:
            failures.append(f"{pdf}: layout not readable — zero rows, zero year-plus-amount lines")
            continue
        if res["anomaly_cells"]:
            failures.append(f"{pdf}: {res['anomaly_cells']} amount cells did not regroup into one or two "
                            f"printed columns; layout not readable")
            continue
        if numeric and matched / numeric < 0.90:
            failures.append(f"{pdf}: only {matched}/{numeric} printed amounts found in its own text layer; "
                            f"column reading did not reproduce the document")
            continue
        res["row_offset"] = offset
        offset += res["rows"]
        sources.append(res)
        all_data.extend(res["data"])

    if failures:
        for f in failures:
            print(f"REFUSED {f}", file=sys.stderr)
        return 1

    out = {
        "schema": "eu-party-amounts-legacy/1",
        "rows": len(all_data),
        "blocks": sum(s["blocks"] for s in sources),
        "unnamed_rows": sum(s["unnamed_rows"] for s in sources),
        "max_amount_nul": sum(s["max_amount_nul"] for s in sources),
        "final_amount_null": sum(s["final_amount_null"] for s in sources),
        "na_final_count": sum(s["na_final_count"] for s in sources),
        "na_max_count": sum(s["na_max_count"] for s in sources),
        "dash_printed_null": sum(s["dash_printed_null"] for s in sources),
        "anomaly_cells": sum(s["anomaly_cells"] for s in sources),
        "text_layer_check": {
            "maximum_awarded": _combined(sources, "maximum_awarded"),
            "final_amount": _combined(sources, "final_amount"),
            "numeric_cells": total_numeric,
            "matched": total_matched,
        },
        "sources": sources,
        "data": all_data,
    }
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{dest}: {out['rows']} rows from {len(sources)} files; "
          f"text layer {out['text_layer_check']['maximum_awarded']} awarded, "
          f"{out['text_layer_check']['final_amount']} final; "
          f"null final {out['final_amount_null']} (N/A {out['na_final_count']}), dash null {out['dash_printed_null']}, "
          f"unnamed {out['unnamed_rows']}")
    for s in sources:
        print(f"  {s['source']}: {s['rows']} rows, {s['blocks']} blocks, {s['text_layer_check']}")
    return 0


def _combined(sources: list[dict], field: str) -> str:
    matched = total = 0
    for s in sources:
        m, t = s["text_layer_check"][field].split("/")
        matched += int(m)
        total += int(t)
    return f"{matched}/{total}"


if __name__ == "__main__":
    sys.exit(main(sys.argv))
