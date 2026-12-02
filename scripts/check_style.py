#!/usr/bin/env python3
"""Report and ratchet the house style for numbers.

The rule is in docs/STYLE.md. This script finds prose that breaks it, and stops the debt from growing.

Audit 6 showed the first two versions of this gate were measuring digit runs rather than the formatting contract. Each
of these passed them: a Dutch scale word, a single thousands separator, an ungrouped k mantissa, an eight-digit figure
behind a euro sign, a share below one percent at one decimal, and a five-significant-figure scaled mantissa. The rules
below are written against those shapes, and every report line names the shape it rejected.

What is exempt, and why:

  * fenced code, indented blocks and inline code: they quote machine output or a source table
  * table rows: the exact figure is the observation, which is the point of a table
  * legal and registration identifiers (KvK, BWBR, Kamerstuk, Stb, Stcrt) and zero-padded record ids
  * a figure quoted once "exactly", which docs/STYLE.md explicitly permits
  * links and file paths
  * audit records, if any are ever added back, and STYLE.md itself, which quotes counter-examples

Usage:
  check_style.py                    report, exit 0 (safe in a build)
  check_style.py --strict           exit 1 when any document exceeds its baseline, or a new shape appears
  check_style.py --write-baseline   record current counts and shapes as the baseline
  check_style.py --selftest         assert the audit-6 counterexamples are caught

The ratchet exists because the alternative is a choice between blocking every commit on legacy documents and pretending
the rule does not apply. A document may not get worse, and every edit that touches prose should leave it better.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
BASELINE = REPO / "docs" / "style-baseline.json"

KVK = re.compile(r"\bKvK\b|kvk_?nummer|Kamerstuk|\bkenmerk\b|\bBWBR\d+|\bStb\.|\bStcrt\b", re.I)
SCALE_WORD = re.compile(r"\b\d+[.,]?\d*\s*(miljoen|miljard|duizend|biljoen|biljard)\b", re.I)
SCALED = re.compile(r"(?:€|EUR)?\s?(\d[\d.,]*)\s*(k|m|bn|tn)\b")
BARE = re.compile(r"(?<![\d.,])(\d{7,})(?![\d])")
SEP = re.compile(r"(?<![\d.,])(\d{1,3}(?:[,.]\d{3}){2,})(?![\d])")
SPACED = re.compile(r"(?<![\d.])(\d{1,3}(?: \d{3}){2,})(?![\d])")
KTHOUS = re.compile(r"(?<![\d.,])(\d{1,3}(?:[.,]\d{3})+)\s*k\b")
LONG_K = re.compile(r"(?<![\d.,])(\d{4,})\s*k\b")
EURO_8 = re.compile(r"€\s?(\d{8})(?![\d])")
DUTCH_MONEY = re.compile(r"€?\s?\d{1,3}\.\d{3},\d{2}\b")
PCT = re.compile(r"(\d+(?:[.,]\d+)?)\s?%")
EXACT = re.compile(r"\bexactly\b|to the cent|precisely", re.I)


def _sig(mantissa: str) -> int:
    """Significant figures in a printed mantissa, ignoring separators and leading zeros."""
    return len(re.sub(r"[.,]", "", mantissa).lstrip("0"))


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
        # docs/STYLE.md: a document may quote one exact figure in prose when the sentence says what it is. Without
        # this clause the rule would forbid the sentence it prescribes.
        exact_on_request = bool(EXACT.search(line))
        for m in SCALE_WORD.finditer(line):
            hits.append(f"{path.name}:{lineno} dutch scale word {m.group(0)}")
        for m in SCALED.finditer(line):
            mantissa = m.group(1)
            sig = _sig(mantissa)
            # Four figures are allowed where a comparison needs them (docs/STYLE.md); five are never a rounding.
            if sig > 4 or (sig == 4 and re.fullmatch(r"\d{2,3}", mantissa)):
                hits.append(f"{path.name}:{lineno} overprecise mantissa {m.group(0).strip()}")
        if not exact_on_request:
            for m in SEP.finditer(line):
                token = m.group(1)
                digits = re.sub(r"[,.]", "", token)
                # 5+ significant digits: an exact amount quoted in prose rather than a rounded one
                if len(digits.lstrip("0")) >= 5 and len(digits) >= 7:
                    hits.append(f"{path.name}:{lineno} {token}")
            for m in BARE.finditer(line):
                token = m.group(1)
                if len(token) == 8:      # KvK numbers are 8 digits and appear without the word nearby
                    continue
                if token.startswith("000"):
                    # A money amount is never zero-padded to ten digits; this is a record id in a source table.
                    continue
                hits.append(f"{path.name}:{lineno} {token}")
        for m in SPACED.finditer(line):
            hits.append(f"{path.name}:{lineno} space-grouped {m.group(1)}")
        # A thousands value carrying separators and a k suffix ("435.738 k") is EUR 436 m written the long way. The
        # first version of this rule only looked at seven-digit runs and let five of these through in one document.
        for m in KTHOUS.finditer(line):
            hits.append(f"{path.name}:{lineno} {m.group(0)}")
        for m in LONG_K.finditer(line):
            hits.append(f"{path.name}:{lineno} ungrouped k {m.group(0)}")
        for m in DUTCH_MONEY.finditer(line):
            hits.append(f"{path.name}:{lineno} dutch money {m.group(0)}")
        for m in EURO_8.finditer(line):
            hits.append(f"{path.name}:{lineno} eight-digit money €{m.group(1)}")
        for m in PCT.finditer(line):
            value = m.group(1)
            if "," in value and "." not in value:
                hits.append(f"{path.name}:{lineno} dutch percent {m.group(0)}")
                continue
            try:
                num = float(value)
            except ValueError:
                continue
            if num >= 100:
                continue
            decimals = len(value.split(".")[1]) if "." in value else 0
            # docs/STYLE.md: a share below one percent carries two decimals, so a rounding sliver never becomes 1%.
            if num < 1 and decimals < 2:
                hits.append(f"{path.name}:{lineno} sub-one-percent at {decimals} decimals {m.group(0)}")
    return hits


SELFTEST = [
    ("The register recorded 12,3 miljoen euro.", "dutch scale word"),
    ("# EUR 12.345 m in recorded payments", "overprecise mantissa"),
    ("The share was 0.9%.", "sub-one-percent"),
    ("The chapter recorded €1.234,56.", "dutch money"),
    ("The line registered €12345678.", "eight-digit money"),
    ("The chart recorded EUR 24000 k.", "overprecise mantissa"),
    ("The line registered € 1 234 567,89.", "space-grouped"),
    ("The line carried 435.738 k in prose.", "435.738 k"),
    ("De partij ontving 3,4 miljard.", "dutch scale word"),
    ("The share was 34,7%.", "dutch percent"),
]


def selftest() -> int:
    tmp = REPO / ".style-selftest.md"
    bad = 0
    try:
        for text, expect in SELFTEST:
            tmp.write_text(text + "\n", encoding="utf-8")
            found = scan(tmp)
            ok = bool(found) and any(expect in f for f in found)
            print(f"{'PASS' if ok else 'FAIL'}  catches {text!r} -> {found[0] if found else 'NOTHING'}")
            bad += 0 if ok else 1
    finally:
        tmp.unlink(missing_ok=True)
    print(f"{'PASS' if bad == 0 else 'FAIL'}  style scanner self-test, {len(SELFTEST) - bad}/{len(SELFTEST)} caught")
    return 0 if bad == 0 else 1


def documents() -> list[Path]:
    # Audit reports and lane dossiers are records of what a reader or a lane said; rewriting their figures would make
    # the record disagree with itself. The repository no longer carries them, but the exemption stays so a future one
    # is not silently reformatted.
    EXEMPT = ("docs/AUDIT-", "docs/lanes/", "docs/STYLE.md")
    docs = [d for d in sorted((REPO / "docs").rglob("*.md"))
            if not any(d.relative_to(REPO).as_posix().startswith(x) for x in EXEMPT)]
    docs.append(REPO / "README.md")
    return docs


def main() -> int:
    if "--selftest" in sys.argv:
        return selftest()
    strict = "--strict" in sys.argv
    write = "--write-baseline" in sys.argv

    counts: dict[str, int] = {}
    detail: dict[str, list[str]] = {}
    for d in documents():
        hits = scan(d)
        if hits:
            key = d.relative_to(REPO).as_posix()
            counts[key] = len(hits)
            detail[key] = hits

    total = sum(counts.values())
    print(f"{total} style violations in prose across {len(counts)} documents (rule: docs/STYLE.md)")
    for key in sorted(counts, key=lambda k: -counts[k])[:10]:
        print(f"  {counts[key]:>4}  {key}   e.g. {detail[key][0]}")

    if write:
        payload: dict[str, object] = dict(counts)
        payload["_detail"] = {k: sorted(v) for k, v in detail.items()}
        BASELINE.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")
        print(f"baseline written to {BASELINE.relative_to(REPO)}: {total} violations")
        return 0

    if not strict:
        return 0

    if not BASELINE.exists():
        print("FAIL  no baseline file; run --write-baseline once and commit it", file=sys.stderr)
        return 1
    baseline = json.loads(BASELINE.read_text(encoding="utf-8"))
    base_counts = {k: int(v) for k, v in baseline.items() if k != "_detail"}
    worse = {k: v for k, v in counts.items() if v > base_counts.get(k, 0)}
    if worse:
        print("FAIL  these documents now carry more style violations than their baseline:")
        for k, v in sorted(worse.items(), key=lambda kv: -kv[1]):
            print(f"   {k}: {v} (baseline {base_counts.get(k, 0)})  e.g. {detail[k][0]}")
        return 1
    # A count-based ratchet lets one excused legacy violation be swapped for a different one, so the baseline records
    # the shapes too. Report lines begin with the file name; compare what follows it.
    excused = {k: {h.split(" ", 1)[1] for h in v} for k, v in baseline.get("_detail", {}).items()}
    drifted: dict[str, list[str]] = {}
    for k, v in detail.items():
        new = {h.split(" ", 1)[1] for h in v} - excused.get(k, set())
        if new:
            drifted[k] = sorted(new)
    if drifted:
        print("FAIL  new violation shapes appeared in documents that already had debt:")
        for k, v in drifted.items():
            print(f"   {k}: {len(v)} new, e.g. {v[0]}")
        return 1
    paid = sum(max(0, base_counts.get(k, 0) - counts.get(k, 0)) for k in base_counts)
    print(f"PASS  no document exceeds its baseline; {paid} violations retired so far")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
