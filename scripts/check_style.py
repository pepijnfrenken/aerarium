#!/usr/bin/env python3
"""Report and ratchet the house style for numbers.

The rule is in docs/STYLE.md. This script finds prose that breaks it, and stops the debt from growing.

What counts as a violation in markdown prose:

  * a bare integer of seven or more digits, which is almost always a money amount under an unstated unit
  * a money amount written with two or more thousands-separator groups, when it also carries five or more significant
    digits, because that is exactness in a place that asked for readability

What does not count:

  * fenced code and inline code, which quote machine output
  * table rows, where the exact figure is the observation
  * eight-digit bare integers on a line that mentions KvK, which are registration numbers
  * links and file paths

Usage:
  check_style.py            report, exit 0 (safe to run in a build)
  check_style.py --strict   exit 1 when any document exceeds its baseline in docs/style-baseline.json
  check_style.py --write-baseline   record the current counts as the baseline (only for a new bound)

The ratchet exists because the alternative is a choice between blocking every commit on 29 legacy documents and
pretending the rule does not apply. A document may not get worse, and every edit that touches prose should leave it
better.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
BASELINE = REPO / "docs" / "style-baseline.json"

BARE = re.compile(r"(?<![\d.,])(\d{7,})(?![\d])")
SEP = re.compile(r"(?<![\d.,])(\d{1,3}(?:[,.]\d{3}){2,})(?![\d])")
# Legal and registration identifiers are not amounts. BWBR is a wetten.overheid.nl identifier, and a
# Kamerstuk number is a document label.
KVK = re.compile(r"\bKvK\b|kvk_?nummer|Kamerstuk|\bkenmerk\b|\bBWBR\d+|\bStb\.|\bStcrt\b", re.I)


def prose_lines(text: str):
    """Yield (lineno, line) for markdown prose: not code, not a table row, not a link target."""
    fenced = False
    for i, raw in enumerate(text.splitlines(), 1):
        line = raw.rstrip()
        if line.startswith("```"):
            fenced = not fenced
            continue
        if fenced:
            continue
        if line.lstrip().startswith("|"):
            continue
        # Four leading spaces is a code block in markdown, which is how a quoted table from a source document is
        # written here. Its figures are the source's, not ours to reformat.
        if raw.startswith("    ") or raw.startswith("\t"):
            continue
        if "http://" in line or "https://" in line:
            line = re.sub(r"https?://\S+", " ", line)
        line = re.sub(r"`[^`]*`", " ", line)
        yield i, line


def scan(path: Path) -> list[str]:
    hits: list[str] = []
    text = path.read_text(encoding="utf-8", errors="replace")
    for lineno, line in prose_lines(text):
        if KVK.search(line):
            continue
        for m in SEP.finditer(line):
            token = m.group(1)
            digits = re.sub(r"[,.]", "", token)
            # 5+ significant digits: an exact amount quoted in prose rather than a rounded one
            if len(digits.lstrip("0")) >= 5 and len(digits) >= 7:
                hits.append(f"{path.name}:{lineno} {token}")
        # A thousands value carrying separators and a k suffix ("435.738 k") is EUR 436 m written the long way. The
        # first version of this rule only looked at seven-digit runs and let five of these through in one document.
        for m in re.finditer(r"(?<![\d.,])(\d{1,3}(?:[.,]\d{3})+)\s*k\b", line):
            hits.append(f"{path.name}:{lineno} {m.group(0)}")
        for m in BARE.finditer(line):
            token = m.group(1)
            if len(token) == 8:      # KvK numbers are 8 digits and appear without the word nearby
                continue
            if token.startswith("000"):
                # A money amount is never zero-padded to ten digits; this is a record identifier in a source table.
                continue
            hits.append(f"{path.name}:{lineno} {token}")
    return hits


def main() -> int:
    strict = "--strict" in sys.argv
    write = "--write-baseline" in sys.argv

    # Audit reports and lane dossiers are records of what a reader or a lane said. Rewriting their figures would make
    # the record disagree with itself, so they are exempt and the ratchet covers only prose this project publishes as
    # its own: findings, probes, the README, the grading rules and the index.
    EXEMPT = ("docs/AUDIT-", "docs/lanes/", "docs/STYLE.md")
    docs = [d for d in sorted((REPO / "docs").rglob("*.md"))
            if not any(str(d.relative_to(REPO)).startswith(x) for x in EXEMPT)]
    docs.append(REPO / "README.md")
    counts: dict[str, int] = {}
    detail: dict[str, list[str]] = {}
    for d in docs:
        hits = scan(d)
        if hits:
            key = str(d.relative_to(REPO))
            counts[key] = len(hits)
            detail[key] = hits

    total = sum(counts.values())
    print(f"{total} style violations in prose across {len(counts)} documents (rule: docs/STYLE.md)")
    for key in sorted(counts, key=lambda k: -counts[k])[:10]:
        print(f"  {counts[key]:>4}  {key}   e.g. {detail[key][0]}")

    if write:
        BASELINE.write_text(json.dumps(counts, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        print(f"baseline written to {BASELINE.relative_to(REPO)}: {total} violations")
        return 0

    if not strict:
        return 0

    if not BASELINE.exists():
        print("FAIL  no baseline file; run --write-baseline once and commit it", file=sys.stderr)
        return 1
    baseline = json.loads(BASELINE.read_text(encoding="utf-8"))
    worse = {k: v for k, v in counts.items() if v > baseline.get(k, 0)}
    if worse:
        print("FAIL  these documents now carry more style violations than their baseline:")
        for k, v in sorted(worse.items(), key=lambda kv: -kv[1]):
            print(f"   {k}: {v} (baseline {baseline.get(k, 0)})  e.g. {detail[k][0]}")
        return 1
    paid = sum(max(0, baseline.get(k, 0) - counts.get(k, 0)) for k in baseline)
    print(f"PASS  no document exceeds its baseline; {paid} violations retired so far")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
