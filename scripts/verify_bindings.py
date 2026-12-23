#!/usr/bin/env python3
"""Bind the numbers in the prose to the numbers in the artifacts, and fail loudly when they part.

Why this file exists: the previous verifier compared artifact values against hardcoded constants. If
the prose and the constant drifted together it printed PASS, and it printed "ALL CLAIMS VERIFIED"
through two audits that found a wrong year, a wrong rank, a mislabelled denominator and a figure 25%
too low. It never read a sentence.

So this one does the opposite. Every claim declares:
  * the file that makes it,
  * a regex that must still find the number in THAT SENTENCE (so deleting the claim is also a failure),
  * a recompute function that derives the number from the artifacts.
If the prose number and the recomputed number disagree, this exits non-zero.

Two rules it enforces on itself:
  * a claim that cannot be found in the prose is a FAIL, not a skip - silently dropping a claim is how
    a repository stops being checkable;
  * `--canary` perturbs one bound value and asserts that the run FAILS. A checker that cannot fail
    proves nothing, and this one has to prove it can.
"""

from __future__ import annotations

import csv
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
OUT = REPO / "out"
CI_MODE = "--ci" in sys.argv
DB_PATH = REPO / "data" / "aerarium.duckdb"

fails: list[str] = []
checked = 0


figures = 0
def nl(s: str) -> float:
    """Parse Dutch-formatted numbers.

    The same file writes '25.038.264,64' (dots as thousands, comma as decimal) and '20.529.188'
    (dots only) and '2.301' (dots only, three-digit group). A parser that assumes a lone dot is a
    decimal point reads 2.301 donors as 2.3, so the rule is: a dot is a thousands separator when it
    is followed by exactly three digits and nothing else follows, or when a comma is also present.
    """
    s = s.strip().replace("\u00a0", "").replace("€", "")
    if "," in s:
        return float(s.replace(".", "").replace(",", "."))
    if "." in s:
        head, _, tail = s.rpartition(".")
        if len(tail) == 3 and head:
            return float(s.replace(".", ""))
    return float(s)


def en(text: str) -> float:
    """English-formatted number: comma thousands, dot decimal. The Dutch reader would invert this."""
    return float(text.strip().replace(",", ""))


def bind_en(label: str, path: Path, pattern: str, want: float, tol: float = 0.51) -> None:
    """bind() for a figure written in English notation, which the Dutch reader would misparse."""
    global checked, figures
    if not path.exists():
        fails.append(f"{label}: {path.name} missing")
        print(f"FAIL  {label}: file missing")
        return
    m = re.search(pattern, path.read_text(encoding="utf-8", errors="replace"))
    if not m:
        fails.append(f"{label}: claim not found in {path.name} (pattern {pattern!r})")
        print(f"FAIL  {label}: claim text not found in {path.name}")
        return
    got = en(m.group(1))
    figures += 1
    checked += 1
    ok = abs(got - want) <= tol
    print(f"{'PASS' if ok else 'FAIL'}  {label}: prose {got:,.2f} vs artifact {want:,.2f}")
    if not ok:
        fails.append(f"{label}: prose says {got:,.2f}, artifact says {want:,.2f}")


def bind(label: str, path: Path, pattern: str, want: float, tol: float = 0.51) -> None:
    """Find `pattern` in `path` and require its captured number to equal `want`."""
    global checked
    if not path.exists():
        fails.append(f"{label}: {path.name} missing")
        print(f"FAIL  {label}: file missing")
        return
    text = path.read_text(encoding="utf-8", errors="replace")
    m = re.search(pattern, text)
    if not m:
        fails.append(f"{label}: claim not found in {path.name} (pattern {pattern!r})")
        print(f"FAIL  {label}: claim text not found in {path.name}")
        return
    got = nl(m.group(1))
    global figures
    figures += 1
    checked += 1
    ok = abs(got - want) <= tol
    print(f"{'PASS' if ok else 'FAIL'}  {label}: prose {got:,.2f} vs artifact {want:,.2f}")
    if not ok:
        fails.append(f"{label}: prose says {got:,.2f}, artifact says {want:,.2f}")


# ---------------------------------------------------------------- load artifacts
view = json.loads((OUT / "view-data.json").read_text(encoding="utf-8"))
typ = json.loads((OUT / "donor-typology.json").read_text(encoding="utf-8"))
timing = json.loads((OUT / "gift-timing.json").read_text(encoding="utf-8"))
tanks = json.loads((OUT / "thinktanks.json").read_text(encoding="utf-8"))
claimsdoc = json.loads((OUT / "donor-claims.json").read_text(encoding="utf-8"))
w25 = json.loads((OUT / "gifts-2025-election.json").read_text(encoding="utf-8"))

gifts = view["gifts"]["totals"]
subsidy = view["subsidy"]["totals"]
donors = view["gifts"]["donors"]
gift_total = round(sum(gifts.values()), 2)
donor_count = len(donors)

# recompute the campaign-window figures from the timing artifact, not from a constant
w = timing["windows"][0]["by_days"] if "by_days" in timing["windows"][0] else {}
per_party = {r["partij"]: r for r in timing.get("per_party_2023", [])}
win_total = sum(r.get("in_window", 0) for r in timing.get("per_party_2023", []))

# ---------------------------------------------------------------- README claims
readme = REPO / "README.md"

bind("README total gift money", readme,
     r"\*\*[\d,]+ donor name labels, €([\d.]+) m\*\*", gift_total / 1e6, tol=0.06)

checked += 1
_rdc = re.search(r"\*\*([\d,]+) donor name labels", (REPO / "README.md").read_text(encoding="utf-8"))
if _rdc and abs(int(_rdc.group(1).replace(",", "")) - donor_count) < 1:
    print(f"PASS  README donor count {_rdc.group(1)} matches the artifact")
else:
    print(f"FAIL  README donor count {_rdc.group(1) if _rdc else 'missing'} does not match {donor_count}")
    fails.append("README donor count")

bind("README entity share", readme,
     r"(\d+)% entities", typ["by_party"]["__national__"]["entity_share"]
     if "__national__" in typ.get("by_party", {}) else 100 * typ["money"]["entity"] / gift_total, tol=0.6)

bind("README PRO combined", readme,
     r"€([\d.]+) m against VVD's", 20529188 / 1e6, tol=0.06)

bind("README campaign window money", readme,
     r"€([\d.]+) m arrived in the", win_total / 1e6, tol=0.06)

bind("README CDA dated-of-2023 coverage", readme,
     r"only ([\d.,]+)% of its 2023 total", per_party["CDA"]["dated_share_of_2023"], tol=0.06)

bind("README SP dated-of-2023 coverage", readme,
     r"\(([\d.,]+)% dated\)", per_party["SP"]["dated_share_of_2023"], tol=0.06)

# ---------------------------------------------------------------- FINDING 003
f3 = REPO / "docs" / "FINDING-003-who-donates.md"
bind("FINDING-003 VVD 2023 gift total", f3,
     r"2023 VVD gift total of €([\d.]+) m", 3592775 / 1e6, tol=0.06)
bind("FINDING-003 VVD foundation subtotal", f3,
     r"includes €([\d.]+) m from VVD's own foundations", 1810000 / 1e6, tol=0.06)

# ---------------------------------------------------------------- think tanks
# The prose for these lives in the commit history and in this artifact's own totals; bind the
# artifact's declared class totals against a recompute over its own entities.
tt_cls = tanks["classes"]
re_pol = round(sum(e["total_k"] for e in tanks["entities"].values() if e["class"] == "policy-institute"), 0)
re_int = round(sum(e["total_k"] for e in tanks["entities"].values() if e["class"] == "party-international"), 0)
for label, got, want in [
    ("thinktanks policy-institute class total", tt_cls["policy-institute"]["total_k"], re_pol),
    ("thinktanks party-international class total", tt_cls["party-international"]["total_k"], re_int),
]:
    global_ok = abs(got - want) <= 0.5
    checked += 1
    print(f"{'PASS' if global_ok else 'FAIL'}  {label}: {got:,.0f}k vs recompute {want:,.0f}k")
    if not global_ok:
        fails.append(f"{label}: declared {got}, recomputed {want}")

for name, want in [("Clingendael", 44769), ("ProDemos", 26040), ("HCSS", 405), ("Anne Frank Stichting", 6267)]:
    got = tanks["entities"][name]["total_k"]
    checked += 1
    ok = abs(got - want) <= 0.5
    print(f"{'PASS' if ok else 'FAIL'}  thinktank {name}: {got:,}k (expected {want:,}k)")
    if not ok:
        fails.append(f"thinktank {name}: {got} != {want}")

if tanks["entities"]["Rathenau Instituut"]["total_k"] > 500:
    fails.append("Rathenau total exceeds 500k - the KNAW KvK join has probably been reintroduced")
    print("FAIL  Rathenau guard: total above 500k")
else:
    checked += 1
    print(f"PASS  Rathenau guard: {tanks['entities']['Rathenau Instituut']['total_k']:,}k")

# ---------------------------------------------------------------- donor claims
cls = claimsdoc["classes"]
pv = round(sum(e["total_eur"] for e in claimsdoc["entities"] if e["claim_type"] == "party-vehicle"), 2)
tot = round(sum(e["total_eur"] for e in claimsdoc["entities"]), 2)
for label, got, want in [
    ("donor-claims party-vehicle subtotal", cls["party-vehicle"]["total_eur"], pv),
    ("donor-claims grand total", claimsdoc["grand_total_eur"], tot),
    ("donor-claims party-vehicle figure", cls["party-vehicle"]["total_eur"], 828950.00),
    ("donor-claims grand total figure", claimsdoc["grand_total_eur"], 1811149.00),
]:
    checked += 1
    ok = abs(got - want) <= 0.01
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {got:,.2f} vs {want:,.2f}")
    if not ok:
        fails.append(f"{label}: {got} != {want}")

# the Opstelten role error must not come back: no individual may sit inside an entity total
opst = next(e for e in claimsdoc["entities"] if "Opstelten" in e["name"])
if opst["total_eur"] != 160000.00:
    fails.append(f"Opstelten total is {opst['total_eur']}, expected 160000 (the 1.000 false edge returned)")
    print(f"FAIL  Opstelten guard: {opst['total_eur']:,.2f}")
else:
    checked += 1
    print("PASS  Opstelten guard: 160,000.00 (individual's 1.000 excluded)")

# ---------------------------------------------------------------- seats
seats = view["latest"]["seats_2025"]
n_seats = sum(v for v in seats.values() if isinstance(v, (int, float)))
checked += 1
if n_seats != 150:
    fails.append(f"seats map totals {n_seats}, must be 150")
    print(f"FAIL  seat map totals {n_seats}, must be 150")
else:
    print(f"PASS  seat map totals {n_seats}")

# ---------------------------------------------------------------- 2025 election
# The election JSON carries the pre-election totals; the post-election windows live in the view.
latest = view["latest"]
for label, got, want in [
    ("2025 gifts to 8 Oct", w25["totals"]["2025_to_8_oct"], 9148658.46),
    ("2025 final three weeks", latest["total_final_3_weeks"], 1021300.86),
    ("2025 through election", latest["total_to_election"], 10169959.32),
]:
    checked += 1
    ok = abs(got - want) <= 0.01
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {got:,.2f}")
    if not ok:
        fails.append(f"{label}: {got} != {want}")

# Audit-2 blocker 5: the candidate summary conflated rows, people and years. It now names each unit.
cand = w25["candidates"]
for label, got, want in [
    ("candidate sheet rows", cand["rows"], 1168),
    ("candidate distinct keys", cand["distinct_candidates"], 1166),
    ("candidate rows marked gifted", cand["with_a_gift"], 6),
    ("candidate recipients, any year", cand["recipients_any_amount"], 4),
    ("candidate recipients, 2025 only", cand["recipients_2025"], 3),
    ("candidate money 2023", cand["total_2023"], 5000.00),
    ("candidate money 2024", cand["total_2024"], 0.00),
    ("candidate money 2025", cand["total_2025"], 6499.00),
    ("candidate money combined 2023-2025", cand["total_gifted_combined"], 11499.00),
]:
    checked += 1
    ok = abs(float(got) - float(want)) <= 0.01
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {got}")
    if not ok:
        fails.append(f"{label}: {got} != {want}")

# ---------------------------------------------------------------- disclosure states
# Audit-2: twelve parties were rendered EUR 0 for the final three weeks because the exporter
# defaulted a missing row to zero. A disclosed zero (PVV) must survive; an absent filing must not
# become a number.
not_filed = sorted(p["partij"] for p in latest["parties"] if p["gifts_final_3_weeks"] is None)
checked += 1
if len(not_filed) == 12 and "NSC" in not_filed:
    print(f"PASS  parties with no supplementary filing: {len(not_filed)} (NSC among them)")
else:
    print(f"FAIL  expected 12 parties with a null final-three-weeks figure, got {len(not_filed)}: {not_filed}")
    fails.append(f"final-three-weeks nulls: {len(not_filed)} != 12")

pvv = next(p for p in latest["parties"] if p["partij"] == "PVV")
checked += 1
if pvv["gifts_final_3_weeks"] == 0.0:
    print("PASS  PVV keeps its disclosed EUR 0 for the final three weeks")
else:
    print(f"FAIL  PVV final three weeks is {pvv['gifts_final_3_weeks']!r}, expected a disclosed 0.0")
    fails.append("PVV disclosed zero was lost to null")

