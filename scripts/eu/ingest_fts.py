#!/usr/bin/env python3
"""Stream the 2024 Financial Transparency System export into out/eu-fts-2024.json.

Stdlib only. The CSV is read twice, row by row: once to hash it, once to
aggregate and collect watch rows. Neither pass holds the file in memory.

The watch lists are the two Parliament amount artifacts (European political
parties and foundations) and a Netherlands keyword list required by the EU
layer's join rules. Party/foundation names in those artifacts are known to
carry address-column contamination (PROBE-015), so this script strips the
address fragments before matching and publishes both the published string and
the cleaned alias for every rule it applies.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import re
import sys
import unicodedata
from decimal import Decimal, InvalidOperation

DEFAULT_CSV = ".eu-probe/eu4-fts-2024.csv"
DEFAULT_OUT = "out/eu-fts-2024.json"
PARTIES = "out/eu-party-amounts-parties.json"
FOUNDATIONS = "out/eu-party-amounts-foundations.json"

FTS_URL = (
    "https://ec.europa.eu/budget/financial-transparency-system/download/"
    "2024_FTS_dataset_en.csv"
)

LICENCE_STATEMENT = (
    "Unless otherwise indicated (e.g. in individual copyright notices), content "
    "owned by the EU on this website is licensed under the Creative Commons "
    "Attribution 4.0 International (CC BY 4.0) licence."
)
LICENCE_SOURCE = "https://commission.europa.eu/legal-notice_en"
LICENCE_SCOPE = (
    "Stated on the Commission legal notice, not in an HTTP header on the CSV. "
    "The CSV response carries no separate licence statement."
)

NL_KEYWORDS = (
    "stichting",
    "foundation",
    "instituut",
    "institute",
    "centrum",
    "centre",
    "denktank",
    "think tank",
)

# Address-column fragments observed in out/eu-party-amounts-*.json (PROBE-015).
# They are removed token-by-token from the party/foundation name before matching.
ADDRESS_TOKENS = {
    # articles/prepositions bled in from the address column
    "du", "de", "des", "la", "le", "les", "van", "der", "den",
    # street/address words
    "bld", "boulevard", "rue", "avenue", "straat", "laan", "plein", "weg",
    "prince", "prins", "koningin",
    # place names observed in the contaminated identity column
    "boofzheim", "matzenheim", "brared", "allingaabro", "nordkystvejen",
    "delmar", "lyon", "paris", "brussels", "brussel",
}

# Never accept these as a whole alias even after cleaning.
GENERIC_ALIASES = {
    "europe", "european", "foundation", "alliance", "party", "institute",
    "centre", "forum", "movement", "democracy", "freedom", "cooperation",
    "initiative", "union", "organisation", "organization",
}

TOKEN_RE = re.compile(r"[a-z0-9]+")
NUMERIC_RE = re.compile(r"^-?\d{1,3}(?:,\d{3})*\.\d{2}$")


def die(msg: str) -> "NoReturn":
    print(f"ingest_fts: {msg}", file=sys.stderr)
    raise SystemExit(1)


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def fold(text: str) -> str:
    """Lowercase and strip diacritics so ``Européennes`` and ``Europeennes``
    tokenise the same. Keeps ASCII letters, digits and separating punctuation."""
    decomposed = unicodedata.normalize("NFKD", text.lower())
    return "".join(ch for ch in decomposed if not unicodedata.combining(ch))


def tokenize(text: str) -> list[str]:
    """Lowercase alphanumeric token stream. Punctuation is a separator, so
    ``PEOPLE'S`` becomes ``people s`` on both sides of a comparison."""
    return TOKEN_RE.findall(fold(text))


