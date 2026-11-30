#!/usr/bin/env python3
"""Fetch official 2025 Algemene Rekenkamer Verantwoordingsonderzoek verdicts from rekenkamer.nl.

Reads the 21 'Resultaten verantwoordingsonderzoek 2025' publication URLs already indexed in
out/rekenkamer.json (published 20 May 2026), fetches each structured HTML summary page, and extracts:
  * the official 'Samenvattend oordeel' snippet,
  * the structured 'Onvolkomenheden' table rows (name, 2025 severity/status),
  * direct links to the primary Rekenkamer publication page and PDF.

Writes out/rekenkamer-verdicts-2025.json. Keeps the existing 2,677-document title-attachment counts
untouched; this dataset covers ONLY the 21 Verantwoordingsonderzoek 2025 HTML pages read here.
"""
from __future__ import annotations

import datetime
import html as html_lib
import json
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import requests

ROOT = Path(__file__).resolve().parents[1]
RK_IN = ROOT / "out" / "rekenkamer.json"
OUT = ROOT / "out" / "rekenkamer-verdicts-2025.json"

# Explicit chapter mapping from 2025 VO titles (covers new 2025 ministries XX, XXII, XXIII and XVII)
TITLE_CHAPTER_RULES: list[tuple[str, list[str]]] = [
    ("de koning", ["I"]),
    ("overige hoge colleges", ["IIB"]),
    ("staten-generaal", ["II"]),
    ("algemene zaken", ["III"]),
    ("koninkrijksrelaties", ["IV", "H"]),
    ("buitenlandse zaken", ["V"]),
    ("justitie en veiligheid", ["VI"]),
    ("binnenlandse zaken", ["VII", "B", "C"]),
    ("onderwijs, cultuur", ["VIII"]),
    ("financiën", ["IX"]),
    ("defensie", ["X", "K"]),
    ("infrastructuur", ["XII", "A", "J"]),
    ("economische zaken", ["XIII", "L"]),
    ("landbouw", ["XIV", "F"]),
    ("sociale zaken", ["XV"]),
    ("volksgezondheid", ["XVI"]),
    ("buitenlandse handel", ["XVII"]),
    ("asiel en migratie", ["XX"]),
    ("volkshuisvesting", ["XXII"]),
    ("klimaat en groene groei", ["XXIII", "M"]),
]


def clean_html(s: str) -> str:
    s = re.sub(r"<script[^>]*>.*?</script>", " ", s, flags=re.S | re.I)
    s = re.sub(r"<style[^>]*>.*?</style>", " ", s, flags=re.S | re.I)
    s = re.sub(r"<[^>]+>", " ", s)
    s = html_lib.unescape(s)
    return re.sub(r"\s+", " ", s).strip()


def chapters_for_title(title: str, existing_hits: list[str]) -> list[str]:
    low = title.lower()
    for needle, chs in TITLE_CHAPTER_RULES:
        if needle in low:
            return chs
    return existing_hits