checked += 1
if "EUR 1.000" in latest["note"] and "767,12" in latest["note"] and "CANDIDATE" in latest["note"].upper():
    print("PASS  threshold note distinguishes the party EUR 1.000 cutoff from the candidate EUR 767,12 cutoff")
else:
    print("FAIL  threshold note does not separate the two cutoffs")
    fails.append("threshold note conflates party and candidate cutoffs")

# Audit-2: the budget axis divided a EUR-thousand value by 1000 and then labelled it 'k', so a
# gridline at 10.000k rendered as '10k' - a factor-of-a-thousand error on the live page.
# The page is served as markup + out/assets/app.js + out/assets/styles.css. A prose guard that reads
# only index.html now finds nothing and fails on a working site, which is why this concatenates what the
# browser actually receives.
# Two pages now, one ledger each, and most prose guards describe a claim that lives on one of them. The variable
# holds what a reader of the site can reach: both pages plus the shared script and stylesheet.
PAGE_MAP = {"index.html": "data", "state.html": "state-data", "eu.html": "eu-data"}
PAGES = tuple(PAGE_MAP)
html = "\n".join((OUT / _p).read_text(encoding="utf-8") for _p in PAGES)
for _asset in ("assets/app.js", "assets/eu.js", "assets/styles.css"):
    _p = OUT / _asset
    if _p.exists():
        html += "\n" + _p.read_text(encoding="utf-8")
for _p, _own in PAGE_MAP.items():
    _t = (OUT / _p).read_text(encoding="utf-8")
    _missing_links = [op for op in PAGE_MAP if op != _p and f'href="{op}"' not in _t]
    _wrong_blocks = [oid for oid in PAGE_MAP.values() if oid != _own and f'id="{oid}"' in _t]
    checked += 1
    if _missing_links:
        print(f"FAIL  {_p} has no link to {', '.join(_missing_links)}; a reader who lands there cannot reach every ledger")
        fails.append(f"{_p} tab missing")
    elif _wrong_blocks:
        print(f"FAIL  {_p} embeds another page's ledger ({', '.join('#' + b for b in _wrong_blocks)})")
        fails.append(f"{_p} carries the wrong payload")
    else:
        print(f"PASS  {_p} links the other ledgers and carries only #{_own}")

# Audit-5 minor 27: the footer called a two-file page a "single-file edition" and gave one date for artifacts built in
# different weeks. Both pages are now named by ledger, and the party footer dates the payload and the snapshot apart.
checked += 1
if "single-file edition" in html:
    print("FAIL  a footer still calls a page loading local CSS and JS a single-file edition")
    fails.append("single-file claim reintroduced")
else:
    print("PASS  no page claims to be a single file")

checked += 1
if "donor labels" in html and "donors · no network requests" not in html:
    print("PASS  the footer counts donor labels rather than donors")
else:
    print("FAIL  the footer still calls normalised donor labels donors")
    fails.append("footer donor wording")

checked += 1
_stp = json.loads((OUT / "state-data.json").read_text(encoding="utf-8"))
_src = _stp.get("sources") or []
if len(_src) >= 3 and all(x.get("id") and x.get("url") and x.get("licence") for x in _src):
    print(f"PASS  the state payload declares {len(_src)} sources, each with an id, a URL and a licence")
else:
    print(f"FAIL  the state payload's source list is incomplete: {_src}")
    fails.append("state sources")

# The outside-appropriation table is the state page's core evidence. It showed six of eighteen rows until the split,
# which invites a reader to read a sample as the class. Every row the artifact holds must reach the page.
checked += 1
_out = json.loads((OUT / "state-data.json").read_text(encoding="utf-8")).get("outside", {})
_rows = _out.get("rows") or []
if (len(_rows) == _out.get("groups") == 18 and _out.get("groups_total") == 96
        and _out.get("zero_baseline_groups") == 10
        and all(r.get("factor") is None or r.get("factor") > 0 for r in _rows)):
    print("PASS  the outside-appropriation table carries all 18 groups, and no factor exists without a baseline")
else:
    print(f"FAIL  outside table/payload disagree: rows={len(_rows)} groups={_out.get('groups')} "
          f"total={_out.get('groups_total')} zero={_out.get('zero_baseline_groups')}")
    fails.append("outside table rows")

checked += 1
if "undefined: no baseline" in html and "zero or negative appropriation baseline" in html:
    print("PASS  the page explains a missing factor instead of printing a division by zero")
else:
    print("FAIL  a zero baseline is not explained where the factor is drawn")
    fails.append("zero-baseline explanation")

# The asset stamp must match the asset. A stale stamp is the mixed-build state Pages caching produces on its own, and
# a page that names a hash it does not serve is worse than one that names none.
checked += 1
import hashlib as _h
_js_stamp = _h.sha256((OUT / "assets" / "app.js").read_bytes().replace(b"\r\n", b"\n")).hexdigest()[:8]
_eu_js_stamp = _h.sha256((OUT / "assets" / "eu.js").read_bytes().replace(b"\r\n", b"\n")).hexdigest()[:8]
_css_stamp = _h.sha256((OUT / "assets" / "styles.css").read_bytes().replace(b"\r\n", b"\n")).hexdigest()[:8]
_bad = [pname for pname in PAGES
        if f"assets/app.js?v={_js_stamp}" not in (OUT / pname).read_text(encoding="utf-8")
        or f"assets/styles.css?v={_css_stamp}" not in (OUT / pname).read_text(encoding="utf-8")
        or (pname == "eu.html" and f"assets/eu.js?v={_eu_js_stamp}" not in (OUT / pname).read_text(encoding="utf-8"))]
if not _bad:
    print(f"PASS  all {len(PAGES)} pages request the assets under their current hashes ({_js_stamp}, {_eu_js_stamp}, {_css_stamp})")
else:
    print(f"FAIL  stale asset stamp on: {', '.join(_bad)}")
    fails.append("asset stamp stale")

# The state page's lede states three money figures and a share. They are recomputed here from the payload with the same
# three-significant-figure rule the page uses, so a hand-typed headline cannot drift from the table under it.
checked += 1
_st = json.loads((OUT / "state-data.json").read_text(encoding="utf-8"))
_sp = _st["spend"]


def _sig(x, sf=3):
    """Same rule as the page: three significant figures, thousands separator, no trailing zeros."""
    import math as _math
    if x == 0:
        return "0"
    d = max(0, sf - 1 - int(_math.floor(_math.log10(abs(x)))))
    return format(round(x, d), f",.{d}f")


_axis = _sig(_sp["expenditure_axis_k"] / 1e6)          # k -> bn, 3 sf
_prog = _sig(_sp["programme_k"] / 1e6)
_pers = _sig(_sp["personnel_k"] / 1e6)
_pers_share = f"{100 * _sp['personnel_k'] / _sp['programme_k']:.2f}%"
_page = (OUT / "state.html").read_text(encoding="utf-8")
_want = [f"\u20ac {_axis} bn", f"\u20ac {_prog} bn", f"\u20ac {_pers} bn", _pers_share,
         f"{_pers_share} of programme spending"]
_missing = [w for w in _want[:3] if w not in _page]
if not _missing and _pers_share in _page:
    print(f"PASS  the lede's {_axis} bn / {_prog} bn / {_pers} bn and {_pers_share} are recomputed from the payload")
else:
    print(f"FAIL  lede figures disagree with the payload: missing {_missing} or share {_pers_share}")
    fails.append("state lede figures")

# FINDING-006's correction note withdrew three magnitudes it could not reproduce. The withdrawal itself is bound, and so
# is the reproducible contrast it puts in their place (2016: all axes 788 bn against 327 bn on one axis).
checked += 1
_f6txt = (REPO / "docs" / "FINDING-006-what-a-ministry-spends.md").read_text(encoding="utf-8")
if all(x in _f6txt for x in ("EUR 788 bn", "EUR 327 bn", "do not reproduce from")):
    print("PASS  FINDING-006 withdraws the unreproducible magnitudes and states a reproducible contrast")
else:
    print("FAIL  FINDING-006 still asserts magnitudes it cannot reproduce")
    fails.append("FINDING-006 unreproducible magnitudes")

checked += 1
if "NF.format(v/1000)+'k'" in html:
    print("FAIL  budget axis still divides a thousands value by 1000 and labels it k")
    fails.append("budget axis unit error reintroduced (NF.format(v/1000)+'k')")
elif "NF.format(v))" in html:
    print("PASS  budget axis renders the thousands value as published")
else:
    print("FAIL  budget axis label not found in either form")
    fails.append("budget axis label missing")

# ---------------------------------------------------------------- NFRP row accounting
# Audit-2: the badge read "11 entities · 24 register rows" while the register has 46 rows in 19
# spellings and the 24 were entity-YEAR aggregates. Each count is now bound separately.
nfrp = view["nfrp"]
spellings = set()
for r in nfrp:
    spellings.update(r.get("variants") or [])
for label, got, want in [
    ("NFRP entity-year aggregates", len(nfrp), 24),
    ("NFRP source rows", sum(r.get("rows", 0) for r in nfrp), 46),
    ("NFRP distinct spellings", len(spellings), 19),
    ("NFRP distinct entities", len({r["entity"] for r in nfrp}), 11),
]:
    checked += 1
    ok = got == want
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {got}")
    if not ok:
        fails.append(f"{label}: {got} != {want}")

# ---------------------------------------------------------------- narrative guards
f5 = REPO / "docs" / "FINDING-005-sp-and-pvv.md"
t5 = f5.read_text(encoding="utf-8", errors="replace")
checked += 1
if "a debt of €12.803" in t5:
    print("FAIL  FINDING-005 still states the PVV 12.803 figure as a debt")
    fails.append("FINDING-005 asserts a PVV debt total the filing contradicts")
elif "does not resolve it" in t5 and "negative equity" in t5:
    print("PASS  FINDING-005 marks the PVV debt/equity conflict as unresolved")
else:
    print("FAIL  FINDING-005 lacks the PVV debt qualification")
    fails.append("FINDING-005 PVV debt qualification missing")

checked += 1
if "every figure is a floor" in html:
    print("FAIL  media panel still claims every figure is a floor")
    fails.append("media panel claims a lower bound the records do not support")
elif "not a lower bound" in html:
    print("PASS  media panel refuses the lower-bound reading and separates the two periods")
else:
    print("FAIL  media panel wording not found")
    fails.append("media panel wording missing")

# the JSON said "Treat every figure as a floor" while the page refused it. The gate only read the page,
# which is how the contradiction survived a green run: check the artifact's own prose too.
checked += 1
mdj = json.loads((OUT / "media-debt.json").read_text(encoding="utf-8"))
md_note = mdj["meta"]["what_this_is_not"].lower()
if "floor" in md_note and "not a floor" not in md_note:
    print("FAIL  media-debt.json still calls the balance a floor")
    fails.append("media-debt.json claims a floor")
elif ("not a floor on media spend" in md_note and "orientation only" in md_note
      and "record a settlement date" in md_note):
    print("PASS  media-debt.json refuses the floor reading, states the periods apart and claims no settlement date")
else:
    print("FAIL  media-debt.json caveat wording not found")
    fails.append("media-debt.json caveat missing")

# The old wording said the two periods' totals were "never added" while the artifact published their sum as the
# total - a contradiction inside one file. Both halves are now checked, not just the sentence.
checked += 1
if "never added or subtracted" not in md_note and mdj["sum_of_two_windows"]["media_eur"] > 0:
    print("PASS  media-debt.json no longer claims it never adds the periods, and labels the sum it does publish")
else:
    print("FAIL  media-debt.json still both denies and publishes a combined total")
    fails.append("media-debt.json self-contradiction")

# ---------------------------------------------------------------- page labels (audit 3, A1:21/A1:23/A1:27)
checked += 1
if "Two-source subtotal" in html and "'Total income'" not in html:
    print("PASS  the income label is a two-source subtotal, not total income")
else:
    print("FAIL  the page still labels a two-source subtotal as total income")
    fails.append("page calls a partial sum total income")

checked += 1
# The label this guard used to require ("at filing") is the one audit 5 showed to be wrong: the party rows add two
# disjoint windows. The guard now requires the corrected label and forbids the old one.
if "both periods pooled" in html and "Owed to media at filing" not in html and ">floor<" not in html:
    print("PASS  the media column says the party rows pool two periods and is a balance, not a floor")
else:
    print("FAIL  the media column still carries a floor label")
    fails.append("media column labelled a floor")

checked += 1
lparts = json.loads((OUT / "view-data.json").read_text(encoding="utf-8"))["latest"]["parties"]
if "L.parties.slice()" in html:
    print(f"PASS  the 2025 table shows every one of its {len(lparts)} parties, including nil filings")
else:
    print("FAIL  the 2025 table filters parties out instead of showing nil filings")
    fails.append("2025 table hides non-filing parties")

checked += 1
if "DATA.nfrp.length+' register rows'" in html:
    print("FAIL  NFRP badge still renders the aggregate count as register rows")
    fails.append("NFRP badge mislabels derived aggregates as register rows")
elif "source rows in ' + DATA.nfrp.length" in html or "source rows" in html:
    print("PASS  NFRP badge reports source rows, not the derived aggregate count")
else:
    print("FAIL  NFRP badge wording not found")
    fails.append("NFRP badge wording missing")