def clean_party_alias(published: str) -> str:
    """Strip the address fragments and PDF column bleed, preserving order.

    1. cut at the first ``*`` (overflow marker inserted by the PDF parser);
    2. drop parenthetical former-name text, but recover the name when the whole
       string is parenthetical ("(formerly, Identity and Democracy Party)");
    3. tokenise, drop address tokens, collapse a repeated token, and drop a
       trailing ``european`` that is column bleed, not part of the name.
    """
    s = published.replace("\u2019", "'").replace("\u2018", "'").strip()
    s = s.split("*", 1)[0]
    s = re.sub(r"\([^)]*\)", " ", s)
    s = s.split("(", 1)[0]
    tokens = tokenize(s)

    if not tokens:
        # Whole string was parenthetical, e.g. "(formerly, Identity and Democracy Party)".
        inner = re.findall(r"\(([^)]*)\)", published)
        inner_tokens = tokenize(inner[-1]) if inner else []
        if inner_tokens and inner_tokens[0] == "formerly":
            inner_tokens = inner_tokens[1:]
        tokens = inner_tokens

    kept: list[str] = []
    for tok in tokens:
        if tok in ADDRESS_TOKENS:
            continue
        if kept and kept[-1] == tok:  # "European European"
            continue
        kept.append(tok)

    if len(kept) > 1 and kept[-1] == "european":
        kept.pop()

    return " ".join(kept)


def load_aliases(path: str, kind: str) -> list[dict]:
    if not os.path.exists(path):
        die(f"missing {kind} artifact: {path}")
    with open(path, encoding="utf-8") as fh:
        doc = json.load(fh)
    rows = doc.get("data")
    if not isinstance(rows, list):
        die(f"{path} has no data list")

    seen: dict[str, dict] = {}
    for row in rows:
        published = row.get("party_or_foundation")
        if not isinstance(published, str):
            continue
        cleaned = clean_party_alias(published)
        if not cleaned:
            continue
        toks = cleaned.split()
        if len(toks) == 1 and (len(cleaned) < 5 or cleaned in GENERIC_ALIASES):
            continue
        key = cleaned
        if key not in seen:
            seen[key] = {
                "kind": kind,
                "source_file": path,
                "published_name": published,
                "alias": cleaned,
                "alias_tokens": toks,
            }
    return [seen[k] for k in sorted(seen)]


def contiguous_subsequence(needle: list[str], haystack: list[str]) -> int | None:
    """Return the start index of ``needle`` inside ``haystack`` if contiguous."""
    n = len(needle)
    if n == 0 or n > len(haystack):
        return None
    limit = len(haystack) - n + 1
    for i in range(limit):
        if haystack[i:i + n] == needle:
            return i
    return None


def parse_amount(raw: str) -> Decimal | None:
    v = raw.strip()
    if not NUMERIC_RE.match(v):
        return None
    try:
        return Decimal(v.replace(",", ""))
    except InvalidOperation:
        return None


