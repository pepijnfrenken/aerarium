#!/usr/bin/env python3
"""Ingest EU Transparency Register organisations (June 2026 XML) & EP accredited passes into out/eu-lobbying.json.

Sources:
  - Organisations in Transparency Register (2026-06-30 XML, data.europa.eu, CC BY 4.0)
  - Accredited persons for access to the European Parliament (XML, transparency-register.europa.eu)

Methodological & privacy rules:
  - Stream-parsed with XML 1.1 control-character sanitization so Python stdlib Expat parses cleanly.
  - Strictly aggregate/organisation level: ZERO street addresses, postcodes, phone numbers, or
    individual accredited lobbyist names are ever stored or emitted.
  - Lobbying spend brackets (`costs` for companies/associations, `totalAnnualRevenue` for
    consultancies/law firms) stay separate from `totalBudget` declared by NGOs/think tanks/universities,
    and cost intervals keep explicit `cost_min_eur` and `cost_mid_eur` bounds.
"""

from __future__ import annotations

import hashlib
import io
import json
import re
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from pathlib import Path

import requests

REPO = Path(__file__).resolve().parents[2]
PROBE = REPO / ".eu-probe"
OUT = REPO / "out" / "eu-lobbying.json"

TR_ORGS_URL = "https://data.europa.eu/data-management/store/api/data/sg/01M323JV693WY8VP2989DA0ZR2"
TR_ACC_URL = "https://transparency-register.europa.eu/odplastaccreditedxml_en"
TR_ORGS_FILE = PROBE / "tr_organisations_2026_jun.xml"
TR_ACC_FILE = PROBE / "tr_accredited_persons.xml"

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"}
BAD_REF = re.compile(rb"&#(?:0|[1-8]|1[12]|1[4-9]|2\d|3[01]|x0*[0-8bBcCeEfF]|x1[0-9a-fA-F]);")


class CleanXmlStream(io.RawIOBase):
    """Downgrade XML 1.1 declaration to 1.0 and blank XML 1.0-disallowed control char refs."""

    def __init__(self, path: Path) -> None:
        self.f = path.open("rb")
        self.first = True

    def read(self, n: int = -1) -> bytes:
        chunk = self.f.read(n if n and n > 0 else 262144)
        if not chunk:
            return b""
        if self.first:
            chunk = chunk.replace(b"version='1.1'", b"version='1.0'").replace(b'version="1.1"', b'version="1.0"')
            self.first = False
        return BAD_REF.sub(b" ", chunk)

    def close(self) -> None:
        self.f.close()


def local(tag: str) -> str:
    return tag.split("}", 1)[-1]


def ensure_file(dest: Path, url: str) -> str:
    PROBE.mkdir(parents=True, exist_ok=True)
    if not dest.exists():
        with requests.get(url, headers=UA, stream=True, timeout=90) as r:
            r.raise_for_status()
            with dest.open("wb") as f:
                for chunk in r.iter_content(262144):
                    if chunk:
                        f.write(chunk)
    h = hashlib.sha256()
    with dest.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def num_val(text: str | None) -> float | None:
    if not text:
        return None
    s = text.strip().replace(",", "")
    if not s:
        return None
    try:
        return float(s)
    except ValueError:
        return None


def parse_range(elem: ET.Element | None) -> tuple[float | None, float | None, float | None]:
    """Return (min_eur, max_eur, mid_eur) from a CostRange element."""
    if elem is None:
        return None, None, None
    cmin = cmax = cab = None
    for ch in elem.iter():
        lt = local(ch.tag)
        if lt == "min":
            cmin = num_val(ch.text)
        elif lt == "max":
            cmax = num_val(ch.text)
        elif lt == "absoluteCost":
            cab = num_val(ch.text)
    if cab is not None:
        return cab, cab, cab
    if cmin is not None and cmax is not None:
        return cmin, cmax, round((cmin + cmax) / 2.0, 2)
    if cmax is not None:
        return 0.0, cmax, round(cmax / 2.0, 2)
    if cmin is not None:
        return cmin, None, cmin
    return None, None, None


def parse_accredited(path: Path) -> tuple[str, int, Counter]:
    """Count active EP accredited badges per organisation ID without storing person names."""
    export_date = ""
    total = 0
    per_org: Counter = Counter()
    with CleanXmlStream(path) as fh:
        for _ev, elem in ET.iterparse(fh, events=("end",)):
            lt = local(elem.tag)
            if lt == "exportDate" and not export_date:
                export_date = (elem.text or "").strip()
            elif lt == "accreditedPerson":
                total += 1
                org_id = ""
                for ch in elem:
                    if local(ch.tag) == "orgIdentificationCode":
                        org_id = (ch.text or "").strip()
                        break
                if org_id:
                    per_org[org_id] += 1
                elem.clear()
    return export_date, total, per_org