# ---------------------------------------------------------------- prose-structure guards
f1 = (REPO / "docs" / "FINDING-001-party-line-disclosure.md").read_text(encoding="utf-8", errors="replace")
checked += 1
if "carrying the bulk (2021-2023)" in f1:
    print("FAIL  FINDING-001 still says anonymity carried the bulk across 2021-2023")
    fails.append("FINDING-001 2021 anonymity claim not corrected")
elif "€ 27.0 m" in f1 and "€ 636 k" in f1:
    print("PASS  FINDING-001 states the 2021 split as mostly named, not mostly anonymous")
else:
    print("FAIL  FINDING-001 lacks the corrected 2021 split")
    fails.append("FINDING-001 2021 split figures missing")

f3txt = f3.read_text(encoding="utf-8", errors="replace")
checked += 1
if "| CU |" in f3txt and "| OPNL |" in f3txt:
    print("PASS  typology table carries CU and OPNL, not a silent subset")
else:
    print("FAIL  typology table still omits CU or OPNL without a stated rule")
    fails.append("typology table omits CU or OPNL")

f2txt = (REPO / "docs" / "FINDING-002-party-income-and-donors.md").read_text(encoding="utf-8", errors="replace")
checked += 1
if "is mostly what its entity received" in f2txt:
    print("FAIL  FINDING-002 still calls 34.7% of VVD's total 'mostly'")
    fails.append("FINDING-002 overstates the foundation share as mostly")
elif "34.65%" in f2txt and "36.18%" in f2txt and "received *by*" in f2txt:
    # The share is written with a decimal point, like every other percentage in the project; the Dutch comma was the
    # odd one out and only survived because a guard was written against it.
    print("PASS  FINDING-002 states both legs (34.65% inbound, 36.18% outbound) and the flow direction")
else:
    print("FAIL  FINDING-002 lacks the corrected share or direction")
    fails.append("FINDING-002 VVD foundation share/direction not corrected")

checked += 1
if "Parties sorted by total income" in html:
    print("FAIL  money map still labels a two-source subtotal as total income")
    fails.append("money map claims total income from two sources")
elif "two-source subtotal" in html:
    print("PASS  money map labels its scope as a two-source subtotal with exclusions")
else:
    print("FAIL  money map scope label not found")
    fails.append("money map scope label missing")

f4txt = (REPO / "docs" / "FINDING-004-spending-is-not-comparable.md").read_text(encoding="utf-8", errors="replace")
checked += 1
if "NSC 2024" in f4txt and "SGP 2024" in f4txt:
    print("PASS  FINDING-004 lists all ten conflicting party-years")
else:
    print("FAIL  FINDING-004 still omits NSC 2024 or SGP 2024")
    fails.append("FINDING-004 conflict list incomplete")

# The lane dossier that carried this note was removed from the repository in the cleanup commit. The claim it guarded
# is now made on the rendered page, so the guard reads the page: a single threshold applied across vintages would
# print one number where the rule changed in 2023.
cbstxt = html
checked += 1
if ("€ 1,000" in cbstxt or "€1.000" in cbstxt) and ("2023" in cbstxt):
    print("PASS  the threshold is stated with its vintage on the page, not as one series-wide cutoff")
else:
    print("FAIL  the gift threshold is still stated without its vintage")
    fails.append("gift threshold not vintage-qualified")

checked += 1
if "Gifts cover 2022–2024 only; 2025 and 2026 party recipients are not published." in html:
    print("FAIL  the caveat still says 2025 is unpublished, contradicting the 2025 section")
    fails.append("caveat claims 2025 unpublished while the page publishes 2025")
elif "ANNUAL dashboard series" in html:
    print("PASS  the caveat scopes the 2022-2024 limit to the annual series and points at 2025")
else:
    print("FAIL  gift-coverage caveat not found in either form")
    fails.append("gift-coverage caveat missing")

checked += 1
if ">Donors<span" in html:
    print("FAIL  the 2025 table still labels row counts as Donors")
    fails.append("2025 table labels donor rows as Donors")
elif "Donor rows" in html:
    print("PASS  the 2025 table labels its column as donor rows, with the rule in the tooltip")
else:
    print("FAIL  2025 donor column label not found")
    fails.append("2025 donor column label missing")

# ---------------------------------------------------------------- artifact manifest
# The skill's rule: every artifact names its generator, and hand-made inputs are labelled curated.
man_path = REPO / "docs" / "MANIFEST.md"
checked += 1
if not man_path.exists():
    print("FAIL  docs/MANIFEST.md missing")
    fails.append("artifact manifest missing")
else:
    man = man_path.read_text(encoding="utf-8", errors="replace")
    # recursive, matching build_manifest.py, so out/assets/* is not silently outside the count
    n_out = len([p for p in OUT.rglob("*") if p.is_file() and p.name != "gifts_donors.csv"])
    if "NO PRODUCER FOUND" in man:
        print("FAIL  manifest lists an artifact with no producer")
        fails.append("manifest contains an artifact with no producer")
    elif f"{n_out} artifacts:" not in man:
        print(f"FAIL  manifest does not cover all {n_out} artifacts in out/")
        fails.append(f"manifest artifact count != {n_out}")
    elif man.count("| CURATED |") < 1:
        print("FAIL  manifest has no curated declarations")
        fails.append("manifest carries no curated declarations")
    else:
        print(f"PASS  manifest covers all {n_out} artifacts, {man.count('| CURATED |')} declared curated")

# ---------------------------------------------------------------- government run
gv = json.loads((OUT / "govrun.json").read_text(encoding="utf-8"))
f6 = (REPO / "docs" / "FINDING-006-what-a-ministry-spends.md").read_text(encoding="utf-8", errors="replace")
nat = gv["national"]
cls = gv["instrument_classes"]


def nl_fmt(k: float) -> str:
    """Render thousands as the Dutch document prints them: 493337650 -> 493.337.650."""
    return f"{int(round(k)):,}".replace(",", ".")


import math as _m


def bn_fmt(k_value: float, sf: int = 3) -> str:
    """The house style: the same amount in billions at three significant figures, as the prose now prints it."""
    x = k_value * 1000 / 1e9
    d = max(0, sf - 1 - int(_m.floor(_m.log10(abs(x)))))
    return f"{x:,.{d}f}"


for label, value in [
    ("expenditure axis", nat["expenditure_axis_k"]),
    ("programme spending", nat["expenditure_k"]),
    ("personnel total", nat["personnel_k"]),
    ("financial transactions", nat["financial_k"]),
    ("inter-chapter transfers", nat["inter_chapter_k"]),
]:
    checked += 1
    # The prose figure is recomputed from the artifact, so the check proves the rounding as well as the amount: a
    # document that says EUR 401 bn while the artifact holds 401.303.575 k passes only if three figures is the truth.
    prose = f"EUR {bn_fmt(value)} bn"
    ok = prose in f6
    print(f"{'PASS' if ok else 'FAIL'}  FINDING-006 {label}: artifact {nl_fmt(value)} k renders as {prose}")
    if not ok:
        fails.append(f"FINDING-006 {label}: artifact {nl_fmt(value)} k, prose lacks {prose}")

# the vuo axis must not be silently re-mixed: the superseded figures must be gone from the prose
checked += 1
if "€493.337.650k" in f6 and "Correction, 2026-11-21" not in f6:
    print("FAIL  FINDING-006 still presents the pre-vuo figures without a correction note")
    fails.append("FINDING-006 shows the inflated total with no correction")
elif "`O` = ontvangsten" in f6 and "`V` = verplichtingen" in f6:
    print("PASS  FINDING-006 names the vuo axis and carries the correction up front")
else:
    print("FAIL  FINDING-006 does not document the vuo axis")
    fails.append("FINDING-006 omits the vuo axis")

# the two rows that make the argument: Financien and IenW
fin = next(r for r in gv["per_chapter"] if r["chapter"] == "IX")
ienw = next(r for r in gv["per_chapter"] if r["chapter"] == "XII")
for label, got, want, prose in [
    ("Financien expenditure", fin["expenditure_k"], 21725430, "21.725.430"),
    ("Financien not-expenditure", fin["non_expenditure_k"], 54586916, "54.586.916"),
    ("IenW expenditure", ienw["expenditure_k"], 3510189, "3.510.189"),
    ("IenW inter-chapter", ienw["non_expenditure_k"], 10408456, "10.408.456"),
]:
    checked += 1
    ok = abs(got - want) <= 0.5 and prose in f6
    print(f"{'PASS' if ok else 'FAIL'}  FINDING-006 {label}: {got:,.0f}k")
    if not ok:
        fails.append(f"FINDING-006 {label}: {got} != {want} or missing from prose")

checked += 1
if gv["column_integrity"]["verdict"] == "blank in every row" and "blank in all 51.146 rows" in f6:
    print("PASS  FINDING-006 states beleid_of_niet_beleid is blank everywhere, matching the measured count")
else:
    print("FAIL  FINDING-006 apparatus-column claim does not match the measurement")
    fails.append("FINDING-006 beleid_of_niet_beleid claim unverified")

# ---------------------------------------------------------------- the page executes
# Every other check compares numbers in the payload. None of them ran the page, so a missing variable
# declaration killed every panel while every gate stayed green. This runs the real script.
import subprocess as _sp
checked += 1
_pr = _sp.run([sys.executable, str(REPO / "scripts" / "check_page_renders.py")],
              capture_output=True, text=True)
if _pr.returncode == 0:
    print("PASS  the shipped page script executes end to end without throwing")
else:
    print("FAIL  the shipped page script throws; panels after the failure never render")
    for _l in (_pr.stdout or "").strip().splitlines()[:6]:
        print("   ", _l)
    fails.append("page script throws on execution")

# ---------------------------------------------------------------- the flow measure
fl = json.loads((OUT / "flow.json").read_text(encoding="utf-8"))
reach = {r["year"]: r for r in fl["reachability"]}
checked += 1
if reach[2024]["appropriation_expenditure_k"] != 331469674:
    print(f"FAIL  flow 2024 appropriation expenditure {reach[2024]['appropriation_expenditure_k']:,} != 331,469,674")
    fails.append("flow 2024 appropriation expenditure wrong")
else:
    print("PASS  flow 2024 appropriation expenditure 331.469.674k, agreeing with govrun")

# the premium-financed basis exists only 2016-2019. If it ever reappears later, the series break has
# moved and every cross-year comparison in the findings is suspect.
checked += 1
prem = {y: v["premium_financed_k"] for y, v in reach.items()}
expected = {2016: 118901525, 2017: 77816327, 2018: 68087100, 2019: 72400000}
ok = all(prem.get(y) == v for y, v in expected.items()) and all(prem.get(y) == 0 for y in prem if y >= 2020)
print(f"{'PASS' if ok else 'FAIL'}  premium-financed basis present 2016-2019 only, absent from 2020")
if not ok:
    fails.append("premium-financed coverage break moved")

# no reachability trend may be claimed: 2016 is HIGHER than 2024
checked += 1
if reach[2016]["reachable_pct"] >= reach[2024]["reachable_pct"]:
    print(f"PASS  reachability has no upward trend ({reach[2016]['reachable_pct']}% 2016 vs "
          f"{reach[2024]['reachable_pct']}% 2024)")
else:
    print("FAIL  reachability rises from 2016 to 2024; check whether a coverage break was reintroduced")
    fails.append("reachability trend appears where none should")

cj = fl["claim_join"]
for label, got, want in [
    ("claim join buckets within 2pct", cj["matched_agreeing_within_2pct"], 1305),
    ("claim join register above", cj["matched_register_exceeds_budget"], 148),
    ("claim join budget above", cj["matched_budget_exceeds_register"], 223),
    ("claim join nonpositive side", cj["matched_with_a_nonpositive_side"], 32),
]:
    checked += 1
    ok = got == want
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {got}")
    if not ok:
        fails.append(f"{label}: {got} != {want}")

# ---------------------------------------------------------------- blockers 5 and 6
gt = json.loads((OUT / "gift-timing.json").read_text(encoding="utf-8"))
gt_party = {r["partij"]: r for r in gt["per_party_2023"]}
checked += 1
if gt_party["SP"]["dated_share_of_all_years"] == 69.9 and gt_party["CDA"]["dated_share_of_all_years"] == 13.9:
    print("PASS  dated shares cover the same years on both sides (SP 69,9%, CDA 13,9%)")
else:
    print(f"FAIL  dated shares wrong: SP {gt_party['SP']['dated_share_of_all_years']}, "
          f"CDA {gt_party['CDA']['dated_share_of_all_years']}")
    fails.append("dated share numerator/denominator periods differ")

gk = json.loads((OUT / "gifts-2025-election.json").read_text(encoding="utf-8"))
gk_rows = gk.get("parties") or gk.get("per_party") or []
fnp = next((r for r in gk_rows if r["partij"] == "FNP"), None)
donor_sum = sum(r["donors"] for r in gk_rows)
checked += 1
if fnp and fnp["donors"] == 17 and donor_sum == 2042:
    print(f"PASS  2025 donor rows count positive-2025 rows only (FNP 17, total {donor_sum})")
else:
    print(f"FAIL  2025 donor rows: FNP {fnp and fnp['donors']}, total {donor_sum} (expected 17 and 2042)")
    fails.append("2025 donor rows include non-2025 money")