def parse_vo_html(page_html: str) -> dict[str, Any]:
    """Extract summary verdict and onvolkomenheden rows from a Rekenkamer VO 2025 HTML page."""
    tables = re.findall(r"<table[^>]*>(.*?)</table>", page_html, flags=re.S | re.I)
    imperfections: list[dict[str, str]] = []
    serious_count = 0
    normal_count = 0
    resolved_count = 0

    for tbl in tables:
        plain_tbl = clean_html(tbl).lower()
        if plain_tbl.startswith("legenda"):
            continue
        if "onvolkomenhe" not in plain_tbl and "2025" not in plain_tbl:
            continue
        rows = re.findall(r"<tr[^>]*>(.*?)</tr>", tbl, flags=re.S | re.I)
        if not rows:
            continue
        header_cells = [clean_html(c) for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", rows[0], flags=re.S | re.I)]
        col_2025 = next((i for i, h in enumerate(header_cells) if "2025" in h and "ontwikkeling" not in h.lower()), -1)
        col_dev = next((i for i, h in enumerate(header_cells) if "ontwikkeling" in h.lower()), -1)

        section = "existing"
        for tr in rows[1:]:
            cells = [clean_html(c) for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", tr, flags=re.S | re.I)]
            if not cells or not cells[0]:
                continue
            topic = cells[0]
            low_t = topic.lower()
            if any(low_t.startswith(p) for p in (
                "bestaande onvolkomenhe",
                "nieuwe onvolkomenhe",
                "opgeloste onvolkomenhe",
                "vervallen onvolkomenhe",
                "ernstige onvolkomenhe",
                "onvolkomenhe",
                "onderwerp",
            )):
                if "nieuw" in low_t:
                    section = "new"
                elif "opgelost" in low_t:
                    section = "resolved"
                elif "vervallen" in low_t:
                    section = "lapsed"
                else:
                    section = "existing"
                continue

            # Determine 2025 status from the 2025 column (or fallback to all status cells)
            cell_2025 = cells[col_2025] if 0 <= col_2025 < len(cells) else " ".join(cells[1:])
            dev_cell = cells[col_dev] if 0 <= col_dev < len(cells) else ""

            if "✔" in cell_2025 or "opgelost" in cell_2025.lower() or section == "resolved":
                status = "opgelost"
                resolved_count += 1
            elif "⛒" in cell_2025 or "ernstig" in cell_2025.lower():
                status = "ernstige onvolkomenheid"
                serious_count += 1
            elif "✖" in cell_2025 or section in ("existing", "new"):
                status = "onvolkomenheid"
                normal_count += 1
            else:
                continue

            dev_label = ""
            if "►" in dev_cell:
                dev_label = "progress"
            elif "∥" in dev_cell or "||" in dev_cell:
                dev_label = "little_progress"

            imperfections.append({
                "topic": topic[:140],
                "status": status,
                "section": section,
                "development_2025": dev_label,
            })

    # Extract concise summary verdict paragraph
    plain = clean_html(page_html)
    summary = ""
    m = re.search(
        r"(Samenvattend oordeel[^.]{0,180}\.[^.]{0,260}\.)",
        plain,
        flags=re.I,
    )
    if m:
        summary = m.group(1).strip()
    else:
        m2 = re.search(
            r"(goedkeurend oordeel|negatief oordeel|met beperking|geen onvolkomenheden)[^.]{0,220}\.",
            plain,
            flags=re.I,
        )
        if m2:
            summary = m2.group(0).strip()

    has_negative = bool(re.search(r"negatie[fv]\w*\s+oorde", plain, flags=re.I))
    has_clean = bool(re.search(r"geen\s+(?:nieuwe\s+|bestaande\s+)?onvolkomenheden", plain, flags=re.I)) and serious_count == 0 and normal_count == 0

    return {
        "summary": summary[:360],
        "has_negative_opinion": has_negative,
        "clean_no_imperfections": has_clean,
        "serious_imperfections": serious_count,
        "imperfections_count": normal_count,
        "resolved_in_2025": resolved_count,
        "imperfections": imperfections[:15],
    }


def fetch_doc(doc: dict) -> dict[str, Any]:
    url = doc["page"]
    r = requests.get(url, headers={"User-Agent": "Mozilla/5.0 (compatible; aerarium/0.1)"}, timeout=25)
    r.raise_for_status()
    parsed = parse_vo_html(r.text)
    existing_hits = [h.get("chapter") for h in (doc.get("hits") or []) if h.get("chapter")]
    chs = chapters_for_title(doc.get("title") or "", existing_hits)
    return {
        "title": doc.get("title"),
        "date": (doc.get("date") or "")[:10],
        "chapters": chs,
        "page_url": url,
        "pdf_url": doc.get("pdf") or "",
        **parsed,
    }


def main() -> int:
    rk = json.loads(RK_IN.read_text(encoding="utf-8"))
    vo25 = [
        d for d in rk.get("documents", [])
        if d.get("kind") == "verantwoordingsonderzoek"
        and "2025" in (d.get("title") or "")
        and "erratum" not in (d.get("title") or "").lower()
        and d.get("page")
    ]
    print(f"Fetching {len(vo25)} Verantwoordingsonderzoek 2025 HTML pages from rekenkamer.nl...", flush=True)

    reports: list[dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=5) as pool:
        futs = [pool.submit(fetch_doc, d) for d in vo25]
        for fut in as_completed(futs):
            reports.append(fut.result())

    reports.sort(key=lambda x: (x["chapters"][0] if x["chapters"] else "ZZ", x["title"]))

    by_chapter: dict[str, dict[str, Any]] = {}
    for rep in reports:
        for ch in rep["chapters"]:
            if ch not in by_chapter:
                by_chapter[ch] = rep

    payload = {
        "generated_by": "scripts/fetch_rekenkamer_verdicts.py",
        "retrieved_at": datetime.date.today().isoformat(),
        "source": {
            "publisher": "Algemene Rekenkamer — Resultaten verantwoordingsonderzoek 2025",
            "url": "https://www.rekenkamer.nl",
            "licence": "Geen licentieverklaring aangetroffen; publicatie is wettelijk voorgeschreven",
            "note": (
                "Parsed from the structured HTML summary pages of the 2025 Verantwoordingsonderzoek "
                "(published 20 May 2026). Covers only these 2025 ministry audit summaries; the broader "
                "2,677-document Rekenkamer sitemap corpus remains titles-only with unread PDFs."
            ),
        },
        "reports_count": len(reports),
        "chapters_covered": len(by_chapter),
        "reports": reports,
        "by_chapter": by_chapter,
    }
    OUT.write_text(json.dumps(payload, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"wrote {OUT}: {len(reports)} reports covering {len(by_chapter)} chapters")
    for rep in reports:
        print(
            f"  {str(rep['chapters']):<18} | serious={rep['serious_imperfections']} "
            f"imperf={rep['imperfections_count']} resolved={rep['resolved_in_2025']} "
            f"neg={rep['has_negative_opinion']} | {rep['title'][:52]}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
