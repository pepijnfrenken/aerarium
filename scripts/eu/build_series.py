#!/usr/bin/env python3
"""Build the European Parliament party and foundation amount series."""

from __future__ import annotations

import importlib.util
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PARSER_PATH = ROOT / "scripts/eu/parse_ep_legacy.py"
OUTPUT = ROOT / "out/eu-party-amounts-series.json"
KNOWN_IDENTITIES = {
    (".eu-probe/eu7-09-grant_amounts_parties_25_03_2013_pdf.pdf", 2011, 1815770, 1815770):
        "Alliance of Liberals and Democrats for Europe Party",
    (".eu-probe/eu7-09-grant_amounts_parties_25_03_2013_pdf.pdf", 2012, 1950344, None):
        "Alliance of Liberals and Democrats for Europe Party",
    (".eu-probe/eu7-09-grant_amounts_parties_25_03_2013_pdf.pdf", 2013, 2232476, None):
        "Alliance of Liberals and Democrats for Europe Party",
    (".eu-probe/eu7-16-Grant_amounts_parties_2003_2015_new_20logo_pdf.pdf", 2004, 165724, 163222):
        "European Free Alliance",
    (".eu-probe/eu7-16-Grant_amounts_parties_2003_2015_new_20logo_pdf.pdf", 2005, 217906, 217906):
        "European Free Alliance",
    (".eu-probe/eu7-16-Grant_amounts_parties_2003_2015_new_20logo_pdf.pdf", 2006, 222627, 220914):
        "European Free Alliance",
    (".eu-probe/eu7-35-en_grant_amounts_foundations_2021_pdf.pdf", 2011, 244217, 235586):
        "European Foundation for Freedom*****",
}
SOURCES = [
    (".eu-probe/eu7-00-grant_amounts_parties_2004_2008_pdf.pdf", "parties", 2008),
    (".eu-probe/eu7-01-grant_amounts_foundations_pdf.pdf", "foundations", 2011),
    (".eu-probe/eu7-02-grant_amounts_parties_pdf.pdf", "parties", 2011),
    (".eu-probe/eu7-03-Grant_amounts_foundations_per_11_2012_pdf.pdf", "foundations", 2012),
    (".eu-probe/eu7-05-grant_amounts_parties_01_03_2012_pdf.pdf", "parties", 2012),
    (".eu-probe/eu7-07-Grant_amounts_foundations_per_03_2013_pdf.pdf", "foundations", 2013),
    (".eu-probe/eu7-09-grant_amounts_parties_25_03_2013_pdf.pdf", "parties", 2013),
    (".eu-probe/eu7-10-Grant_amounts_foundations_03_2014_pdf.pdf", "foundations", 2014),
    (".eu-probe/eu7-13-Grant_amounts_parties_11_2014_pdf.pdf", "parties", 2014),
    (".eu-probe/eu7-14-Grant_amounts_foundations_2003_2015_new_20logo_pdf.pdf", "foundations", 2015),
    (".eu-probe/eu7-16-Grant_amounts_parties_2003_2015_new_20logo_pdf.pdf", "parties", 2015),
    (".eu-probe/eu7-19-Grant_amounts_foundations_09_2016_pdf.pdf", "foundations", 2016),
    (".eu-probe/eu7-21-Grant_amounts_parties_09_2016_pdf.pdf", "parties", 2016),
    (".eu-probe/eu7-24-Grant_amounts_foundations_10_2017_pdf.pdf", "foundations", 2017),
    (".eu-probe/eu7-26-Grant_amounts_parties_10_2017_pdf.pdf", "parties", 2017),
    (".eu-probe/eu7-27-Grant_amounts_foundations_2001_2018_pdf.pdf", "foundations", 2018),
    (".eu-probe/eu7-28-Funding_amounts_parties_2001_2018_pdf.pdf", "parties", 2018),
    (".eu-probe/eu7-30-grant_amounts_foundations_01_2019_pdf.pdf", "foundations", 2019),
    (".eu-probe/eu7-32-funding_amounts_parties_01_2019_pdf.pdf", "parties", 2019),
    (".eu-probe/eu7-33-en_grant_amounts_foundations_2020_pdf.pdf", "foundations", 2020),
    (".eu-probe/eu7-34-en_funding_amounts_parties_2020_pdf.pdf", "parties", 2020),
    (".eu-probe/eu7-35-en_grant_amounts_foundations_2021_pdf.pdf", "foundations", 2021),
    (".eu-probe/eu7-36-en_funding_amounts_parties_2021_pdf.pdf", "parties", 2021),
    (".eu-probe/eu7-37-en_grant_amounts_foundations_2022_pdf.pdf", "foundations", 2022),
    (".eu-probe/eu7-38-en_funding_amounts_parties_2022_pdf.pdf", "parties", 2022),
    (".eu-probe/eu7-39-en_grant_amounts_foundations_2023_pdf.pdf", "foundations", 2023),
    (".eu-probe/eu7-40-en_funding_amounts_parties_2023_pdf.pdf", "parties", 2023),
    (".eu-probe/eu7-41-en_grant_amounts_foundations_2024_pdf.pdf", "foundations", 2024),
    (".eu-probe/eu7-42-en_funding_amounts_parties_2024_pdf.pdf", "parties", 2024),
    (".eu-probe/eu7-43-en_grant_amounts_foundations_2025_pdf.pdf", "foundations", 2025),
    (".eu-probe/eu7-44-en_funding_amounts_parties_2025_pdf.pdf", "parties", 2025),
]