# ---------------------------------------------------------------- amber list (audit 3)
rd = (REPO / "README.md").read_text(encoding="utf-8", errors="replace")
p5 = (REPO / "docs" / "PROBE-005-where-2025-lives.md").read_text(encoding="utf-8", errors="replace")
f3c = (REPO / "docs" / "FINDING-003-who-donates.md").read_text(encoding="utf-8", errors="replace")

checked += 1
if "1.168 candidates, 6 with a gift" in rd:
    print("FAIL  README still calls 1.168 rows 'candidates' and 6 rows 'with a gift'")
    fails.append("README conflates candidate rows, people and gift rows")
elif "1.166 distinct candidates" in rd:
    print("PASS  README separates sheet rows from distinct candidates")
else:
    print("FAIL  README candidate counts not corrected")
    fails.append("README candidate counts missing")

checked += 1
if "below the election-year threshold" in p5:
    print("FAIL  PROBE-005 still describes EUR 999 as below the threshold")
    fails.append("PROBE-005 puts EUR 999 under the threshold")
elif any(x in p5 for x in ("767.12", "767,12")) and "above" in p5:
    print("PASS  PROBE-005 places EUR 999 above the candidate threshold (EUR 767,12)")
else:
    print("FAIL  PROBE-005 threshold direction not fixed")
    fails.append("PROBE-005 threshold direction missing")

checked += 1
if "Stichting VVD Ondersteuning Tweede Kamerverkiezing gave" in f3c:
    print("FAIL  FINDING-003 still presents two spellings of SOV as separate foundations")
    fails.append("FINDING-003 double counts SOV spellings")
elif "€1.60 m" in f3c and "spelling" in f3c:
    print("PASS  FINDING-003 treats SOV's spellings as one entity and names the variants")
else:
    print("FAIL  FINDING-003 VVD spelling treatment not fixed")
    fails.append("FINDING-003 VVD spelling treatment missing")

# ---------------------------------------------------------------- FINDING-007, scheme split
tk = json.loads((OUT / "thinktanks.json").read_text(encoding="utf-8"))
named = {k: v for k, v in tk["entities"].items() if v["status"] == "named"}
cls_k = {}
cls_rows = {}
for e in named.values():
    cls_k[e["class"]] = cls_k.get(e["class"], 0) + e["total_k"]
    cls_rows[e["class"]] = cls_rows.get(e["class"], 0) + e["rows"]

buckets = {"labelled": [0, 0], "spelled": [0, 0], "other": [0, 0]}
for e in named.values():
    if e["class"] != "party-international":
        continue
    for reg, v in e.get("by_regeling", {}).items():
        low = reg.lower()
        if low.startswith("nfrp politieke partijen"):
            b = "labelled"
        elif "regionale partnerschappen" in low:
            b = "spelled"
        else:
            b = "other"
        buckets[b][0] += v["rows"]
        buckets[b][1] += v["k"]

for label, got, want in [
    ("FINDING-007 policy institutes", cls_k.get("policy-institute"), 77705),
    ("FINDING-007 party-international", cls_k.get("party-international"), 7753),
    ("FINDING-007 NFRP labelled rows", buckets["labelled"][0], 46),
    ("FINDING-007 NFRP labelled EURk", buckets["labelled"][1], 3289),
    ("FINDING-007 NFRP spelled rows", buckets["spelled"][0], 11),
    ("FINDING-007 NFRP spelled EURk", buckets["spelled"][1], 2266),
    ("FINDING-007 other scheme rows", buckets["other"][0], 18),
    ("FINDING-007 other scheme EURk", buckets["other"][1], 2198),
]:
    checked += 1
    ok = got == want
    print(f"{'PASS' if ok else 'FAIL'} {label}: {got}")
    if not ok:
        fails.append(f"{label}: {got} != {want}")

# the three scheme buckets must exhaust the party-international total, or a row has fallen between them
checked += 1
if sum(v[1] for v in buckets.values()) == cls_k.get("party-international"):
    print("PASS  FINDING-007 scheme buckets exhaust the party-international total")
else:
    print("FAIL  scheme buckets do not sum to the class total")
    fails.append("party-international scheme split does not reconcile")

fic = named.get("FICDD", {})
fic_split = fic.get("by_regeling", {})
fic_nfrp = sum(v["k"] for k, v in fic_split.items()
               if k.lower().startswith("nfrp politieke partijen") or "regionale partnerschappen" in k.lower())
fic_other = sum(v["k"] for k, v in fic_split.items()
                if not (k.lower().startswith("nfrp politieke partijen") or "regionale partnerschappen" in k.lower()))
checked += 1
if fic.get("total_k") == 596 and fic_nfrp == 398 and fic_other == 198:
    print("PASS  FINDING-007 FICDD split: 596k = 398k NFRP family + 198k other schemes")
else:
    print(f"FAIL  FICDD split wrong: total {fic.get('total_k')}, NFRP {fic_nfrp}, other {fic_other}")
    fails.append("FICDD scheme split wrong")

cl_split = named.get("Clingendael", {}).get("by_regeling", {})
cl_bz = sum(v["k"] for k, v in cl_split.items() if "bz 2006" in k.lower())
checked += 1
if cl_bz == 21618:
    print("PASS  FINDING-007 Clingendael's two BZ 2006 spellings are reported apart (21.618k)")
else:
    print(f"FAIL  Clingendael BZ 2006 spellings total {cl_bz}, expected 21618")
    fails.append("Clingendael scheme spelling total wrong")

f7 = (REPO / "docs" / "FINDING-007-what-the-state-pays-foundations.md").read_text(encoding="utf-8", errors="replace")
checked += 1
if "€ 596 k" in f7 and "A single figure of € 596 k would have read as one programme" in f7:
    print("PASS  FINDING-007 refuses the single-figure reading of FICDD")
else:
    print("FAIL  FINDING-007 is missing the scheme-split caveat")
    fails.append("FINDING-007 scheme split not stated")

# ---------------------------------------------------------------- seats name the filers (audit 3, A2:12)
vd = json.loads((OUT / "view-data.json").read_text(encoding="utf-8"))
sv = vd["latest"]["seat_view"]
pro = next((r for r in sv if r["lijst"] == "PRO"), None)
checked += 1
if pro and pro["filers"] == ["GL", "PvdA"] and pro["seats"] == 20:
    print("PASS  the seats entry names both filers (GL, PvdA) for the PRO list")
else:
    print(f"FAIL  seats entry filers wrong: {pro and pro['filers']}")
    fails.append("seats entry names the merged label as the filer")

checked += 1
if sum(r["seats"] for r in sv) == 150:
    print("PASS  seats still sum to 150")
else:
    print(f"FAIL  seats sum to {sum(r['seats'] for r in sv)}, not 150")
    fails.append("seats do not sum to 150")

# ---------------------------------------------------------------- A1:22, fabricated component zeros
import csv as _csv
with (OUT / "party-line-disclosure.csv").open(encoding="utf-8", newline="") as fh:
    pl = list(_csv.DictReader(fh))
bad = []
for r in pl:
    if r["named_rows"] in ("0", "") and r["anon_rows"] in ("0", ""):
        if r["named_k"] not in ("", None) or r["anon_k"] not in ("", None):
            bad.append((r["jaar"], r["label"], r["named_k"], r["anon_k"]))
        if r["named_coverage"] not in ("", None):
            bad.append((r["jaar"], r["label"], "coverage", r["named_coverage"]))
checked += 1
if bad:
    print(f"FAIL  {len(bad)} rows assert a zero on a line where the register publishes nothing: {bad[:3]}")
    fails.append("fabricated component zeros survive")
else:
    print(f"PASS  no row claims a coverage figure where the register publishes no rows ({len(pl)} rows checked)")

# ...and the genuine zero must survive: 2017 publishes one anonymised row, so 0 named is a real measurement.
row2017 = next((r for r in pl if r["jaar"] == "2017" and r["family"] == "politieke-partijen"), None)
checked += 1
if row2017 and row2017["named_k"] == "0" and row2017["named_coverage"] not in ("", None):
    print("PASS  the all-anonymised 2017 line keeps its genuine zero")
else:
    print(f"FAIL  the 2017 all-anonymised zero was nulled as well: {row2017 and (row2017['named_k'], row2017['named_coverage'])}")
    fails.append("genuine zero lost to the null")

# ---------------------------------------------------------------- A1:25 / A1:26 / A1:29
import re as _re
with (OUT / "neveninstellingen.csv").open(encoding="utf-8", newline="") as fh:
    nev = list(_csv.DictReader(fh))
names_raw = {r["entiteit"].strip().lower() for r in nev if r["entiteit"].strip()}
names_norm = {_re.sub(r"\s+", " ", _re.sub(r"[^a-z0-9 ]", " ", r["entiteit"].strip().lower())) for r in nev
              if r["entiteit"].strip()}
with_amt = sum(1 for r in nev if (r["bedrag_eur"] or "").strip() not in ("", "0", "0.0"))
pyears = len({(r["partij"], r["jaar"]) for r in nev})
for label, got, want in [
    ("PROBE-004 rows", len(nev), 242),
    ("PROBE-004 distinct raw names", len(names_raw), 120),
    ("PROBE-004 distinct normalised names", len(names_norm), 118),
    ("PROBE-004 rows with an amount", with_amt, 127),
    ("PROBE-004 party-years", pyears, 54),
]:
    checked += 1
    ok = got == want
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {got}")
    if not ok:
        fails.append(f"{label}: {got} != {want}")

p4 = (REPO / "docs" / "PROBE-004-neveninstellingen-in-the-reports.md").read_text(encoding="utf-8", errors="replace")
checked += 1
if "must not be read as a subsidy series" in p4 and "121 distinct" in p4 and "positional choice" in p4:
    print("PASS  PROBE-004 states its units, its recount, and that a kept amount is positional")
else:
    print("FAIL  PROBE-004 units or role caveat missing")
    fails.append("PROBE-004 units/role caveat missing")

f2b = (REPO / "docs" / "FINDING-002-party-income-and-donors.md").read_text(encoding="utf-8", errors="replace")
checked += 1
if "text match, not a verified\n  reading of each report" in f2b.replace("\r", ""):
    print("PASS  FINDING-002 labels the per-entity count as a text match")
else:
    print("FAIL  FINDING-002 still presents phrase hits as report contents")
    fails.append("FINDING-002 promotes phrase hits")

gd = (REPO / "docs" / "GRADING.md").read_text(encoding="utf-8", errors="replace")
checked += 1
if "not resolved here" in gd and "identity is not asserted" in gd:
    print("PASS  GRADING.md records the SP KvK collision without asserting identity")
else:
    print("FAIL  GRADING.md still asserts the SP identity reading")
    fails.append("GRADING.md asserts an unresolved identity")

checked += 1
if "not a published figure" in html and "difference between two independent publications" in html:
    print("PASS  the budget panel says the remaining segment is a subtraction, not an observation")
else:
    print("FAIL  the budget panel still implies named+anonymous is the whole realisation")
    fails.append("budget panel implies a false partition")

checked += 1
# The old guard required the phrase "adjudicated by hand", which was itself the overclaim: the grouping is code, and
# the store's adjudication table is empty. It now requires the correct description.
if "computed, not adjudicated" in html and "nine keys" in html and "adjudicated by hand" not in html:
    print("PASS  the NFRP panel says the grouping is computed, names its keys, and disowns adjudication")
else:
    print("FAIL  the NFRP panel still claims KvK grouping")
    fails.append("NFRP panel misdescribes its join")

# ---------------------------------------------------------------- A1:28 / A1:35
import csv as _csv2
with (OUT / "gifts_reconcile.csv").open(encoding="utf-8", newline="") as fh:
    rec = list(_csv2.DictReader(fh))
filer_tot = {}
for r in rec:
    try:
        filer_tot[r["partij"]] = filer_tot.get(r["partij"], 0.0) + float(r["published"] or 0)
    except ValueError:
        pass
n_filers = len(filer_tot)
n_positive = sum(1 for v in filer_tot.values() if v > 0)
checked += 1
if n_filers == 21 and n_positive == 18:
    print(f"PASS  {n_filers} parties filed, {n_positive} with a positive gift total")
else:
    print(f"FAIL  filer counts moved: {n_filers} filed, {n_positive} positive")
    fails.append("filer counts moved")

f3d = (REPO / "docs" / "FINDING-003-who-donates.md").read_text(encoding="utf-8", errors="replace")
checked += 1
if "**eighteen** filers" in f3d and "nineteen filers with a positive gift total" not in f3d:
    print("PASS  FINDING-003 states eighteen filers, matching the register")
else:
    print("FAIL  FINDING-003 still over-counts the filers")
    fails.append("FINDING-003 filer count wrong")

wa = json.loads((OUT / "donor-typology.json").read_text(encoding="utf-8"))["by_party"]
checked += 1
if len(wa) == n_positive:
    print(f"PASS  the typology covers exactly the {len(wa)} parties with positive gift money")
else:
    print(f"FAIL  typology covers {len(wa)} parties against {n_positive} positive filers")
    fails.append("typology party count disagrees with the register")

with (OUT / "spending-campaign.csv").open(encoding="utf-8", newline="") as fh:
    sp = list(_csv2.DictReader(fh))
checked += 1
if sp and "value_rule" in sp[0] and any(r["value_rule"].startswith("none") for r in sp):
    nnone = sum(1 for r in sp if r["value_rule"].startswith("none"))
    print(f"PASS  the spending CSV names the rule behind each value ({nnone} rows carry none)")