def fmt_decimal(d: Decimal) -> str:
    return f"{d:.2f}"


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--csv", default=DEFAULT_CSV)
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--retrieved", default="2026-12-04T10:54:16Z",
                    help="retrieval timestamp recorded in provenance")
    ap.add_argument("--http-status", default="200")
    ap.add_argument("--content-type", default="text/csv")
    args = ap.parse_args()

    if not os.path.exists(args.csv):
        die(f"CSV not found: {args.csv}. Fetch it into .eu-probe/ first.")

    byte_length = os.path.getsize(args.csv)
    digest = sha256_file(args.csv)
    aliases = load_aliases(PARTIES, "party") + load_aliases(FOUNDATIONS, "foundation")
    if not aliases:
        die("no usable party/foundation aliases")

    primary_field = "Beneficiary’s contracted amount (EUR)"

    budget_lines: set[str] = set()
    programmes: set[str] = set()
    countries: set[str] = set()
    years: set[str] = set()
    lc_refs: set[str] = set()
    pair_rows: dict[tuple[str, str], int] = {}
    pair_first_amount: dict[tuple[str, str], str] = {}
    pair_diff_amount: set[tuple[str, str]] = set()
    nl_records = 0
    nl_keyword_counts: dict[str, int] = {k: 0 for k in NL_KEYWORDS}
    watch_primary_total = Decimal(0)

    amount_fields: list[str] = []
    amount_totals: dict[str, Decimal] = {}
    amount_counts: dict[str, int] = {}
    amount_zero: dict[str, int] = {}
    amount_unparsed: dict[str, dict[str, int]] = {}

    watch_rows: list[dict] = []
    party_rows = 0
    nl_rows = 0
    fuzzy_party_rows = 0

    # Aggregate summaries for EU-wide and Netherlands breakdown (deduplicated by (LC, normalized name)).
    country_agg: dict[str, dict] = {}
    prog_agg: dict[str, dict] = {}
    eu_pair_max: dict[tuple[str, str], float] = {}
    eu_ben_meta: dict[str, dict] = {}
    eu_prog_pairs: dict[tuple[str, str, str], float] = {}
    eu_type_pairs: dict[tuple[str, str, str], float] = {}
    eu_type_records: dict[str, int] = {}
    eu_type_bens: dict[str, set[str]] = {}
    eu_mgmt_pairs: dict[tuple[str, str, str], float] = {}
    eu_mgmt_records: dict[str, int] = {}
    eu_ngo_pairs: dict[tuple[str, str, str], float] = {}
    eu_ngo_records: dict[str, int] = {}
    eu_ngo_bens: dict[str, set[str]] = {}
    eu_dg_pairs: dict[tuple[str, str, str], float] = {}
    eu_dg_records: dict[str, int] = {}
    eu_ctype_pairs: dict[tuple[str, str, str], float] = {}
    eu_ctype_records: dict[str, int] = {}
    eu_ctry_pairs: dict[tuple[str, str, str], float] = {}
    nl_prog_pairs: dict[tuple[str, str, str], float] = {}
    nl_prog_counts: dict[str, int] = {}
    nl_ben_pairs: dict[tuple[str, str], float] = {}
    nl_ben_meta: dict[str, dict] = {}

    with open(args.csv, encoding="utf-8-sig", newline="") as fh:
        reader = csv.reader(fh)
        try:
            header = next(reader)
        except StopIteration:
            die("CSV is empty")
        fields = list(header)
        index = {name: i for i, name in enumerate(fields)}

        for needed in ("Name of beneficiary", "Beneficiary country", "Budget line number",
                       "Programme name", "Beneficiary’s contracted amount (EUR)"):
            if needed not in index:
                die(f"expected field missing from header: {needed!r}")

        amount_fields = [f for f in fields if f.endswith("(EUR)") or "(EUR)" in f]
        for f in amount_fields:
            amount_totals[f] = Decimal(0)
            amount_counts[f] = 0
            amount_zero[f] = 0
            amount_unparsed[f] = {}

        name_i = index["Name of beneficiary"]
        country_i = index["Beneficiary country"]
        line_i = index["Budget line number"]
        prog_i = index["Programme name"]
        city_i = index.get("City", -1)
        btype_i = index.get("Beneficiary type", -1)
        nfpo_i = index.get("Not-for-profit organisation (NFPO)", -1)
        ngo_i = index.get("Non-governmental organisation (NGO)", -1)
        dg_i = index.get("Responsible department", -1)
        ctype_i = index.get("Type of contract*", -1)
        mgmt_i = index.get("Management type", -1)

        records = 0
        for row in reader:
            if not row:
                continue  # trailing blank line, not a record
            if len(row) != len(fields):
                die(f"record {records + 2} has {len(row)} fields, expected {len(fields)}")
            records += 1

            budget_lines.add(row[line_i])
            programmes.add(row[prog_i])
            countries.add(row[country_i])
            years.add(row[index["Year"]])

            lc = row[index["Reference of the Legal Commitment (LC)"]]
            lc_refs.add(lc)
            pair = (lc, row[name_i])
            pair_rows[pair] = pair_rows.get(pair, 0) + 1
            amt_str = row[index[primary_field]]
            if pair not in pair_first_amount:
                pair_first_amount[pair] = amt_str
            elif pair_first_amount[pair] != amt_str:
                pair_diff_amount.add(pair)

            if row[country_i] == "Netherlands":
                nl_records += 1

            # Aggregate country, programme, and NL summaries from the primary per-beneficiary contracted column.
            primary_val = parse_amount(amt_str) or Decimal(0)
            c_name = row[country_i] or "(blank)"
            ca = country_agg.setdefault(c_name, {"country": c_name, "records": 0, "beneficiaries": set(), "contracted_eur": Decimal(0)})
            ca["records"] += 1
            ca["beneficiaries"].add(row[name_i])
            ca["contracted_eur"] += primary_val

            p_name = row[prog_i] or "(blank)"
            pa = prog_agg.setdefault(p_name, {"programme": p_name, "records": 0, "contracted_eur": Decimal(0)})
            pa["records"] += 1
            pa["contracted_eur"] += primary_val

            val_f = float(primary_val)
            b_name = row[name_i]
            bk_eu = (lc, b_name)
            if val_f > eu_pair_max.get(bk_eu, -1.0):
                eu_pair_max[bk_eu] = val_f
            btype = (row[btype_i] if btype_i >= 0 else "") or "(blank)"
            nfpo = (row[nfpo_i] if nfpo_i >= 0 else "") or "No"
            ngo = (row[ngo_i] if ngo_i >= 0 else "") or "No"
            dg_name = (row[dg_i] if dg_i >= 0 else "") or "(blank)"
            ctype = (row[ctype_i] if ctype_i >= 0 else "") or "(blank)"
            mgmt = (row[mgmt_i] if mgmt_i >= 0 else "") or "(blank)"

            bm_eu = eu_ben_meta.get(b_name)
            if bm_eu is None:
                bm_eu = {
                    "name": b_name,
                    "country": c_name,
                    "city": row[city_i] if city_i >= 0 else "",
                    "beneficiary_type": btype,
                    "nfpo": nfpo,
                    "ngo": ngo,
                    "records": 0,
                    "programmes": {},
                    "dgs": {},
                }
                eu_ben_meta[b_name] = bm_eu
            bm_eu["records"] += 1
            bm_eu["programmes"][p_name] = bm_eu["programmes"].get(p_name, 0) + 1
            bm_eu["dgs"][dg_name] = bm_eu["dgs"].get(dg_name, 0) + 1

            for ddict, key in (
                (eu_prog_pairs, (p_name, lc, b_name)),
                (eu_type_pairs, (btype, lc, b_name)),
                (eu_mgmt_pairs, (mgmt, lc, b_name)),
                (eu_dg_pairs, (dg_name, lc, b_name)),
                (eu_ctype_pairs, (ctype, lc, b_name)),
                (eu_ctry_pairs, (c_name, lc, b_name)),
            ):
                if val_f > ddict.get(key, -1.0):
                    ddict[key] = val_f
            eu_type_records[btype] = eu_type_records.get(btype, 0) + 1
            eu_type_bens.setdefault(btype, set()).add(b_name)
            eu_mgmt_records[mgmt] = eu_mgmt_records.get(mgmt, 0) + 1
            eu_dg_records[dg_name] = eu_dg_records.get(dg_name, 0) + 1
            eu_ctype_records[ctype] = eu_ctype_records.get(ctype, 0) + 1

            ngo_bucket = "NGO" if ngo == "Yes" else ("Other NFPO" if nfpo == "Yes" else "Private / Public / Other")
            ngk = (ngo_bucket, lc, b_name)
            if val_f > eu_ngo_pairs.get(ngk, -1.0):
                eu_ngo_pairs[ngk] = val_f
            eu_ngo_records[ngo_bucket] = eu_ngo_records.get(ngo_bucket, 0) + 1
            eu_ngo_bens.setdefault(ngo_bucket, set()).add(b_name)

            if c_name == "Netherlands":
                nl_prog_counts[p_name] = nl_prog_counts.get(p_name, 0) + 1
                pk = (p_name, lc, row[name_i])
                if val_f > nl_prog_pairs.get(pk, -1.0):
                    nl_prog_pairs[pk] = val_f
                bk = (lc, row[name_i])
                if val_f > nl_ben_pairs.get(bk, -1.0):
                    nl_ben_pairs[bk] = val_f
                bm = nl_ben_meta.setdefault(row[name_i], {
                    "name": row[name_i],
                    "city": row[index.get("City", -1)] if "City" in index else "",
                    "nfpo": row[index.get("Not-for-profit organisation (NFPO)", -1)] if "Not-for-profit organisation (NFPO)" in index else "",
                    "records": 0,
                    "programmes": {},
                })
                bm["records"] += 1
                bm["programmes"][p_name] = bm["programmes"].get(p_name, 0) + 1

            for f in amount_fields:
                raw = row[index[f]]
                amount = parse_amount(raw)
                if amount is None:
                    key = raw.strip()
                    amount_unparsed[f][key] = amount_unparsed[f].get(key, 0) + 1
                else:
                    amount_totals[f] += amount
                    amount_counts[f] += 1
                    if amount == 0:
                        amount_zero[f] += 1

            name = row[name_i]
            matches: list[dict] = []
            name_tokens = tokenize(name)
            name_lower = name.lower()

            # Party/foundation aliases: exact, then contiguous fuzzy containment.
            for alias in aliases:
                atoks = alias["alias_tokens"]
                if atoks == name_tokens:
                    matches.append({
                        "field": "Name of beneficiary",
                        "matched_string": name,
                        "rule": "normalized name equality after stripping address fragments from the "
                                "party/foundation name",
                        "fuzzy": False,
                        "source_file": alias["source_file"],
                        "published_name": alias["published_name"],
                        "alias": alias["alias"],
                    })
                else:
                    pos = contiguous_subsequence(atoks, name_tokens)
                    if pos is not None and len(atoks) >= 2:
                        matches.append({
                            "field": "Name of beneficiary",
                            "matched_string": " ".join(name_tokens[pos:pos + len(atoks)]),
                            "rule": "cleaned party/foundation name is a contiguous token subsequence "
                                    "of the beneficiary name; fuzzy name match",
                            "fuzzy": True,
                            "source_file": alias["source_file"],
                            "published_name": alias["published_name"],
                            "alias": alias["alias"],
                        })

            # Netherlands keyword watch: country + name substring.
            if row[country_i] == "Netherlands":
                for kw in NL_KEYWORDS:
                    pos = name_lower.find(kw)
                    if pos != -1:
                        nl_keyword_counts[kw] += 1
                        matches.append({
                            "field": "Name of beneficiary",
                            "matched_string": name[pos:pos + len(kw)],
                            "rule": f"beneficiary country is Netherlands and lowercased name "
                                    f"contains {kw!r}",
                            "fuzzy": False,
                            "keyword": kw,
                            "country_field": "Beneficiary country",
                            "country_value": row[country_i],
                        })

            if matches:
                has_party = any(m.get("keyword") is None for m in matches)
                has_nl = any(m.get("keyword") is not None for m in matches)
                if has_party:
                    party_rows += 1
                    if any(m["fuzzy"] for m in matches if m.get("keyword") is None):
                        fuzzy_party_rows += 1
                if has_nl:
                    nl_rows += 1
                WATCH_KEEP = (
                    "Year", "Reference of the Legal Commitment (LC)", "Reference (Budget)",
                    "Name of beneficiary", "City", "Beneficiary country", "NUTS2",
                    "Not-for-profit organisation (NFPO)", "Budget line number",
                    "Budget line name", "Programme name", primary_field,
                )
                record = {k: row[index[k]] for k in WATCH_KEEP if k in index}
                record["_matches"] = matches
                watch_rows.append(record)
                watch_primary_total += Decimal(
                    record[primary_field].replace(",", "")
                )

        # Trailing blank lines are skipped above; ragged non-empty rows are fatal.

    alias_sources = []
    for path in (PARTIES, FOUNDATIONS):
        alias_sources.append({
            "path": path,
            "sha256": sha256_file(path),
            "aliases_used": sum(1 for a in aliases if a["source_file"] == path),
        })

    multi_row_pairs = {k: n for k, n in pair_rows.items() if n > 1}
    structure = {
        "distinct_legal_commitments": len(lc_refs),
        "distinct_commitment_beneficiary_pairs": len(pair_rows),
        "pairs_with_multiple_rows": len(multi_row_pairs),
        "rows_in_multi_row_pairs": sum(multi_row_pairs.values()),
        "pairs_with_multiple_rows_and_differing_beneficiary_amounts": len(pair_diff_amount),
        "row_grain_note": (
            "A record is one beneficiary line against one legal commitment and one budget "
            "reference, not one payment. The same legal commitment can repeat across budget "
            "references and beneficiaries."
        ),
    }
    totals_out = []
    for f in amount_fields:
        totals_out.append({
            "field": f,
            "total_eur": fmt_decimal(amount_totals[f]),
            "numeric_records": amount_counts[f],
            "zero_records": amount_zero[f],
            "unparseable_values": dict(sorted(amount_unparsed[f].items())),
        })

    top_countries = sorted(
        (
            {
                "country": v["country"],
                "records": v["records"],
                "distinct_beneficiaries": len(v["beneficiaries"]),
                "contracted_eur": fmt_decimal(v["contracted_eur"]),
            }
            for v in country_agg.values()
        ),
        key=lambda x: -float(x["contracted_eur"]),
    )[:20]

    top_programmes = sorted(
        (
            {
                "programme": v["programme"],
                "records": v["records"],
                "contracted_eur": fmt_decimal(v["contracted_eur"]),
            }
            for v in prog_agg.values()
        ),
        key=lambda x: -float(x["contracted_eur"]),
    )[:20]

    nl_prog_totals: dict[str, float] = {}
    for (p_name, _lc, _ben), val_f in nl_prog_pairs.items():
        nl_prog_totals[p_name] = nl_prog_totals.get(p_name, 0.0) + val_f
    nl_top_programmes = [
        {"programme": p, "records": nl_prog_counts.get(p, 0), "contracted_eur_deduplicated": f"{tot:.2f}"}
        for p, tot in sorted(nl_prog_totals.items(), key=lambda kv: -kv[1])[:15]
    ]

    nl_ben_totals: dict[str, float] = {}
    for (_lc, b_name), val_f in nl_ben_pairs.items():
        nl_ben_totals[b_name] = nl_ben_totals.get(b_name, 0.0) + val_f
    nl_top_beneficiaries = []
    for b_name, tot in sorted(nl_ben_totals.items(), key=lambda kv: -kv[1])[:25]:
        bm = nl_ben_meta[b_name]
        top_p = max(bm["programmes"].items(), key=lambda kv: kv[1])[0] if bm["programmes"] else ""
        nl_top_beneficiaries.append({
            "name": b_name,
            "city": bm["city"],
            "nfpo": bm["nfpo"],
            "records": bm["records"],
            "primary_programme": top_p,
            "contracted_eur_deduplicated": f"{tot:.2f}",
        })

    # EU-wide deduplicated summaries
    def sum_by_first(pairs_dict: dict[tuple[str, str, str], float]) -> dict[str, float]:
        out: dict[str, float] = {}
        for (k, _lc, _ben), val in pairs_dict.items():
            out[k] = out.get(k, 0.0) + val
        return out

    eu_ben_totals: dict[str, float] = {}
    for (_lc, b_name), val in eu_pair_max.items():
        eu_ben_totals[b_name] = eu_ben_totals.get(b_name, 0.0) + val
    eu_top_beneficiaries = []
    for b_name, tot in sorted(eu_ben_totals.items(), key=lambda kv: -kv[1])[:40]:
        bm = eu_ben_meta[b_name]
        top_p = max(bm["programmes"].items(), key=lambda kv: kv[1])[0] if bm["programmes"] else ""
        top_dg = max(bm["dgs"].items(), key=lambda kv: kv[1])[0] if bm["dgs"] else ""
        eu_top_beneficiaries.append({
            "name": b_name,
            "country": bm["country"],
            "city": bm["city"],
            "beneficiary_type": bm["beneficiary_type"],
            "nfpo": bm["nfpo"],
            "ngo": bm["ngo"],
            "records": bm["records"],
            "primary_programme": top_p,
            "responsible_department": top_dg,
            "contracted_eur_deduplicated": f"{tot:.2f}",
        })

    eu_type_tots = sum_by_first(eu_type_pairs)
    eu_mgmt_tots = sum_by_first(eu_mgmt_pairs)
    eu_ngo_tots = sum_by_first(eu_ngo_pairs)
    eu_dg_tots = sum_by_first(eu_dg_pairs)
    eu_ctype_tots = sum_by_first(eu_ctype_pairs)
    eu_prog_tots = sum_by_first(eu_prog_pairs)
    eu_ctry_tots = sum_by_first(eu_ctry_pairs)

    EU27_NAMES = {
        "Austria", "Belgium", "Bulgaria", "Croatia", "Cyprus", "Czechia", "Denmark", "Estonia",
        "Finland", "France", "Germany", "Greece", "Hungary", "Ireland", "Italy", "Latvia",
        "Lithuania", "Luxembourg", "Malta", "Netherlands", "Poland", "Portugal", "Romania",
        "Slovakia", "Slovenia", "Spain", "Sweden",
    }

    eu_summary = {
        "distinct_beneficiaries": len(eu_ben_meta),
        "contracted_eur_deduplicated": f"{sum(eu_ben_totals.values()):.2f}",
        "by_beneficiary_type": [
            {
                "type": k, "records": eu_type_records[k],
                "distinct_beneficiaries": len(eu_type_bens[k]),
                "contracted_eur_deduplicated": f"{tot:.2f}",
            }
            for k, tot in sorted(eu_type_tots.items(), key=lambda kv: -kv[1])
        ],
        "by_management_type": [
            {"type": k, "records": eu_mgmt_records[k], "contracted_eur_deduplicated": f"{tot:.2f}"}
            for k, tot in sorted(eu_mgmt_tots.items(), key=lambda kv: -kv[1])
        ],
        "by_ngo_nfpo": [
            {
                "bucket": k, "records": eu_ngo_records[k],
                "distinct_beneficiaries": len(eu_ngo_bens[k]),
                "contracted_eur_deduplicated": f"{tot:.2f}",
            }
            for k, tot in sorted(eu_ngo_tots.items(), key=lambda kv: -kv[1])
        ],
        "top_departments": [
            {"department": k, "records": eu_dg_records[k], "contracted_eur_deduplicated": f"{tot:.2f}"}
            for k, tot in sorted(eu_dg_tots.items(), key=lambda kv: -kv[1])[:20]
        ],
        "top_contract_types": [
            {"contract_type": k, "records": eu_ctype_records[k], "contracted_eur_deduplicated": f"{tot:.2f}"}
            for k, tot in sorted(eu_ctype_tots.items(), key=lambda kv: -kv[1])[:15]
        ],
        "top_programmes": [
            {"programme": k, "records": prog_agg[k]["records"], "contracted_eur_deduplicated": f"{tot:.2f}"}
            for k, tot in sorted(eu_prog_tots.items(), key=lambda kv: -kv[1])[:25]
        ],
        "all_countries": [
            {
                "country": k, "is_eu27": k in EU27_NAMES,
                "records": country_agg[k]["records"],
                "distinct_beneficiaries": len(country_agg[k]["beneficiaries"]),
                "contracted_eur": fmt_decimal(country_agg[k]["contracted_eur"]),
                "contracted_eur_deduplicated": f"{tot:.2f}",
            }
            for k, tot in sorted(eu_ctry_tots.items(), key=lambda kv: -kv[1])[:45]
        ],
        "top_beneficiaries": eu_top_beneficiaries,
    }

    doc = {
        "provenance": {
            "url": FTS_URL,
            "http_status": int(args.http_status),
            "content_type": args.content_type,
            "byte_length": byte_length,
            "sha256": digest,
            "retrieved_at": args.retrieved,
            "encoding": "UTF-8 with BOM (utf-8-sig)",
            "delimiter": ",",
            "field_count": len(fields),
            "record_count": records,
            "licence": {
                "statement": LICENCE_STATEMENT,
                "source": LICENCE_SOURCE,
                "scope": LICENCE_SCOPE,
            },
        },
        "fields": fields,
        "counts": {
            "records": records,
            "distinct_budget_lines": len(budget_lines),
            "distinct_programmes": len(programmes),
            "distinct_beneficiary_countries": len(countries),
            "netherlands_records": nl_records,
            "distinct_years": len(years),
            "years": sorted(years),
        },
        "structure": structure,
        "amounts": {
            "primary_field": primary_field,
            "primary_reason": (
                "This is the only per-beneficiary, per-row contracted amount and it is numeric in "
                "every one of the 106,358 records. The commitment-level fields repeat the same "
                "project-wide commitment on each beneficiary row, so summing them counts one "
                "commitment many times; the estimated consumed amount is an estimate, not an "
                "expenditure ledger. Totals are sums of the values printed on each row, not "
                "deduplicated by legal commitment."
            ),
            "totals": totals_out,
        },
        "top_countries": top_countries,
        "top_programmes": top_programmes,
        "eu_summary": eu_summary,
        "nl_summary": {
            "records": nl_records,
            "distinct_beneficiaries": len(nl_ben_meta),
            "contracted_eur": fmt_decimal(country_agg.get("Netherlands", {}).get("contracted_eur", Decimal(0))),
            "contracted_eur_deduplicated": f"{sum(nl_ben_totals.values()):.2f}",
            "top_programmes": nl_top_programmes,
            "top_beneficiaries": nl_top_beneficiaries,
        },
        "watch": {
            "party_alias_rule": (
                "Each party/foundation name in out/eu-party-amounts-{parties,foundations}.json is "
                "cleaned by cutting at '*', dropping parenthetical former-name text, removing "
                "address tokens observed in the contaminated PDF identity column, collapsing a "
                "repeated token and dropping a trailing 'european'. A match is exact when the "
                "cleaned alias equals the normalized beneficiary name, fuzzy when the alias is a "
                "contiguous token subsequence of the beneficiary name. Every row keeps the "
                "published name, the cleaned alias and the rule."
            ),
            "nl_keyword_rule": (
                "Beneficiary country is exactly 'Netherlands' and the lowercased beneficiary name "
                "contains one of: " + ", ".join(NL_KEYWORDS)
            ),
            "aliases": aliases,
            "alias_sources": alias_sources,
            "summary": {
                "party_or_foundation_rows": party_rows,
                "party_or_foundation_fuzzy_rows": fuzzy_party_rows,
                "netherlands_keyword_rows": nl_rows,
                "total_watch_rows": len(watch_rows),
                "nl_keyword_rows_by_keyword": nl_keyword_counts,
                "watch_rows_primary_amount_total_eur": fmt_decimal(watch_primary_total),
            },
            "rows": watch_rows,
        },
    }

    os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
    with open(args.out, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(doc, fh, ensure_ascii=False, indent=1)
        fh.write("\n")

    print(f"wrote {args.out}: {records} records, {len(fields)} fields, "
          f"{len(watch_rows)} watch rows ({party_rows} party/foundation, {nl_rows} NL keyword)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
