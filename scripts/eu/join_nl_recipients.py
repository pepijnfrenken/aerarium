#!/usr/bin/env python3
"""Join the Commission's 2024 beneficiary register to the Dutch party-institute register.

There is no shared key. The Financial Transparency System carries a beneficiary name, a city, a postal code, a VAT
number and, for most records, "N/A - Not applicable" where a registration number should be; the Dutch party institutes
carry names and, where the subsidy register names them, a KvK number the FTS does not use. The join is therefore a claim
about names, and a claim about names has to state the rule and prove the rule works before its negative result means
anything.

So this script reports three things together:

  * the corpus: every 2024 record naming a Netherlands beneficiary;
  * the targets: the 27 party institutes of out/thinktanks.json, matched by distinctive tokens in order;
  * the controls: Dutch research organisations that must be found if the rule works at all. Without the controls, a
    zero from the targets is indistinguishable from a broken matcher.

A match is a candidate, not an identity. Each matched row keeps the published name, the tokens that matched, and the
amount; nothing is assigned to an entity that the register did not name.

Usage: join_nl_recipients.py <.eu-probe/eu4-fts-2024.csv> <out/eu-nl-overlap.json>
"""

from __future__ import annotations

import csv
import hashlib
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

LEGAL_STOP = {
    "stichting", "foundation", "instituut", "institute", "centrum", "centre", "center", "fonds", "fund",
    "vereniging", "association", "b.v.", "bv", "nv", "the", "of", "for", "voor", "de", "het", "van", "der",
    "den", "en", "and", "foundation.", "studies", "research", "onderzoek",
}
# Organisations that must be found for the negative result on the party institutes to mean anything.
CONTROLS = [
    ("tno", "NEDERLANDSE ORGANISATIE VOOR TOEGEPAST"),
    ("seo economisch", "STICHTING SEO ECONOMISCH ONDERZOEK"),
    ("mondiaal fnv", "MONDIAAL FNV"),
]


def norm(value: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 &]+", " ", value.lower())).strip()


def amount(value: str) -> float | None:
    """The export writes amounts with thousands commas ("29,955,009.00") and placeholders where no amount is published.

    A plain float() call silently rejects 2,896 of the 3,429 Dutch records, which would have reported a corpus total of
    EUR 9.5 k against a real total in the hundreds of millions. Unreadable values are counted, never skipped quietly.
    """
    text = (value or "").strip().replace(",", "")
    try:
        return float(text)
    except ValueError:
        return None


def in_order(haystack: list[str], needles: list[str]) -> bool:
    """Every needle appears in the haystack, in the published order, as a whole token."""
    it = iter(haystack)
    return all(any(tok == n for tok in it) for n in needles)


def main(csv_path: Path, dest: Path) -> None:
    entities = json.loads((Path(__file__).resolve().parent.parent.parent / "out" / "thinktanks.json")
                          .read_text(encoding="utf-8"))["entities"]
    targets = {}
    for name in entities:
        toks = [t for t in norm(name).split() if t not in LEGAL_STOP]
        if toks:
            targets[name] = toks

    matched: dict[str, list[dict]] = defaultdict(list)
    # The register repeats a commitment across its beneficiaries, and can repeat a beneficiary across rows of one
    # commitment. Summing the column as printed therefore reports a figure that may count a euro twice; the deduplicated
    # figure keeps one row per commitment-beneficiary pair and is reported beside it.
    per_pair: dict[tuple[str, str], float] = {}
    pair_rows = 0
    controls_found: dict[str, dict] = {}
    corpus = {"records": 0, "beneficiaries": set(), "contracted_eur": 0.0, "unreadable_amounts": 0,
              "budget_lines": set(), "programmes": set()}

    with csv_path.open(encoding="utf-8-sig", newline="") as fh:
        for r in csv.DictReader(fh):
            if r.get("Beneficiary country") != "Netherlands":
                continue
            name = r["Name of beneficiary"]
            normalized = norm(name)
            toks = normalized.split()
            corpus["records"] += 1
            corpus["beneficiaries"].add(normalized)
            value = amount(r["Beneficiary’s contracted amount (EUR)"])
            if value is None:
                corpus["unreadable_amounts"] += 1
            else:
                corpus["contracted_eur"] += value
                key = (r.get("Reference of the Legal Commitment (LC)", ""), normalized)
                per_pair[key] = max(per_pair.get(key, 0.0), value)
                pair_rows = len(per_pair)
            corpus["budget_lines"].add(r.get("Budget line number", ""))
            corpus["programmes"].add(r.get("Programme name", ""))
            for entity, needles in targets.items():
                if in_order(toks, needles):
                    matched[entity].append({
                        "name": name, "city": r.get("City", ""), "vat": r.get("VAT number of beneficiary", ""),
                        "amount_eur": r.get("Beneficiary’s contracted amount (EUR)"),
                        "budget_line": r.get("Budget line number", ""),
                        "programme": r.get("Programme name", ""),
                        "legal_commitment": r.get("Reference of the Legal Commitment (LC)", ""),
                    })
            for keyword, expected in CONTROLS:
                if keyword in normalized:
                    slot = controls_found.setdefault(keyword, {"records": 0, "names": set(), "expected_fragment": expected})
                    slot["records"] += 1
                    slot["names"].add(name)

    digest = hashlib.sha256()
    with csv_path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            digest.update(chunk)

    out = {
        "source": {"file": csv_path.name, "sha256": digest.hexdigest(),
                   "note": "the Financial Transparency System 2024 export; see PROBE-016 for URL, status and licence"},
        "rule": {
            "match": "every distinctive token of the register name appears, in order, as a whole token of the FTS name",
            "stop_tokens": sorted(LEGAL_STOP),
            "why": "no shared key exists; the FTS carries no usable registration number",
        },
        "corpus": {
            "netherlands_records": corpus["records"],
            "distinct_beneficiary_names": len(corpus["beneficiaries"]),
            "contracted_eur": round(corpus["contracted_eur"], 2),
            "unreadable_amounts": corpus["unreadable_amounts"],
            "contracted_eur_deduplicated_by_commitment": round(sum(per_pair.values()), 2),
            "commitment_beneficiary_pairs": pair_rows,
            "dedupe_note": "as printed sums every row; deduplicated keeps one row per legal commitment and beneficiary",
            "distinct_budget_lines": len(corpus["budget_lines"]),
            "distinct_programmes": len(corpus["programmes"]),
        },
        "targets": [
            {"entity": e, "tokens": t, "matched_records": len(matched.get(e, [])),
             "rows": matched.get(e, [])}
            for e, t in sorted(targets.items())
        ],
        "controls": [
            {"keyword": k, "records": v["records"], "names": sorted(v["names"]),
             "expected_fragment": v["expected_fragment"]}
            for k, v in sorted(controls_found.items())
        ],
        "summary": {
            "targets_total": len(targets),
            "targets_matched": sum(1 for e in targets if matched.get(e)),
            "controls_expected": len(CONTROLS),
            "controls_found": len(controls_found),
        },
    }
    dest.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{dest}: {out['corpus']['netherlands_records']} NL records, "
          f"{out['summary']['targets_matched']} of {out['summary']['targets_total']} party institutes matched, "
          f"{out['summary']['controls_found']} of {out['summary']['controls_expected']} controls found")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