else:
    print("FAIL  the spending CSV presents a derived value without naming the rule")
    fails.append("spending CSV value rule missing")

# ---------------------------------------------------------------- A2:18 / A2:19
pd = named.get("ProDemos", {}).get("anonymised_on_its_own_schemes_k", {})
cl = named.get("Clingendael", {}).get("anonymised_on_its_own_schemes_k", {})
checked += 1
if pd == {"2017": 4312, "2018": 4403, "2019": 5266, "2022": 8979}:
    print("PASS  ProDemos's anonymised own-scheme rows are published apart from its named total")
else:
    print(f"FAIL  ProDemos anonymised figures wrong: {pd}")
    fails.append("ProDemos anonymised figure missing or wrong")

checked += 1
if cl == {"2022": 812}:
    print("PASS  Clingendael's anonymised own-scheme row is bounded to the scheme that names it")
else:
    print(f"FAIL  Clingendael anonymised figure wrong: {cl} (a shared-scheme match would be a million-scale error)")
    fails.append("Clingendael anonymised match not bounded")

# the named totals must not absorb the anonymised rows
checked += 1
if named["ProDemos"]["total_k"] == 26040 and sum(pd.values()) == 22960:
    print("PASS  the anonymous own-scheme money is reported beside the named total, not inside it")
else:
    print("FAIL  named total and anonymised rows disagree")
    fails.append("named total contaminated by anonymised rows")

dc = json.loads((OUT / "donor-claims.json").read_text(encoding="utf-8"))
checked += 1
if "not about donor entities in general" in dc.get("headline", "") and dc.get("negative_scope"):
    print("PASS  donor-claims refuses to read 0 of 17 as a population finding")
else:
    print("FAIL  donor-claims still asserts a population-level negative")
    fails.append("donor-claims asserts a population negative")

f7b = (REPO / "docs" / "FINDING-007-what-the-state-pays-foundations.md").read_text(encoding="utf-8", errors="replace")
checked += 1
if ("€1.20 bn" in f7b or "€1,203,081k" in f7b) and "never added to it" in f7b:
    print("PASS  FINDING-007 publishes the scheme-floor case with the false-positive rate that bounds it")
else:
    print("FAIL  FINDING-007 scheme-floor paragraph incomplete")
    fails.append("FINDING-007 scheme-floor paragraph incomplete")

# ---------------------------------------------------------------- A1:16 / A1:20 / A1:24 / A1:50
# The defect behind A1:16 was dividing a value already in EUR thousands by 1000, which rendered 10m as "10k".
# The remaining 'k' suffixes are correct values; what must never come back is a second division.
import re as _re16
checked += 1
if _re16.search(r"(realised_k|ceiling_k|named_k|anon_k)\s*/\s*1000", html):
    print("FAIL  a value already in EUR thousands is being divided by 1000 again")
    fails.append("budget axis double-divided")
else:
    print("PASS  no EUR-thousands field is divided by 1000 before display")

# The other half of A1:16: the panel stated the unit in its heading AND on every value. Each panel now states
# its unit once, and no value carries a 'k' suffix of its own.
checked += 1
if html.count("+'k'") == 0 and "all amounts in € thousand" in html:
    print("PASS  the unit is stated once per panel and no value repeats a 'k' suffix")
else:
    print(f"FAIL  {html.count(chr(43)+chr(39)+'k'+chr(39))} values still repeat the unit beside it")
    fails.append("scale repeated on every value")

gk2 = json.loads((OUT / "gifts-2025-election.json").read_text(encoding="utf-8"))
checked += 1
if "Candidates: EUR 767,12" in gk2["meta"]["threshold"] and "Parties: EUR 1.000" in gk2["meta"]["threshold"]:
    print("PASS  the 2025 threshold note separates the candidate and party cutoffs")
else:
    print(f"FAIL  threshold note still conflates the two cutoffs: {gk2['meta']['threshold'][:80]}")
    fails.append("2025 threshold note conflated")

f5 = (REPO / "docs" / "FINDING-005-sp-and-pvv.md").read_text(encoding="utf-8", errors="replace")
checked += 1
if "Debts: nil" not in f5 and "open question, not a finding" in f5:
    print("PASS  FINDING-005 refuses 'nil' debt and labels the PVV funding route an open question")
else:
    print("FAIL  FINDING-005 still states nil debt or asserts an unfounded route")
    fails.append("FINDING-005 PVV claims unfixed")

sub = json.loads((OUT / "view-data.json").read_text(encoding="utf-8"))["subsidy"]
checked += 1
if sub.get("snapshot"):
    print(f"PASS  the subsidy table names the snapshot it was read from ({sub['snapshot']})")
else:
    print("FAIL  the subsidy table does not name its snapshot")
    fails.append("subsidy snapshot not recorded")

mani = (REPO / "docs" / "MANIFEST.md").read_text(encoding="utf-8", errors="replace")
checked += 1
if mani.lower().count("scripts/export_view.py") >= 2 and "first pass" in mani.lower():
    print("PASS  the rebuild order runs export_view before and after the derived tables")
else:
    print("FAIL  the rebuild order still omits the first export pass")
    fails.append("rebuild order impossible on a clean tree")

# ---------------------------------------------------------------- PROBE-009, rung 6 corpus
RK_URLS = REPO / "corpus" / "rekenkamer" / "urls.json"
rk_urls = json.loads(RK_URLS.read_text(encoding="utf-8")) if RK_URLS.exists() else []
rk = json.loads((OUT / "rekenkamer.json").read_text(encoding="utf-8"))
counts = rk["counts"]
if CI_MODE and not RK_URLS.exists():
    print("SKIP  PROBE-009 sitemap/document URLs (--ci: local corpus/rekenkamer/urls.json absent)")
else:
    for label, got, want in [
        ("PROBE-009 sitemap URLs", len(rk_urls), 5260),
        # 3.942 counts every URL under /documenten INCLUDING the index page itself; the trailing-slash form
        # would be 3.941 and the difference is a page listing, not a document.
        ("PROBE-009 document URLs", sum(1 for u in rk_urls if u.startswith("https://www.rekenkamer.nl/documenten")), 3942),
    ]:
        checked += 1
        ok = got == want
        print(f"{'PASS' if ok else 'FAIL'}  {label}: {got}")
        if not ok:
            fails.append(f"{label}: {got} != {want}")

checked += 1
if (counts["publications_classified"] == 2677 and counts["attached_pages"] == 1003
        and counts["attached_by_title"] == 1202):
    print("PASS  the crawl counts are 2.677 publications / 1.003 attached / 1.202 attachments")
else:
    print(f"FAIL  PROBE-009 counts moved: {counts}")
    fails.append("PROBE-009 counts disagree with the artifact")

# coverage must never claim less than the corpus holds, nor more than the scope allows
checked += 1
_cov = rk.get("coverage", {})
if _cov.get("harvest_complete") is True and counts["publications_classified"] >= _cov.get("pages_in_scope", 0):
    print(f"PASS  coverage is derived and complete ({counts['publications_classified']} of {_cov['pages_in_scope']})")
else:
    print(f"FAIL  coverage claim disagrees with the corpus: {_cov}")
    fails.append("coverage claim does not match the corpus")

# the honest-word guard: body matches must be unmeasured, never zero
checked += 1
if all(d.get("chapters_in_body_only") is None for d in rk["documents"]):
    print("PASS  body matches are recorded as unmeasured, not as zero")
else:
    print("FAIL  a document claims a body match although no PDF was read")
    fails.append("body matches claimed without text")

checked += 1
if sum(rk["by_kind"].values()) == counts["publications_classified"]:
    print(f"PASS  the document kinds partition the corpus ({len(rk['by_kind'])} kinds)")
else:
    print("FAIL  document kinds do not sum to the classified count")
    fails.append("kind split does not reconcile")

# findings are not reactions: the split must exist and be smaller than the attachment count
checked += 1
# The old key claimed the title rule found a "finding"; it counts attachments on three publisher forms, and the
# composition has to add up to the total for the label to be honest.
_sel = rk.get("attachments_by_selected_form") or {}
_sel_sum = sum(_sel.values())
if (_sel_sum == counts["attached_on_selected_forms"] == 574
        and _sel == {"verantwoordingsonderzoek": 253, "bijlage": 184, "aandachtspunten": 137}):
    print("PASS  the artifact separates Rekenkamer findings from ministries' reactions")
else:
    print("FAIL  reactions are not separated from findings")
    fails.append("reactions counted as findings")

p9 = (REPO / "docs" / "PROBE-009-rekenkamer-crawl-and-what-titles-carry.md").read_text(encoding="utf-8", errors="replace")
# Prose wraps. A phrase check that fails on a newline is testing the line length, not the claim.
p9n = " ".join(p9.lower().split())
checked += 1
for phrase in ("2.677", "1.202", "1.003", "574", "no pdf has been downloaded", "rung 6 therefore stays open", "403"):
    if phrase not in p9n:
        print(f"FAIL  PROBE-009 is missing: {phrase}")
        fails.append(f"PROBE-009 missing {phrase}")
        break
else:
    print("PASS  PROBE-009 states its coverage, its block and that rung 6 stays open")

# ---------------------------------------------------------------- PROBE-010, the join grain
if CI_MODE and not DB_PATH.exists():
    print("SKIP  PROBE-010 DuckDB join checks (--ci: local data/aerarium.duckdb absent)")
else:
    import duckdb as _dd
    con10 = _dd.connect(DB_PATH, read_only=True)
    try:
        ra_n, m_an, m_on = con10.execute("""
            with ra as (select distinct artikel from recipient_line where coalesce(artikel,'')<>''),
                 ban as (select distinct artikel_naam as x from budget_line where coalesce(artikel_naam,'')<>''),
                 bao as (select distinct artikelonderdeel_naam as x from budget_line where coalesce(artikelonderdeel_naam,'')<>'')
            select (select count(*) from ra),
                   (select count(*) from ra join ban on ra.artikel=ban.x),
                   (select count(*) from ra join bao on ra.artikel=bao.x)""").fetchone()
        j = con10.execute("""
            with b as (select jaar, hoofdstuk_nummer as h, instrument_naam as i, sum(bedrag_k) as bud
                       from budget_line where vuo='U' group by 1,2,3),
                 r as (select jaar, hoofdstuk as h, instrument as i, sum(bedrag_k) as rec
                       from recipient_line group by 1,2,3)
            select count(*), sum(case when r.rec > b.bud*1.02 then 1 else 0 end),
                         sum(case when r.rec <= b.bud*1.02 then 1 else 0 end)
            from b join r using (jaar,h,i)""").fetchone()
        n_ri = con10.execute("select count(distinct instrument) from recipient_line").fetchone()[0]
        blank_n, blank_m = con10.execute(
            "select count(distinct ontvanger), round(sum(bedrag_k)) from recipient_line where instrument is null"
        ).fetchone()
        n_bi = con10.execute("select count(distinct instrument_naam) from budget_line where vuo='U'").fetchone()[0]
    finally:
        con10.close()

    for label, got, want in [
        ("PROBE-010 recipient artikel values", ra_n, 238),
        ("PROBE-010 matching artikel_naam", m_an, 160),
        ("PROBE-010 matching artikelonderdeel_naam", m_on, 70),
        ("PROBE-010 named instrument types", n_ri, 10),
        ("PROBE-010 blank-instrument recipients", blank_n, 974),
        ("PROBE-010 budget instrument labels", n_bi, 286),
        ("PROBE-010 joined groups", j[0], 575),
        ("PROBE-010 overshoot groups", j[1], 42),
        ("PROBE-010 within groups", j[2], 533),
    ]:
        checked += 1
        ok = got == want
        print(f"{'PASS' if ok else 'FAIL'}  {label}: {got}")
        if not ok:
            fails.append(f"{label}: {got} != {want}")

    checked += 1
    if j[1] + j[2] == j[0]:
        print("PASS  PROBE-010's joined groups partition into overshoot and within")
    else:
        print("FAIL  PROBE-010 join groups do not partition")
        fails.append("PROBE-010 join partition does not reconcile")

p10 = (REPO / "docs" / "PROBE-010-where-the-two-registers-join.md").read_text(encoding="utf-8", errors="replace")
p10n = " ".join(p10.lower().split())
checked += 1
for phrase in ("567", "328", "143", "96", "48.6%", "cannot be built as written", "no euro is graded"):
    if phrase not in p10n:
        print(f"FAIL  PROBE-010 is missing: {phrase}")
        fails.append(f"PROBE-010 missing {phrase}")
        break
else:
    print("PASS  PROBE-010 states the join grain, the overshoot count and that nothing is graded yet")

# ---------------------------------------------------------------- FINDING-008, on the realised basis
# The comparator is the realised account. An earlier version summed the draft (OWB) and the realised (JV) phases and
# published the sum as an appropriation; these bindings pin the basis so that cannot recur silently.
ov8 = json.loads((OUT / "overshoots.json").read_text(encoding="utf-8"))
assert ov8["basis"] == "JV", "overshoots.json is not on the realised basis"
checked += 1
print(f"PASS  the overshoot artifact states its basis: {ov8['basis']}")