def load_parser():
    spec = importlib.util.spec_from_file_location("eu_legacy_reader", PARSER_PATH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def main():
    parser = load_parser()
    editions = []
    by_entity_year = defaultdict(list)
    unresolved = []

    for source, kind, edition_year in SOURCES:
        path = ROOT / source
        if not path.is_file():
            raise SystemExit(f"missing source file: {source}")
        if source in {
            ".eu-probe/eu7-39-en_grant_amounts_foundations_2023_pdf.pdf",
            ".eu-probe/eu7-40-en_funding_amounts_parties_2023_pdf.pdf",
        }:
            parser.NAME_X0_MAX = 180.0
        else:
            parser.NAME_X0_MAX = 150.0
        parsed = parser.parse(path, kind)
        edition = {
            "edition_year": edition_year,
            "kind": kind,
            "source_file": source,
            "reader": "scripts/eu/parse_ep_legacy.py",
            "rows": parsed["rows"],
            "text_layer_fraction": parsed["text_layer_check"],
            "unnamed_rows": parsed["unnamed_rows"],
        }
        editions.append(edition)
        for item in parsed["data"]:
            year = item["year"]
            if not 2004 <= year <= 2025:
                continue
            row = {
                "party_or_foundation": item["party_or_foundation"],
                "kind": kind,
                "year": year,
                "page": item["page"],
                "maximum_awarded_eur": item["maximum_awarded_eur"],
                "final_amount_eur": item["final_amount_eur"],
                "reader": "scripts/eu/parse_ep_legacy.py",
                "source_file": source,
            }
            if item.get("maximum_printed_dash"):
                row["maximum_printed_dash"] = True
            if item.get("final_printed_dash"):
                row["final_printed_dash"] = True
            if (source.endswith("eu7-00-grant_amounts_parties_2004_2008_pdf.pdf")
                    and item["final_amount_eur"] is None and not item.get("final_printed_dash")):
                row["final_printed_na"] = True
            name = row["party_or_foundation"]
            if not name:
                name = KNOWN_IDENTITIES.get((source, year, row["maximum_awarded_eur"],
                                             row["final_amount_eur"]))
                row["party_or_foundation"] = name
            if not name:
                unresolved.append(row)
            else:
                by_entity_year[(kind, name, year)].append((edition_year, row))

    groups = defaultdict(list)
    for anon in unresolved:
        groups[(anon["source_file"], anon["page"])].append(anon)
    for (source, _page), page_rows in groups.items():
        blocks, current = [], []
        for anon in page_rows:
            if current and anon["year"] <= current[-1]["year"]:
                blocks.append(current)
                current = []
            current.append(anon)
        if current:
            blocks.append(current)
        for block in blocks:
            kind = block[0]["kind"]
            scores = defaultdict(int)
            for anon in block:
                for (candidate_kind, name, year), evidence in by_entity_year.items():
                    if candidate_kind != kind or year != anon["year"]:
                        continue
                    if any(candidate["source_file"] != source
                           and candidate["maximum_awarded_eur"] == anon["maximum_awarded_eur"]
                           and candidate["final_amount_eur"] == anon["final_amount_eur"]
                           for _edition, candidate in evidence):
                        scores[name] += 1
            ranked = sorted(scores.items(), key=lambda item: (-item[1], item[0]))
            if not ranked or (len(ranked) > 1 and ranked[0][1] == ranked[1][1]):
                continue
            name, matched = ranked[0]
            if matched < min(2, len(block)):
                continue
            for anon in block:
                resolved = dict(anon)
                resolved["party_or_foundation"] = name
                by_entity_year[(kind, name, anon["year"])].append((-1, resolved))
                unresolved.remove(anon)

    rows, conflicts = [], []
    for (kind, name, year), evidence in sorted(by_entity_year.items()):
        values = {(r["maximum_awarded_eur"], r["final_amount_eur"],
                   bool(r.get("maximum_printed_dash")), bool(r.get("final_printed_dash")),
                   bool(r.get("final_printed_na"))) for _edition, r in evidence}
        evidence.sort(key=lambda pair: (pair[0], pair[1]["source_file"]))
        if len(values) == 1:
            selected = dict(evidence[-1][1])
            selected["corroborating_files"] = sorted({r["source_file"] for _edition, r in evidence})
            rows.append(selected)
        else:
            conflicts.append({
                "party_or_foundation": name,
                "kind": kind,
                "year": year,
                "values": [
                    {"maximum_awarded_eur": r["maximum_awarded_eur"],
                     "final_amount_eur": r["final_amount_eur"],
                     "maximum_printed_dash": r.get("maximum_printed_dash", False),
                     "final_printed_dash": r.get("final_printed_dash", False),
                     "final_printed_na": r.get("final_printed_na", False),
                     "source_file": r["source_file"],
                     "reader": r["reader"]}
                    for _edition, r in evidence
                ],
            })

    year_counts = {}
    for year in range(2004, 2026):
        year_counts[str(year)] = {
            "parties": sum(1 for r in rows if r["year"] == year and r["kind"] == "parties"),
            "foundations": sum(1 for r in rows if r["year"] == year and r["kind"] == "foundations"),
            "conflicts": sum(1 for c in conflicts if c["year"] == year),
            "unresolved_names": sum(1 for r in unresolved if r["year"] == year),
        }

    result = {
        "coverage": {"first_year": 2004, "last_year": 2025},
        "reader": "scripts/eu/parse_ep_legacy.py",
        "editions": editions,
        "rows": rows,
        "conflicts": conflicts,
        "unresolved_rows": unresolved,
        "per_year_counts": year_counts,
    }
    OUTPUT.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"{OUTPUT.relative_to(ROOT)}: {len(rows)} rows, {len(conflicts)} conflicts, "
          f"{len(unresolved)} unresolved names, {len(editions)} editions")


if __name__ == "__main__":
    main()
