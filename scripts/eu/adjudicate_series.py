#!/usr/bin/env python3
"""Adjudicate conflicting European Parliament entity-year amount rows."""

from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
INPUT = ROOT / "out/eu-party-amounts-series.json"
OUTPUT = ROOT / "out/eu-party-amounts-series-adjudicated.json"
RULE = "Choose the value from the latest edition by edition_year; for editions tied on edition_year, use their recorded order in the input editions list. Preserve each earlier edition value in revisions. If the latest edition has multiple distinct values for a key, leave the key unresolved."


def main() -> None:
    source = json.loads(INPUT.read_text(encoding="utf-8"))
    edition_order = {}
    for position, edition in enumerate(source["editions"]):
        edition_order[edition["source_file"]] = (edition["edition_year"], position)

    evidence = defaultdict(list)
    for row in source["rows"]:
        source_file = row["source_file"]
        evidence[(row["kind"], row["party_or_foundation"], row["year"])].append(
            (edition_order[source_file], source_file, row)
        )
    for conflict in source["conflicts"]:
        key = (conflict["kind"], conflict["party_or_foundation"], conflict["year"])
        for value in conflict["values"]:
            edition = edition_order[value["source_file"]]
            row = {
                "party_or_foundation": conflict["party_or_foundation"],
                "kind": conflict["kind"],
                "year": conflict["year"],
                **{field: value[field] for field in (
                    "maximum_awarded_eur", "final_amount_eur", "maximum_printed_dash",
                    "final_printed_dash", "final_printed_na"
                )},
                "reader": value["reader"],
                "source_file": value["source_file"],
            }
            evidence[key].append((edition, value["source_file"], row))

    rows, unresolved, revisions_count = [], [], 0
    for key in sorted(evidence):
        entries = sorted(evidence[key], key=lambda entry: entry[0])
        latest_rank = entries[-1][0]
        latest = [entry for entry in entries if entry[0] == latest_rank]
        value_key = lambda row: (row.get("maximum_awarded_eur"), row.get("final_amount_eur"),
                                 row.get("maximum_printed_dash", False),
                                 row.get("final_printed_dash", False),
                                 row.get("final_printed_na", False))
        if len({value_key(entry[2]) for entry in latest}) > 1:
            unresolved.append({
                "kind": key[0], "party_or_foundation": key[1], "year": int(str(key[2])),
                "reason": "multiple distinct values in latest edition order",
                "candidates": [entry[2] for entry in latest],
            })
            continue
        selected = dict(latest[-1][2])
        # Some editions reach this script with the year and the amounts as strings. A consumer that adds them would
        # concatenate instead, so they are integers here or the row is refused.
        for field in ("year", "maximum_awarded_eur", "final_amount_eur"):
            if selected.get(field) is not None:
                selected[field] = int(str(selected[field]).replace(".", "").replace(",", ""))
        prior = []
        for _rank, source_file, row in entries:
            if _rank == latest_rank or value_key(row) == value_key(latest[-1][2]):
                continue
            prior.append({
                "maximum_awarded_eur": None if row.get("maximum_awarded_eur") is None else int(str(row["maximum_awarded_eur"]).replace(".", "").replace(",", "")),
                "final_amount_eur": None if row.get("final_amount_eur") is None else int(str(row["final_amount_eur"]).replace(".", "").replace(",", "")),
                "maximum_printed_dash": row.get("maximum_printed_dash", False),
                "final_printed_dash": row.get("final_printed_dash", False),
                "final_printed_na": row.get("final_printed_na", False),
                "edition_year": _rank[0],
                "source_file": source_file,
                "rule_applied": RULE,
            })
        if prior:
            selected["revisions"] = prior
            revisions_count += len(prior)
        rows.append(selected)

    named = defaultdict(set)
    for kind, name, year in evidence:
        named[(kind, year)].add(name)
    unresolved_names = []
    for row in source["unresolved_rows"]:
        candidates = named[(row["kind"], row["year"])]
        exact = [name for name in candidates if name == row.get("party_or_foundation")]
        if len(exact) == 1:
            resolved = dict(row)
            resolved["party_or_foundation"] = exact[0]
            resolved["matched_name"] = exact[0]
            rows.append(resolved)
        else:
            item = dict(row)
            item["reason"] = "source row has no entity name for exact-name matching"
            unresolved_names.append(item)

    result = {
        "coverage": source["coverage"],
        "reader": source["reader"],
        "rule": RULE,
        "rows": sorted(rows, key=lambda row: (row["kind"], row["party_or_foundation"], row["year"])),
        "unresolved": unresolved + unresolved_names,
        "counts": {
            "rows": len(rows),
            "revisions": revisions_count,
            "unresolved_before": len(source["unresolved_rows"]),
            "unresolved_after": len(unresolved) + len(unresolved_names),
        },
    }
    OUTPUT.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{OUTPUT.relative_to(ROOT)}: {len(rows)} entity-year rows, {revisions_count} revisions, "
          f"{len(unresolved) + len(unresolved_names)} unresolved")


if __name__ == "__main__":
    main()