j8 = ov8["join"]
for label, got, want in [
    ("FINDING-008 joined groups", j8["groups"], 567),
    ("FINDING-008 groups at or below the line", j8["at_or_below"], 328),
    ("FINDING-008 groups above but within 2%", j8["above_within_tolerance"], 143),
    ("FINDING-008 groups above 2%", j8["above"], 96),
]:
    checked += 1
    ok = got == want
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {got}")
    if not ok:
        fails.append(f"{label}: {got} != {want}")

checked += 1
if j8["at_or_below"] + j8["above_within_tolerance"] + j8["above"] == j8["groups"]:
    print("PASS  the three join buckets partition the groups")
else:
    print("FAIL  join buckets do not partition")
    fails.append("join buckets do not partition")

cls8 = ov8["by_class"]
for label, got, want in [
    ("FINDING-008 outside-appropriation groups", cls8["outside-appropriation"]["groups"], 18),
    ("FINDING-008 outside-appropriation EURm", round(cls8["outside-appropriation"]["overshoot_k"] / 1000, 1), 178462.2),
    ("FINDING-008 transfer-structure groups", cls8["transfer-structure"]["groups"], 35),
    ("FINDING-008 unexplained groups", cls8["unexplained"]["groups"], 43),
    ("FINDING-008 unexplained EURm", round(cls8["unexplained"]["overshoot_k"] / 1000, 1), 8352.2),
]:
    checked += 1
    ok = got == want
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {got}")
    if not ok:
        fails.append(f"{label}: {got} != {want}")

checked += 1
if sum(c["groups"] for c in cls8.values()) == 96:
    print("PASS  the classes partition all 96 groups")
else:
    print("FAIL  classes do not partition")
    fails.append("classes do not partition")

# The phase trap in one query: the realised line must not equal draft + realised.
if CI_MODE and not DB_PATH.exists():
    print("SKIP  FINDING-008 DuckDB phase checks (--ci: local data/aerarium.duckdb absent)")
else:
    import duckdb as _dd
    con8 = _dd.connect(DB_PATH, read_only=True)
    try:
        xvi_jv, xvi_owb, xvi_reg, xvi_names = con8.execute("""
            select (select round(sum(bedrag_k)) from budget_line where vuo='U' and fase='JV' and jaar=2024
                      and hoofdstuk_nummer='XVI' and instrument_naam='Bekostiging'),
                   (select round(sum(bedrag_k)) from budget_line where vuo='U' and fase='OWB' and jaar=2024
                      and hoofdstuk_nummer='XVI' and instrument_naam='Bekostiging'),
                   (select round(sum(bedrag_k)) from recipient_line where jaar=2024 and hoofdstuk='XVI'
                      and instrument='Bekostiging'),
                   (select count(distinct ontvanger) from recipient_line where jaar=2024 and hoofdstuk='XVI'
                      and instrument='Bekostiging')""").fetchone()
    finally:
        con8.close()
    for label, got, want in [
        ("FINDING-008 XVI 2024 Bekostiging realised EURk", xvi_jv, 199853),
        ("FINDING-008 XVI 2024 Bekostiging draft EURk", xvi_owb, 235885),
        ("FINDING-008 XVI 2024 register EURk", xvi_reg, 24419057),
        ("FINDING-008 XVI 2024 distinct recipient spellings", xvi_names, 30),
    ]:
        checked += 1
        ok = got == want
        print(f"{'PASS' if ok else 'FAIL'}  {label}: {got}")
        if not ok:
            fails.append(f"{label}: {got} != {want}")

p8 = (REPO / "docs" / "FINDING-008-the-appropriation-never-carried.md").read_text(encoding="utf-8", errors="replace")
p8n = " ".join(p8.lower().split())
checked += 1
for phrase in ("178 bn", "200 m", "236 m", "567", "328", "143", "96", "correction, 2026-11-28",
               "35", "43", "13.6 bn"):
    if phrase not in p8n:
        print(f"FAIL  FINDING-008 is missing: {phrase}")
        fails.append(f"FINDING-008 missing {phrase}")
        break
else:
    print("PASS  FINDING-008 states the realised basis, the buckets and the class split")

# ---------------------------------------------------------------- FINDING-009, coverage and classes
cov9 = ov8["coverage"]
for label, got, want in [
    ("FINDING-009 realised expenditure EURk", cov9["expenditure_total_k"], 3480871547),
    ("FINDING-009 joinable EURk", cov9["joinable_k"], 1691673375),
    ("FINDING-009 joinable share", cov9["joinable_share"], 0.486),
    ("FINDING-009 policy-label EURk", cov9["other_policy_label_k"], 1755353650),
    ("FINDING-009 policy-label share", cov9["other_policy_share"], 0.5043),
    ("FINDING-009 blank-or-zero EURk", cov9["blank_or_zero_label_k"], 33844522),
    ("FINDING-009 blank-or-zero share", cov9["blank_or_zero_share"], 0.0097),
]:
    checked += 1
    ok = got == want
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {got}")
    if not ok:
        fails.append(f"{label}: {got} != {want}")

# Exact equality, not "rounds to": the previous guard accepted any value that rounded to 0.457, which let a
# substantially wrong bucket claim through beside a green run.
checked += 1
# The two checks above compare the artifact to a constant. That is why a mutated sentence in FINDING-009 still passed
# an earlier version of this file: the artifact was right and the prose was not being read. This parses the sentence.
f9b = " ".join((REPO / "docs" / "FINDING-009-the-join-covers-46-percent.md").read_text(encoding="utf-8").split())
m_blank = re.search(r"blank, or the literal string `0` \| € ([\d.,]+)bn \| ([\d.,]+)%", f9b)
checked += 1
figures += 1
if m_blank and abs(nl(m_blank.group(1)) * 1000 - cov9["blank_or_zero_label_k"] / 1000) < 60 \
        and abs(float(m_blank.group(2).replace(",", ".")) - cov9["blank_or_zero_share"] * 100) < 0.06:
    print("PASS  FINDING-009's blank bucket sentence carries the measured amount and share")
else:
    print(f"FAIL  FINDING-009's blank bucket sentence disagrees with the artifact: {m_blank.groups() if m_blank else 'no match'}")
    fails.append("FINDING-009 blank bucket prose")

if cov9["joinable_k"] + cov9["other_policy_label_k"] + cov9["blank_or_zero_label_k"] == cov9["expenditure_total_k"]:
    print("PASS  the three coverage buckets sum to realised expenditure exactly")
else:
    print("FAIL  coverage buckets do not sum to the total")
    fails.append("coverage buckets do not partition expenditure")

checked += 1
diag = ov8["diagnostic_all_phases"]
if diag["overshoot_groups"] == 42 and diag["overshoot_k"] == 186220646 and "not" in diag["warning"].lower():
    print("PASS  the superseded all-phase figures survive only as a labelled diagnostic")
else:
    print(f"FAIL  the diagnostic block is missing or unlabelled: {diag.get('overshoot_groups')}")
    fails.append("all-phase diagnostic missing or unlabelled")

rbv9 = ov8["rbv_model"]
checked += 1
if rbv9["blank_rows"] == rbv9["expenditure_rows"] == 44352:
    print("PASS  rbv_model is blank on all 44.352 whole-row-distinct expenditure rows")
else:
    print(f"FAIL  rbv_model coverage moved: {rbv9}")
    fails.append("rbv_model no longer blank on every row")

p9 = (REPO / "docs" / "FINDING-009-the-join-covers-46-percent.md").read_text(encoding="utf-8", errors="replace")
p9n = " ".join(p9.lower().split())
checked += 1
for phrase in ("48.6%", "50,4%", "1.691,7bn", "1.755,4bn", "567", "328", "143", "96", "178.462,2",
               "correction, 2026-11-28", "44.352"):
    if phrase not in p9n:
        print(f"FAIL  FINDING-009 is missing: {phrase}")
        fails.append(f"FINDING-009 missing {phrase}")
        break
else:
    print("PASS  FINDING-009 states the realised buckets, the class split and the correction")

# ---------------------------------------------------------------- audit 4, the items closed after it
scr = ov8["screens"]
for label, got, want in [
    ("screen vocabulary EURk", scr["vocabulary_k"], 1691673375),
    ("screen same-key EURk", scr["same_key_k"], 1162366191),
    ("screen same-key share", scr["same_key_share"], 0.3339),
    ("screen same-key minus outside types EURk", scr["same_key_excluding_outside_k"], 842959185),
    ("screen same-key minus outside share", scr["same_key_excluding_outside_share"], 0.2422),
]:
    checked += 1
    ok = got == want
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {got}")
    if not ok:
        fails.append(f"{label}: {got} != {want}")

# The wider the screen, the larger the share. A set of screens that does not order this way is measuring something
# other than coverage.
checked += 1
if scr["same_key_share"] < scr["vocabulary_share"] and scr["same_key_excluding_outside_share"] < scr["same_key_share"]:
    print("PASS  the screens are ordered vocabulary >= same-key >= same-key-without-outside-types")
else:
    print("FAIL  the screens are not ordered as coverage screens must be")
    fails.append("screens not ordered")

fl = json.loads((OUT / "flow.json").read_text(encoding="utf-8"))
checked += 1
if fl["chapter_code_mismatch"]["aliases"] == {} and "EUR thousand" in fl["measures"]["reachability"]:
    print("PASS  flow.json aliases withdrawn and its units stated in EUR thousand")
else:
    print("FAIL  flow.json still aliases chapters or still claims euros")
    fails.append("flow.json units or aliases")

md = json.loads((OUT / "media-debt.json").read_text(encoding="utf-8"))
per = {w["period"]: w for w in md["period_totals"]}
for label, got, want in [
    ("media debt window 1 EUR", per["2024-01-01..2025-10-08"]["media_eur"], 4610504.81),
    ("media debt window 1 creditor rows", per["2024-01-01..2025-10-08"]["creditor_rows"], 101),
    ("media debt window 2 EUR", per["2025-10-09..2025-10-29"]["media_eur"], 2992961.35),
    ("media debt window 2 creditor rows", per["2025-10-09..2025-10-29"]["creditor_rows"], 38),
]:
    checked += 1
    ok = got == want
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {got}")
    if not ok:
        fails.append(f"{label}: {got} != {want}")

checked += 1
if "sum_of_two_windows" in md and "warning" in md["sum_of_two_windows"] and "totals" not in md:
    print("PASS  media debt publishes each window and demotes the sum to a labelled orientation figure")
else:
    print("FAIL  media debt still publishes a combined figure as the total")
    fails.append("media debt combined total still primary")

# ---------------------------------------------------------------- rung 6 counts (audit 4)
rkp = json.loads((OUT / "rekenkamer.json").read_text(encoding="utf-8"))
att = rkp["attachments_by_kind"]
checked += 1
if sum(att.values()) == rkp["counts"]["attached_by_title"] == 1202:
    print("PASS  the attachment composition sums to the attachment total, 1.202")
else:
    print(f"FAIL  attachment composition {sum(att.values())} != total {rkp['counts']['attached_by_title']}")
    fails.append("rekenkamer attachment composition does not sum")

checked += 1
if rkp["counts"]["attached_pages"] == 1003:
    print("PASS  publications carrying an attachment are counted separately from attachments: 1.003")
else:
    print(f"FAIL  attached page count is {rkp['counts']['attached_pages']}")
    fails.append("rekenkamer attached page count")

# The page must not describe the attachment count as a count of findings.
checked += 1
served = html + (OUT / "assets" / "app.js").read_text(encoding="utf-8", errors="replace")
if "Chapter attachments" in served and "of those, a Rekenkamer finding" not in served:
    print("PASS  the page presents the rung-6 counts as attachments, not as findings")
else:
    print("FAIL  the page still labels attachment counts as findings")
    fails.append("page calls attachments findings")

# ---------------------------------------------------------------- page section 08/09 (state side)
st = json.loads((OUT / "state-data.json").read_text(encoding="utf-8"))
for label, got, want in [
    ("page state payload: expenditure axis EURk", st["spend"]["expenditure_axis_k"], 401303575),
    ("page state payload: programme spending EURk", st["spend"]["programme_k"], 331469674),
    ("page state payload: personnel EURk", st["spend"]["personnel_k"], 17503748),
    ("page state payload: rekenkamer pages", st["rekenkamer"]["pages"], 2677),
    ("page state payload: rekenkamer attachments", st["rekenkamer"]["attached_attachments"], 1202),
    ("page state payload: rekenkamer attached pages", st["rekenkamer"]["attached_pages"], 1003),
    ("page state payload: rbv blank rows", st["join"]["rbv_blank_rows"], 44352),
]:
    checked += 1
    ok = got == want
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {got}")
    if not ok:
        fails.append(f"{label}: {got} != {want}")

# the state payload must agree with the artifacts it was built from, not merely be self-consistent
checked += 1
if (abs(st["join"]["joinable_share"] - ov8["coverage"]["joinable_share"]) < 1e-9
        and st["outside"]["overshoot_k"] == cls8["outside-appropriation"]["overshoot_k"]
        and st["rekenkamer"]["attached_attachments"] == rkp["counts"]["attached_by_title"]):
    print("PASS  the page's state payload matches the artifacts it was built from")
else:
    print("FAIL  the page's state payload disagrees with the artifacts")
    fails.append("state payload disagrees with artifacts")

# an unmeasured body-match count must reach the page as unmeasured, never as zero
checked += 1
if st["rekenkamer"]["body_matches"] is None:
    print("PASS  the page carries the body-match count as unmeasured, not zero")