def main() -> int:
    orgs_sha = ensure_file(TR_ORGS_FILE, TR_ORGS_URL)
    acc_sha = ensure_file(TR_ACC_FILE, TR_ACC_URL)
    acc_export_date, total_passes, passes_by_org = parse_accredited(TR_ACC_FILE)

    org_export_date = ""
    total_orgs = 0
    total_fte = 0.0
    cost_min_sum = 0.0
    cost_mid_sum = 0.0
    ngo_budget_sum = 0.0
    eu_grants_sum = 0.0
    orgs_with_eu_grants = 0
    orgs_with_passes = 0
    grant_outliers = []

    by_cat = defaultdict(lambda: {
        "category": "", "organisations": 0, "fte": 0.0, "ep_passes": 0,
        "cost_min_eur": 0.0, "cost_mid_eur": 0.0, "declared_budget_eur": 0.0, "eu_grants_eur": 0.0,
    })
    by_country = defaultdict(lambda: {
        "country": "", "organisations": 0, "ep_passes": 0, "cost_min_eur": 0.0, "cost_mid_eur": 0.0,
    })
    by_interest: Counter = Counter()

    all_spenders = []
    consultancies = []
    think_tanks = []
    tt_countries = defaultdict(lambda: {
        "country": "", "organisations": 0, "ep_passes": 0, "eu_grants_eur": 0.0, "declared_budget_eur": 0.0,
    })

    with CleanXmlStream(TR_ORGS_FILE) as fh:
        for _ev, elem in ET.iterparse(fh, events=("end",)):
            lt = local(elem.tag)
            if lt == "exportDate" and not org_export_date:
                org_export_date = (elem.text or "").strip()
                continue
            if lt != "interestRepresentative":
                continue

            total_orgs += 1
            oid = name = acronym = cat = city = country = ""
            fte = 0.0
            interests = []
            c_min = c_max = c_mid = None
            t_budget = None
            grants_eur = 0.0
            contributors = []

            for ch in elem:
                ct = local(ch.tag)
                if ct == "identificationCode":
                    oid = (ch.text or "").strip()
                elif ct == "name":
                    for sub in ch:
                        if local(sub.tag) == "originalName" and sub.text:
                            name = " ".join(sub.text.split())
                            break
                    if not name and ch.text:
                        name = " ".join(ch.text.split())
                elif ct == "acronym" and ch.text:
                    acronym = ch.text.strip()
                elif ct == "registrationCategory" and ch.text:
                    cat = " ".join(ch.text.split())
                elif ct == "headOffice":
                    # Explicitly skip address, postCode, phone
                    for sub in ch:
                        st = local(sub.tag)
                        if st == "city" and sub.text:
                            city = " ".join(sub.text.split())
                        elif st == "country" and sub.text:
                            country = " ".join(sub.text.split())
                elif ct == "members":
                    for sub in ch:
                        if local(sub.tag) == "members":
                            fv = num_val(sub.text)
                            if fv is not None:
                                fte = round(fv, 2)
                            break
                elif ct == "interests":
                    for sub in ch:
                        if local(sub.tag) == "interest":
                            it_txt = ""
                            for gc in sub:
                                if local(gc.tag) == "name" and gc.text:
                                    it_txt = " ".join(gc.text.split())
                                    break
                            if not it_txt and sub.text:
                                it_txt = " ".join(sub.text.split())
                            if it_txt:
                                interests.append(it_txt)
                                by_interest[it_txt] += 1
                elif ct == "financialData":
                    for fch in ch:
                        if local(fch.tag) != "closedYear":
                            continue
                        for sub in fch:
                            st = local(sub.tag)
                            if st in ("costs", "totalAnnualRevenue"):
                                mn, mx, md = parse_range(sub)
                                if md is not None:
                                    c_min, c_max, c_mid = mn, mx, md
                            elif st == "totalBudget":
                                _, _, tb = parse_range(sub)
                                if tb is not None:
                                    t_budget = tb
                            elif st == "grants":
                                for g in sub:
                                    if local(g.tag) == "grant":
                                        for gc in g.iter():
                                            if local(gc.tag) == "absoluteCost":
                                                gv = num_val(gc.text)
                                                if gv:
                                                    grants_eur += gv
                            elif st == "contributions":
                                for cb in sub:
                                    if local(cb.tag) == "contributor":
                                        cname = ""
                                        camt = 0.0
                                        for csub in cb:
                                            cst = local(csub.tag)
                                            if cst == "name" and csub.text:
                                                cname = " ".join(csub.text.split())
                                            elif cst == "amount":
                                                for ac in csub.iter():
                                                    if local(ac.tag) == "absoluteCost":
                                                        av = num_val(ac.text)
                                                        if av:
                                                            camt = av
                                        if cname and camt > 0:
                                            contributors.append({"name": cname, "amount_eur": round(camt, 2)})

            ep_passes = passes_by_org.get(oid, 0)
            if ep_passes > 0:
                orgs_with_passes += 1
            total_fte += fte
            if c_min is not None:
                cost_min_sum += c_min
            if c_mid is not None:
                cost_mid_sum += c_mid
            if t_budget is not None:
                ngo_budget_sum += t_budget
            if grants_eur > 0:
                eu_grants_sum += grants_eur
                orgs_with_eu_grants += 1
                if grants_eur >= 1_000_000_000:
                    grant_outliers.append({
                        "id": oid, "name": name, "category": cat, "country": country.title(),
                        "declared_grants_eur": round(grants_eur, 2),
                    })

            ca = by_cat[cat or "Unspecified"]
            ca["category"] = cat or "Unspecified"
            ca["organisations"] += 1
            ca["fte"] = round(ca["fte"] + fte, 1)
            ca["ep_passes"] += ep_passes
            ca["cost_min_eur"] = round(ca["cost_min_eur"] + (c_min or 0.0), 2)
            ca["cost_mid_eur"] = round(ca["cost_mid_eur"] + (c_mid or 0.0), 2)
            ca["declared_budget_eur"] = round(ca["declared_budget_eur"] + (t_budget or 0.0), 2)
            ca["eu_grants_eur"] = round(ca["eu_grants_eur"] + grants_eur, 2)

            ctry = (country or "UNKNOWN").title()
            if ctry == "Usa":
                ctry = "United States"
            elif ctry == "Uk":
                ctry = "United Kingdom"
            co = by_country[ctry]
            co["country"] = ctry
            co["organisations"] += 1
            co["ep_passes"] += ep_passes
            co["cost_min_eur"] = round(co["cost_min_eur"] + (c_min or 0.0), 2)
            co["cost_mid_eur"] = round(co["cost_mid_eur"] + (c_mid or 0.0), 2)

            if c_mid is not None and c_mid >= 200_000:
                all_spenders.append({
                    "id": oid,
                    "name": name,
                    "acronym": acronym or None,
                    "category": cat,
                    "country": ctry,
                    "city": city or None,
                    "cost_min_eur": round(c_min, 2) if c_min is not None else None,
                    "cost_max_eur": round(c_max, 2) if c_max is not None else None,
                    "cost_mid_eur": round(c_mid, 2),
                    "fte": fte,
                    "ep_passes": ep_passes,
                    "eu_grants_eur": round(grants_eur, 2),
                    "interests": interests[:4],
                })

            if cat in ("Professional consultancies", "Law firms", "Self-employed individuals") and (c_mid or 0) > 0:
                consultancies.append({
                    "id": oid,
                    "name": name,
                    "acronym": acronym or None,
                    "category": cat,
                    "country": ctry,
                    "cost_min_eur": round(c_min, 2) if c_min is not None else None,
                    "cost_max_eur": round(c_max, 2) if c_max is not None else None,
                    "cost_mid_eur": round(c_mid, 2),
                    "fte": fte,
                    "ep_passes": ep_passes,
                })

            if cat == "Think tanks and research institutions":
                tc = tt_countries[ctry]
                tc["country"] = ctry
                tc["organisations"] += 1
                tc["ep_passes"] += ep_passes
                tc["eu_grants_eur"] = round(tc["eu_grants_eur"] + grants_eur, 2)
                tc["declared_budget_eur"] = round(tc["declared_budget_eur"] + (t_budget or 0.0), 2)
                contributors.sort(key=lambda x: -x["amount_eur"])
                think_tanks.append({
                    "id": oid,
                    "name": name,
                    "acronym": acronym or None,
                    "country": ctry,
                    "city": city or None,
                    "cost_min_eur": round(c_min, 2) if c_min is not None else None,
                    "cost_max_eur": round(c_max, 2) if c_max is not None else None,
                    "cost_mid_eur": round(c_mid, 2) if c_mid is not None else None,
                    "declared_budget_eur": round(t_budget, 2) if t_budget is not None else None,
                    "eu_grants_eur": round(grants_eur, 2),
                    "fte": fte,
                    "ep_passes": ep_passes,
                    "top_contributors": contributors[:5],
                    "interests": interests[:4],
                })

            elem.clear()

    all_spenders.sort(key=lambda x: (-(x["cost_min_eur"] or 0), -x["cost_mid_eur"], -x["ep_passes"], -x["fte"], x["name"]))
    consultancies.sort(key=lambda x: (-x["cost_mid_eur"], -x["ep_passes"], x["name"]))
    # Split Category IV Think tanks into policy-access ranking (EP passes & lobbying costs) and grants ranking
    think_tanks_by_access = sorted(
        think_tanks,
        key=lambda x: (-x["ep_passes"], -(x["cost_mid_eur"] or 0.0), -x["fte"], -x["eu_grants_eur"], x["name"]),
    )
    think_tanks_by_grants = sorted(
        think_tanks,
        key=lambda x: (-x["eu_grants_eur"], -(x["declared_budget_eur"] or 0.0), -x["ep_passes"], x["name"]),
    )
    seen_tt = set()
    think_tanks_merged = []
    for item in think_tanks_by_access[:25] + think_tanks_by_grants[:25]:
        if item["id"] not in seen_tt:
            seen_tt.add(item["id"])
            think_tanks_merged.append(item)

    grant_outliers.sort(key=lambda x: -x["declared_grants_eur"])
    top_outlier_sum = grant_outliers[0]["declared_grants_eur"] if grant_outliers and grant_outliers[0]["declared_grants_eur"] > 50_000_000_000 else 0.0

    tt_cat = by_cat.get("Think tanks and research institutions", {})
    payload = {
        "generated_by": "scripts/eu/ingest_transparency_register.py",
        "sources": {
            "organisations": {
                "title": "EU Transparency Register organisations",
                "url": TR_ORGS_URL,
                "licence": "CC BY 4.0 (European Commission / data.europa.eu)",
                "export_date": org_export_date,
                "sha256": orgs_sha,
            },
            "accredited_persons": {
                "title": "Accredited persons for access to the European Parliament",
                "url": TR_ACC_URL,
                "licence": "CC BY 4.0 (Joint Transparency Register Secretariat)",
                "export_date": acc_export_date,
                "sha256": acc_sha,
            },
        },
        "privacy_note": "Organisation-level export only; street addresses, postcodes, phones, and individual lobbyist names are omitted.",
        "summary": {
            "total_organisations": total_orgs,
            "total_ep_passes": total_passes,
            "orgs_with_ep_passes": orgs_with_passes,
            "total_fte": round(total_fte, 1),
            "declared_cost_min_eur": round(cost_min_sum, 2),
            "declared_cost_mid_eur": round(cost_mid_sum, 2),
            "ngo_declared_budget_eur": round(ngo_budget_sum, 2),
            "orgs_declaring_eu_grants": orgs_with_eu_grants,
            "declared_eu_grants_eur": round(eu_grants_sum, 2),
            "declared_grants_excl_single_outlier_eur": round(eu_grants_sum - top_outlier_sum, 2),
            "grant_outliers": grant_outliers,
        },
        "by_category": sorted(by_cat.values(), key=lambda x: -x["organisations"]),
        "by_country": sorted(by_country.values(), key=lambda x: -x["organisations"])[:30],
        "by_policy_interest": [{"interest": k, "organisations": v} for k, v in by_interest.most_common(25)],
        "top_spenders": all_spenders[:40],
        "top_consultancies": consultancies[:25],
        "think_tanks": {
            "summary": {
                "organisations": tt_cat.get("organisations", 0),
                "fte": tt_cat.get("fte", 0.0),
                "ep_passes": tt_cat.get("ep_passes", 0),
                "cost_min_eur": tt_cat.get("cost_min_eur", 0.0),
                "cost_mid_eur": tt_cat.get("cost_mid_eur", 0.0),
                "declared_budget_eur": tt_cat.get("declared_budget_eur", 0.0),
                "eu_grants_eur": tt_cat.get("eu_grants_eur", 0.0),
                "orgs_with_eu_grants": sum(1 for t in think_tanks if t["eu_grants_eur"] > 0),
            },
            "by_country": sorted(tt_countries.values(), key=lambda x: -x["organisations"])[:20],
            "top_by_access": think_tanks_by_access[:25],
            "top_by_grants": think_tanks_by_grants[:25],
            "top_organisations": think_tanks_merged,
        },
    }
    OUT.write_text(json.dumps(payload, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    s = payload["summary"]
    tt = payload["think_tanks"]["summary"]
    print(f"wrote {OUT}: {s['total_organisations']} orgs, {s['total_ep_passes']} EP passes, "
          f"cost min EUR {s['declared_cost_min_eur']/1e6:,.1f}m / mid EUR {s['declared_cost_mid_eur']/1e6:,.1f}m, "
          f"grants EUR {s['declared_eu_grants_eur']/1e6:,.1f}m, {tt['organisations']} think tanks")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
