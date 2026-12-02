#!/usr/bin/env python3
"""Build out/provenance.json: the page's map from a number back to the document that carries it.

WHY THIS EXISTS. The page asserted figures and cited primary sources, but a reader could not get from the page to
the repository, the findings that state each claim, or the artifacts themselves. For a project whose subject is
chain of custody, a published page with no path back to its own documents is the wrong artifact to ship.

WHY IT IS PARSED, NOT TYPED. The findings list is read out of docs/INDEX.md, which is where the project already
records each claim; the artifact list is read out of out/ itself. Typing either into the page would create a second
copy that drifts the first time a finding is added, and this project has been bitten by exactly that three times.

One judgement is made here and labelled: an artifact is listed as a download only if it is a data file, not the
page's own code. Listing app.js as a "download" would pad the list without informing anyone.
"""

from __future__ import annotations

import json
import pathlib
import re
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "out"
DOCS = ROOT / "docs"

# Where a reader lands. Read from the git remote so a fork publishes its own URLs rather than this repo's.
def _remote() -> str:
    try:
        url = subprocess.run(["git", "remote", "get-url", "origin"], cwd=ROOT,
                             capture_output=True, text=True, timeout=10).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return ""
    m = re.match(r"git@github\.com:(.+?)(?:\.git)?$", url)
    if m:
        return f"https://github.com/{m.group(1)}"
    m = re.match(r"https://github\.com/(.+?)(?:\.git)?$", url)
    if m:
        return f"https://github.com/{m.group(1)}"
    return ""


def parse_index() -> tuple[list[dict], list[dict]]:
    """Findings and probes, from the tables in docs/INDEX.md.

    The tables are markdown with a leading `| # | document | claim |` shape. A row is kept only when its second cell
    is a backticked filename that exists, so a renamed or missing document cannot silently become a dead link.
    """
    text = (DOCS / "INDEX.md").read_text(encoding="utf-8")
    findings: list[dict] = []
    probes: list[dict] = []
    section = None
    for line in text.splitlines():
        if line.startswith("## "):
            low = line.lower()
            section = "findings" if "finding" in low else ("probes" if "probe" in low else None)
            continue
        if section is None or not line.startswith("|"):
            continue
        cells = [c.strip() for c in line.strip("|").split("|")]
        if len(cells) < 3 or cells[0] in ("#", "") or set(cells[0]) <= {"-"}:
            continue
        m = re.search(r"`([^`]+\.md)`", cells[1])
        if not m:
            continue
        name = m.group(1)
        if not (DOCS / name).exists():
            continue
        row = {
            "ref": cells[0],
            "file": name,
            "claim": re.sub(r"\s+", " ", cells[2]).strip(),
            "url": None,  # filled below, once the remote is known
        }
        (findings if section == "findings" else probes).append(row)
    return findings, probes


def main() -> int:
    repo = _remote()
    if not repo:
        print("no github remote; the page would carry no repository link", flush=True)
    findings, probes = parse_index()
    if not findings:
        print("no findings parsed from docs/INDEX.md", flush=True)
        return 1
    for row in findings + probes:
        row["url"] = f"{repo}/blob/main/docs/{row['file']}" if repo else ""

    # Data files a reader can take away. The page's own markup and code are not downloads.
    # Excluded by rule rather than by name: the page shell, its assets, and the embedded payloads are not downloads,
    # and provenance.json would otherwise list itself. Naming them here made the manifest's undeclared-read check
    # report four files this script never opens, which is exactly the ambiguity that check exists to remove.
    artifacts = []
    for f in sorted(OUT.rglob("*")):
        if not f.is_file():
            continue
        rel = f.relative_to(OUT).as_posix()
        if (rel.startswith("assets/") or f.suffix == ".html"
                or rel.endswith("-data.json") or rel == "provenance.json"
                or rel == "gifts_donors.csv"):
            continue
        if f.suffix not in (".json", ".csv"):
            continue
        artifacts.append({
            "name": rel,
            "bytes": f.stat().st_size,
            "url": f"{repo}/blob/main/out/{rel}" if repo else rel,
        })

    payload = {
        "generated_by": "scripts/build_provenance.py",
        "repo": repo,
        "findings": findings,
        "probes": probes,
        "artifacts": artifacts,
        "note": ("Findings and probes are parsed from docs/INDEX.md, which is where this project records what each "
                 "document claims; the artifact list is the contents of out/. Links point at the repository, so a "
                 "reader can open the document that carries every figure on this page."),
    }
    (OUT / "provenance.json").write_text(json.dumps(payload, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"wrote out/provenance.json: {len(findings)} findings, {len(probes)} probes, "
          f"{len(artifacts)} downloadable artifacts, repo {repo or '(none)'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