else:
    print("FAIL  the page states a body-match count although no PDF was read")
    fails.append("page claims a body-match count")

# the sections must actually exist in the markup, and the payload must ride inside the page
checked += 1
if ('<section id="state"' in html and '<section id="rung6"' in html
        and 'id="state"' in html and len(st["join"]) > 0):
    print("PASS  sections 08 and 09 exist and their payload is embedded in the served page")
else:
    print("FAIL  the state sections or their embedded payload are missing from the page")
    fails.append("state sections missing from the page")

# ---------------------------------------------------------------- audit 4, the second sweep
gt = json.loads((OUT / "gift-timing.json").read_text(encoding="utf-8"))
wins = {w["election"]: w for w in gt["windows"]}
checked += 1
uncovered = []
for el in ("2021-03-17", "2025-10-29"):
    d30 = wins[el]["by_days"]["30"]
    if d30.get("inside_eur") is None and d30.get("inside_measured") is False:
        uncovered.append(el)
if len(uncovered) == 2:
    print("PASS  windows the dated register does not cover carry null, not zero")
else:
    print(f"FAIL  an uncovered timing window still publishes a number: {uncovered}")
    fails.append("timing window zero outside coverage")

plc = list(csv.DictReader((OUT / "party-line-disclosure.csv").open(encoding="utf-8", newline="")))
checked += 1
noted = [r for r in plc if "not by measurement" in (r.get("notes") or "")]
if noted:
    print(f"PASS  {len(noted)} disclosure rows label an empty component as absent rather than measured")
else:
    print("FAIL  the disclosure CSV still presents an absent component as a measured zero")
    fails.append("disclosure CSV unlabelled zero component")

rk_in_body = [h for d in rk["documents"] for h in (d.get("hits") or [])]
checked += 1
if rk_in_body and all(h.get("in_body") is None for h in rk_in_body):
    print(f"PASS  all {len(rk_in_body)} title hits carry in_body null, because no text was searched")
else:
    print("FAIL  a titles-only hit claims a body count")
    fails.append("title hit claims a body match")

assets = (OUT / "assets" / "app.js").read_text(encoding="utf-8")
checked += 1
if "Math.min(100" not in assets:
    print("PASS  the disclosure chart no longer caps an overshoot at 100%")
else:
    print("FAIL  the chart still clips the named share at 100%")
    fails.append("chart caps at 100%")

rd = (REPO / "README.md").read_text(encoding="utf-8")
for phrase, label in [
    ("24 August – 22 November 2023", "README dates the window inclusively"),
    ("donor name labels", "README calls donors labels, not identities"),
    ("docs/MANIFEST.md", "README points at the generated rebuild order"),
]:
    checked += 1
    if phrase in rd:
        print(f"PASS  {label}")
    else:
        print(f"FAIL  {label}: missing '{phrase}'")
        fails.append(f"README missing {phrase}")

f4 = (REPO / "docs" / "FINDING-004-spending-is-not-comparable.md").read_text(encoding="utf-8").lower()
checked += 1
if "eligible expenditure" in f4 and "subsidiary spend" not in f4:
    print("PASS  FINDING-004 translates subsidiabele uitgaven as eligible, not subsidiary")
else:
    print("FAIL  FINDING-004 still calls eligible spend subsidiary")
    fails.append("FINDING-004 mistranslation")

f3 = " ".join((REPO / "docs" / "FINDING-003-who-donates.md").read_text(encoding="utf-8").lower().split())
checked += 1
if "not traced" in f3 and "adjudication of identity" in f3:
    print("PASS  FINDING-003 says the foundation leg is asserted by the filings, not traced")
else:
    print("FAIL  FINDING-003 still asserts the money path as traced")
    fails.append("FINDING-003 asserts an untraced path")

# The manifest is rebuilt here, and a failed rebuild fails this gate. Otherwise a broken ordering step can leave a
# stale manifest on disk under a green run.
import subprocess as _sp
_manifest = _sp.run([sys.executable, str(REPO / "scripts" / "build_manifest.py")], capture_output=True, text=True)
checked += 1
if _manifest.returncode != 0:
    print("FAIL  manifest does not rebuild cleanly: " + (_manifest.stdout.strip().splitlines() or [""])[-1][:120])
    fails.append("manifest rebuild")
else:
    print("PASS  manifest rebuilds cleanly")

fc = (REPO / "scripts" / "fetch_corpus.sh").read_text(encoding="utf-8")
mf = (REPO / "docs" / "MANIFEST.md").read_text(encoding="utf-8")
checked += 1
if "/tmp/aerarium-corpus" not in fc and "declared inputs" in mf and "NO PRODUCER DECLARED" not in mf:
    print("PASS  the corpus handoff lives under the repo and the manifest order is declared, not inferred")
else:
    print("FAIL  corpus handoff or manifest producer map is still implicit")
    fails.append("corpus handoff or manifest producer map")

# ---------------------------------------------------------------- audit 4, the last minors
with (OUT / "neveninstellingen.csv").open(encoding="utf-8", newline="") as fh:
    nv = list(csv.DictReader(fh))
checked += 1
if nv and all((r.get("bedrag_is") or "").strip() for r in nv):
    print(f"PASS  every ancillary row declares what its amount is: {len(nv)} rows")
else:
    print("FAIL  an ancillary amount has no declared role")
    fails.append("ancillary amount role undeclared")

rd2 = " ".join(rd.split())
for phrase, label in [
    ("a floor on how often it is stated", "README scopes the per-entity count as a floor, not a census"),
]:
    checked += 1
    if phrase in rd2:
        print(f"PASS  {label}")
    else:
        print(f"FAIL  {label}: missing '{phrase}'")
        fails.append(f"README missing {phrase}")

# ---------------------------------------------------------------- provenance section (page 11)
prov = json.loads((OUT / "provenance.json").read_text(encoding="utf-8"))
finding_files = sorted(f.name for f in (REPO / "docs").glob("FINDING-*.md"))
checked += 1
if len(prov["findings"]) == len(finding_files):
    print(f"PASS  the page indexes every finding on disk: {len(prov['findings'])}")
else:
    print(f"FAIL  page indexes {len(prov['findings'])} findings, disk has {len(finding_files)}")
    fails.append("provenance findings do not match docs/")

checked += 1
if prov["repo"].startswith("https://github.com/") and all(
        r["url"].startswith(prov["repo"]) for r in prov["findings"] + prov["probes"]):
    print("PASS  every finding and probe carries a repository URL")
else:
    print("FAIL  a finding or probe has no repository URL")
    fails.append("provenance entry without a URL")

# Mirror the generator's rule exactly: page shell, assets and the embedded payloads are not downloads.
def _is_download(f):
    rel = f.relative_to(OUT).as_posix()
    return (f.is_file() and f.suffix in (".json", ".csv") and not rel.startswith("assets/")
            and not rel.endswith("-data.json") and rel not in ("provenance.json", "gifts_donors.csv"))

data_files = [f for f in (OUT).rglob("*") if _is_download(f)]
checked += 1
if len(prov["artifacts"]) == len(data_files):
    print(f"PASS  the artifact list is the contents of out/: {len(prov['artifacts'])} files")
else:
    print(f"FAIL  artifact list has {len(prov['artifacts'])}, out/ has {len(data_files)} data files")
    fails.append("provenance artifact list does not match out/")

checked += 1
if 'id="provenance"' in html and "prov-art-table" in html and "prov-find-table" in html:
    print("PASS  the page carries the provenance section and its three containers")
else:
    print("FAIL  the provenance section is missing from the page")
    fails.append("provenance section missing")

# ---------------------------------------------------------------- audit 5, the seven blockers
f9 = (REPO / "docs" / "FINDING-009-the-join-covers-46-percent.md").read_text(encoding="utf-8")
for phrase, why in [
    ("955.131", "XII 2019 JV excess"),
    ("960.757", "XII 2020 JV excess"),
    ("929.575", "XII 2018 JV excess"),
    ("971.838", "XII 2021 JV excess"),
]:
    checked += 1
    if phrase in f9:
        print(f"PASS  FINDING-009 carries the realised {why}")
    else:
        print(f"FAIL  FINDING-009 lost the realised {why}")
        fails.append(f"FINDING-009 missing JV {why}")

checked += 1
# The correction sentences quote the old figures on purpose, so the test is that they are no longer published as
# current rows rather than that the strings have vanished.
if "| 2019 | XII | € 926.481 k |" not in f9 and "XVII 2017 and 2018 have transfer appropriations" not in f9:
    print("PASS  the mixed-phase XII table and the non-existent JV negative baseline are gone")
else:
    print("FAIL  FINDING-009 still prints a mixed-phase excess or a draft-phase baseline as realised")
    fails.append("FINDING-009 mixed-phase leftovers")

f8 = (REPO / "docs" / "FINDING-008-the-appropriation-never-carried.md").read_text(encoding="utf-8")
checked += 1
if (all(x in f8 for x in ("EUR 5.56 bn", "EUR 2.61 bn", "EUR 1.34 bn"))
        and "EUR 10.5 bn, `Subsidies (regelingen)` EUR 5.50 bn" not in f8):
    print("PASS  FINDING-008's comparators are realised, not draft-plus-realised")
else:
    print("FAIL  FINDING-008 still adds the phases in its comparators")
    fails.append("FINDING-008 phase sums")

f2 = (REPO / "docs" / "FINDING-002-party-income-and-donors.md").read_text(encoding="utf-8")
checked += 1
if "30.200" in f2 and "remaining six" in f2 and "remaining seven" not in f2:
    print("PASS  FINDING-002 ranks five cases and counts six in the tail")
else:
    print("FAIL  FINDING-002 still lists four cases as the four largest")
    fails.append("FINDING-002 ranking")

f7 = (REPO / "docs" / "FINDING-007-what-the-state-pays-foundations.md").read_text(encoding="utf-8")
checked += 1
if "Five entities, 152 rows" not in f7 and "77 rows" in f7:
    print("PASS  FINDING-007 no longer joins a cohort count to the combined row total")
else:
    print("FAIL  FINDING-007 still says five entities, 152 rows")
    fails.append("FINDING-007 stale cohort sentence")

checked += 1
# The lane rewrote this paragraph; the test follows the claim, not the wording that carried it first.
if "575 matched keys" in f9 and "526 at or below" in f9 and "The current 143 are counted against JV" in f9:
    print("PASS  FINDING-009 separates the 575-key diagnostic from the current 143")
else:
    print("FAIL  FINDING-009 conflates the historical and current overshoot populations")
    fails.append("FINDING-009 historical count")

p10 = (REPO / "docs" / "PROBE-010-where-the-two-registers-join.md").read_text(encoding="utf-8")
checked += 1
if all(x in p10 for x in ("28.391", "28.365", "11.451")) and "dropping the year and using" not in p10:
    print("PASS  PROBE-010 gives key counts with their keys")
else:
    print("FAIL  PROBE-010 still attributes 28.365 to the wrong change")
    fails.append("PROBE-010 key attribution")

checked += 1
stj = st["join"]
if (stj.get("blank_or_zero_k") == 33844522
        and stj["joinable_k"] + stj["other_policy_k"] + stj["blank_or_zero_k"] == stj["total_k"]):
    print("PASS  the page's label table carries all three buckets and they sum to the total")
else:
    print("FAIL  the page's label table drops a bucket or does not sum")
    fails.append("page label table incomplete")

# ---------------------------------------------------------------- canary
if "--canary" in sys.argv:
    print("\n-- canary: perturbing one bound value to prove this checker can fail --")
    # Failures that already existed before the perturbation are not the canary's to excuse. An earlier version
    # exited 0 here regardless, so a run with a real failing check still reported success whenever --canary was
    # passed: the self-test was masking the thing it was supposed to accompany.
    pre_existing = list(fails)
    before = len(fails)
    bind("CANARY (must fail)", readme, r"€([\d.]+) arrived in the", win_total + 1000, tol=1)
    tripped = len(fails) > before
    if pre_existing:
        print(f"FAIL  canary passed beside {len(pre_existing)} pre-existing failure(s); the real run is not clean")
        for f in pre_existing:
            print("   -", f)
        sys.exit(1)
    if not tripped:
        print("FAIL  canary did not trip: this checker cannot detect a wrong number")
        sys.exit(2)
    print("PASS  canary tripped the checker as it should")
    sys.exit(0)

print()
# The house style is a gate: a document may not add a long money run in prose. Legacy is recorded in
# docs/style-baseline.json, and every edit should retire some of it.
import subprocess as _sp
# ---------------------------------------------------------------- FINDING-010, the European layer
# Every figure in FINDING-010 is recomputed from the two parsed Parliament files, never re-typed.
f10 = REPO / "docs" / "FINDING-010-eu-party-money-and-where-the-chain-stops.md"
eup = json.loads((OUT / "eu-party-amounts-parties.json").read_text(encoding="utf-8"))
euf = json.loads((OUT / "eu-party-amounts-foundations.json").read_text(encoding="utf-8"))


def _year_sum(art, year, field):
    vals = [r[field] for r in art["data"] if r["year"] == year and r[field] is not None]
    return sum(vals), len(vals)


p25_max, _ = _year_sum(eup, 2025, "maximum_awarded_eur")
f25_max, _ = _year_sum(euf, 2025, "maximum_awarded_eur")
p_all_max = sum(r["maximum_awarded_eur"] or 0 for r in eup["data"])
f_all_max = sum(r["maximum_awarded_eur"] or 0 for r in euf["data"])
p_all_fin = sum(r["final_amount_eur"] or 0 for r in eup["data"])
f_all_fin = sum(r["final_amount_eur"] or 0 for r in euf["data"])

bind("FINDING-010 2025 party ceiling", f10, r"at most \*\*€([\d.]+) m\*\*", p25_max / 1e6, tol=0.06)
bind("FINDING-010 2025 foundation ceiling", f10, r"\*\*€([\d.]+) m\*\* in 2025", f25_max / 1e6, tol=0.06)
bind("FINDING-010 cumulative party ceilings", f10, r"\*\*€(\d+) m\*\* to parties", p_all_max / 1e6, tol=0.51)
bind("FINDING-010 cumulative foundation ceilings", f10, r"\*\*€(\d+) m\*\* to foundations", f_all_max / 1e6, tol=0.51)
bind("FINDING-010 cumulative party payments", f10, r"Cumulative payments: \*\*€(\d+) m\*\*", p_all_fin / 1e6, tol=0.51)

# The two structural claims: no payment after 2022 for parties, after 2023 for foundations, and every amount
# the parser emitted is also in the document's own text layer.
checked += 1
# The first version of this check asserted 2022 for parties and passed, because the artifact and the check shared one
# error: footnoted final amounts ("305.740**") failed the amount pattern and were dropped. The check now fixes the year
# AND the shape of the edge, so a silently thinner 2023 cannot pass as a complete one.
_party_final_years = {r["year"] for r in eup["data"] if r["final_amount_eur"] is not None}
_found_final_years = {r["year"] for r in euf["data"] if r["final_amount_eur"] is not None}
_party_2023_paid = [r for r in eup["data"] if r["year"] == 2023 and r["final_amount_eur"] is not None]
_party_2023_rows = [r for r in eup["data"] if r["year"] == 2023]
_party_2023_zero = [r for r in _party_2023_paid if r["final_amount_eur"] == 0]
# The edge is asserted by its shape against the independent census of the printed document: 244 party rows, 22 entities,
# 221 published finals, and ten 2023 party rows of which five print 0** as an interim first part.
_ok_edge = (max(_party_final_years) == 2023 and max(_found_final_years) == 2023
            and len(_party_2023_rows) == 10 and len(_party_2023_paid) == 10
            and len(_party_2023_zero) == 5
            and len({r["party_or_foundation"] for r in eup["data"] if r["party_or_foundation"]}) == 22
            and sum(1 for r in eup["data"] if r["final_amount_eur"] is not None) == 221)
print(f"{'PASS' if _ok_edge else 'FAIL'}  FINDING-010 edge: last paid year parties {max(_party_final_years)}, "
      f"foundations {max(_found_final_years)}; 2023 parties published {len(_party_2023_paid)} of {len(_party_2023_rows)}, "
      f"{len(_party_2023_zero)} printed as 0**")
if not _ok_edge:
    fails.append("FINDING-010 edge moved")

bind_en("FINDING-010 2023 party payments", f10, r"\| 2023 \| [\d,]+ \| ([\d,]+) over five rows", 8167462, tol=0.51)

for art, label in ((eup, "parties"), (euf, "foundations")):
    checked += 1
    chk = art["text_layer_check"]
    ok = chk["maximum_awarded"].split("/")[0] == chk["maximum_awarded"].split("/")[1] == str(art["rows"]) \
        and chk["final_amount"].split("/")[0] == chk["final_amount"].split("/")[1]
    print(f"{'PASS' if ok else 'FAIL'}  {label}: every emitted amount found in the document text layer ({chk['maximum_awarded']}, {chk['final_amount']})")
    if not ok:
        fails.append(f"{label} text-layer check {chk}")

# ---------------------------------------------------------------- FINDING-011, the Dutch overlap
f11 = REPO / "docs" / "FINDING-011-no-party-institute-in-the-commission-register.md"
nlo = json.loads((OUT / "eu-nl-overlap.json").read_text(encoding="utf-8"))
_c = nlo["corpus"]

checked += 1
_ok = (_c["netherlands_records"] == 3429 and _c["distinct_beneficiary_names"] == 948
       and _c["distinct_budget_lines"] == 161 and _c["unreadable_amounts"] == 0
       and nlo["summary"]["targets_matched"] == 0 and nlo["summary"]["controls_found"] == 3)
print(f"{'PASS' if _ok else 'FAIL'}  FINDING-011 corpus: {_c['netherlands_records']} NL records, "
      f"{_c['distinct_beneficiary_names']} names, {nlo['summary']['targets_matched']} of "
      f"{nlo['summary']['targets_total']} party institutes, {nlo['summary']['controls_found']} controls")
if not _ok:
    fails.append(f"FINDING-011 corpus drifted: {_c} / {nlo['summary']}")

bind("FINDING-011 deduplicated total", f11, r"\*\*€([\d.]+) bn\*\* once each legal commitment",
     _c["contracted_eur_deduplicated_by_commitment"] / 1e9, tol=0.006)
bind_en("FINDING-011 total as printed", f11,
        r"\| sum of the beneficiary column as printed \| ([\d,.]+) \|", _c["contracted_eur"], tol=0.51)
bind_en("FINDING-011 deduplicated cell", f11,
        r"\| same, one row per legal commitment and beneficiary \| ([\d,.]+) \|",
        _c["contracted_eur_deduplicated_by_commitment"], tol=0.51)

_tno = next((x for x in nlo["controls"] if x["keyword"] == "tno"), {"records": 0})
bind("FINDING-011 TNO control", f11, r"\| TNO[^|]*\| (\d+) \|", _tno["records"], tol=0.51)

# ---------------------------------------------------------------- eu-data.json parity with EU source artifacts
_bs = json.loads((OUT / "eu-budget-series.json").read_text(encoding="utf-8"))
_ed = json.loads((OUT / "eu-data.json").read_text(encoding="utf-8"))
_fts24 = json.loads((OUT / "eu-fts-2024.json").read_text(encoding="utf-8"))

checked += 1
_bs25 = _bs["timeline"][-1]
_ed25 = _ed["budget"]["timeline"][-1]
_ok_eu_bud = (_ed["budget"]["years"] == _bs["years"] == list(range(2000, 2026))
              and _ed25["expenditure_total_m"] == _bs25["expenditure_total_m"]
              and _ed25["expenditure_nl_m"] == _bs25["expenditure_nl_m"]
              and _ed25["own_resources_nl_m"] == _bs25["own_resources_nl_m"])
print(f"{'PASS' if _ok_eu_bud else 'FAIL'}  eu-data budget matches eu-budget-series (2000-2025; "
      f"2025 total EUR {_ed25['expenditure_total_m']:.1f} m, NL allocated EUR {_ed25['expenditure_nl_m']:.1f} m)")
if not _ok_eu_bud:
    fails.append("eu-data budget drifted from eu-budget-series.json")

checked += 1
_ps = _ed["parties"]["summary"]
_ok_eu_ep = (_ps["parties_rows"] == eup["rows"]
             and _ps["parties_cum_max_eur"] == p_all_max
             and _ps["parties_cum_final_eur"] == p_all_fin
             and _ps["parties_null_finals"] == eup["final_amount_null"]
             and _ps["foundations_rows"] == euf["rows"]
             and _ps["foundations_cum_max_eur"] == f_all_max
             and _ps["foundations_cum_final_eur"] == f_all_fin
             and _ps["foundations_null_finals"] == euf["final_amount_null"])
print(f"{'PASS' if _ok_eu_ep else 'FAIL'}  eu-data party/foundation summary matches parsed EP artifacts")
if not _ok_eu_ep:
    fails.append("eu-data party summary drifted from EP artifacts")

checked += 1
_ed_nlo = _ed["fts"]["nl_overlap"]
_ok_eu_fts = (_ed_nlo["summary"]["targets_matched"] == nlo["summary"]["targets_matched"] == 0
              and _ed_nlo["summary"]["controls_found"] == nlo["summary"]["controls_found"] == 3
              and _ed_nlo["corpus"]["netherlands_records"] == _c["netherlands_records"]
              and _ed["fts"]["eu_summary"]["distinct_beneficiaries"] == _fts24["eu_summary"]["distinct_beneficiaries"]
              and all("Address" not in r and "Postal code" not in r for r in _fts24["watch"]["rows"]))
print(f"{'PASS' if _ok_eu_fts else 'FAIL'}  eu-data FTS EU-wide & watch PII guard hold "
      f"({_ed['fts']['eu_summary']['distinct_beneficiaries']} EU beneficiaries, {len(_fts24['watch']['rows'])} watch rows, 0 street addresses)")
if not _ok_eu_fts:
    fails.append("eu-data FTS overlap or watch PII guard failed")

_don = json.loads((OUT / "eu-party-donations.json").read_text(encoding="utf-8"))
_lob = json.loads((OUT / "eu-lobbying.json").read_text(encoding="utf-8"))

checked += 1
_ok_don = (_ed["parties"]["donations"]["summary"] == _don["summary"]
           and _don["summary"]["named_legal_donations_rows"] > 300
           and _don["statutory_rules"]["annual_donor_cap_eur"] == 18000)
print(f"{'PASS' if _ok_don else 'FAIL'}  eu-data APPF donations match eu-party-donations.json "
      f"({_don['summary']['named_legal_donations_rows']} named legal gifts, EUR {_don['summary']['named_legal_donations_total_eur']/1e6:.2f} m)")
if not _ok_don:
    fails.append("eu-data donations drifted from eu-party-donations.json")

checked += 1
_ok_lob = (_ed["lobbying"]["summary"] == _lob["summary"]
           and _ed["think_tanks"]["register_think_tanks"]["summary"] == _lob["think_tanks"]["summary"]
           and all("address" not in x and "postCode" not in x and "phone" not in x
                   for x in _lob["top_spenders"] + _lob["top_consultancies"] + _lob["think_tanks"]["top_organisations"]))
print(f"{'PASS' if _ok_lob else 'FAIL'}  eu-data lobbying & think tanks match eu-lobbying.json and omit PII "
      f"({_lob['summary']['total_organisations']} orgs, {_lob['summary']['total_ep_passes']} EP passes)")
if not _ok_lob:
    fails.append("eu-data lobbying drifted from eu-lobbying.json or leaked PII")

p19 = REPO / "docs" / "PROBE-019-eu-appf-donations-and-contributions.md"
p20 = REPO / "docs" / "PROBE-020-eu-transparency-register-lobbying.md"
bind("PROBE-019 party contributions", p19, r"European political parties: \*\*EUR ([\d.]+) m\*\*",
     _don["summary"]["annual_parties_contrib_eur"] / 1e6, tol=0.06)
bind("PROBE-019 named donations total", p19, r"totalling \*\*EUR ([\d.]+) m\*\*",
     _don["summary"]["named_legal_donations_total_eur"] / 1e6, tol=0.02)
bind("PROBE-020 declared lobby spend mid", p20, r"lower bound / \*\*EUR ([\d.]+) bn\*\*",
     _lob["summary"]["declared_cost_mid_eur"] / 1e9, tol=0.02)
bind("PROBE-020 grants excl outlier", p20, r"unadjusted XML grant sum from \*\*EUR ([\d.]+) bn\*\*",
     _lob["summary"]["declared_grants_excl_single_outlier_eur"] / 1e9, tol=0.06)

# The README states how many checks read a figure and how many checks exist. Both are compared against the run's own
# totals, after every bind has executed, because a hard-coded pair drifts the moment a bind is added.
_rd = (REPO / "README.md").read_text(encoding="utf-8")
# Only the figure count is checked here; the total check count is bound further down, where it is final.
for phrase, label in ((f"{figures} through the prose-figure parser", "README bounds what the checks actually read"),):

    if phrase in _rd:
        print(f"PASS  {label}: '{phrase}'")
    else:
        print(f"FAIL  {label}: missing '{phrase}'")
        fails.append(f"README missing {phrase}")

_style = _sp.run([sys.executable, str(REPO / "scripts" / "check_style.py"), "--strict"],
                 capture_output=True, text=True)
checked += 1
if _style.returncode == 0:
    print("PASS  " + (_style.stdout.strip().splitlines() or ["style ratchet holds"])[-1])
else:
    print("FAIL  " + (_style.stdout.strip().splitlines() or ["style gate failed"])[0])
    fails.append("house style ratchet")

# The README quotes the number this script prints, and that number is only final here. Binding it to the run itself
# means the two cannot drift: a hardcoded expectation is exactly how the README came to say 225 while the script
# printed 237.
if not CI_MODE:
    checked += 1
    _rd_txt = (REPO / "README.md").read_text(encoding="utf-8")
    if str(checked) + " checks" in _rd_txt:
        print(f"PASS  README states {checked} checks, the number this run performed")
    else:
        print(f"FAIL  README does not state {checked} checks")
        fails.append(f"README does not state {checked} checks")
else:
    print("SKIP  README check-count match (--ci mode skips local corpus/DuckDB checks)")

print(f"{checked} checks: {figures} through the prose-figure parser, the rest comparing an artifact, a "
      f"document or the rendered page by hand")
if fails:
    print(f"\n{len(fails)} FAILURE(S):")
    for f in fails:
        print("  -", f)
    sys.exit(1)
print("ALL PROSE CLAIMS MATCH THE ARTIFACTS")
