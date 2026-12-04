#!/usr/bin/env python3
"""Probe one EU-budget URL and describe what it returns. Fetcher only.

Why this exists: PROBE-012 walks the EU budget chain rung by rung (MFF heading -> programme ->
budget line -> amending/transfer budget -> execution) and records, per rung, whether the source is
machine-readable or a document. A probe that cannot be re-run is a claim from memory, so this script
makes exactly one request for one URL given on the command line, prints the status, content type,
byte length and a structural summary of the body, and stops.

It invents nothing. It does not parse amounts, does not map budget lines, does not write to
`data/aerarium.duckdb` and does not touch `data/`. The raw body is only kept when `--save DIR` is
given, because raw responses are re-fetchable and `.eu-probe/` is gitignored.

What this probe already learned about the hosts, so the output is not misread:
  * `commission.europa.eu` and `ec.europa.eu` are ordinary HTML/JSON over HTTP and answer a browser
    user agent without a challenge, unlike `www.europarl.europa.eu` (AWS WAF, `202` challenge).
  * `ec.europa.eu/budget/...` has been partially migrated to `commission.europa.eu/...`; a `404`
    here usually means the page moved, so the site navigation is the route, not the guessed path.
  * A budget document is often served with `Content-Type: application/pdf` or as a `.xlsx` ZIP
    container; this script reports which, and never claims to have read the numbers inside.

Usage:
    python scripts/eu/fetch_budget.py <url> [--save DIR] [--max-links N]

Exit codes: 0 body described; 1 request failed; 2 bad arguments.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

UA = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36"
)
HEADERS = {
    "User-Agent": UA,
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,application/pdf,*/*;q=0.8",
    "Accept-Language": "en-GB,en;q=0.9",
}

DOC_EXT = re.compile(r"\.(pdf|xlsx?|csv|docx?|zip|json|xml|ods)(?:$|\?)", re.I)


def request(url: str, timeout: int = 60) -> tuple[int, dict, bytes, str]:
    req = urllib.request.Request(url, headers=HEADERS)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, dict(r.headers), r.read(), r.geturl()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers or {}), e.read(), url
    except urllib.error.URLError as e:
        print(f"ERROR could not request {url}: {e.reason}", file=sys.stderr)
        raise SystemExit(1)


def _text(html: str) -> str:
    t = re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", html)
    t = re.sub(r"(?s)<[^>]+>", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def describe_html(body: bytes, max_links: int) -> dict:
    s = body.decode("utf-8", "replace")
    title = re.search(r"(?is)<title[^>]*>(.*?)</title>", s)
    links = []
    ext_counts: dict[str, int] = {}
    for m in re.finditer(r'<a[^>]*href="([^"]+)"[^>]*>(.*?)</a>', s, re.S):
        href = m.group(1)
        if DOC_EXT.search(href):
            ext = DOC_EXT.search(href).group(1).lower()
            ext_counts[ext] = ext_counts.get(ext, 0) + 1
            links.append({"href": href, "text": _text(m.group(2))[:90]})
    challenges = "/.well-known/aws-waf" in s or "awsWafCookie" in s or "challenge.js" in s
    return {
        "kind": "html",
        "title": _text(title.group(1))[:200] if title else None,
        "tables": len(re.findall(r"(?is)<table\b", s)),
        "table_rows": len(re.findall(r"(?is)<tr\b", s)),
        "document_links": len(links),
        "document_links_by_extension": ext_counts,
        "document_links_sample": links[:max_links],
        "waf_challenge_markers": challenges,
        "chars": len(s),
        "head_text": _text(s)[:400],
    }


def describe_json(body: bytes, max_links: int) -> dict:
    try:
        d = json.loads(body)
    except ValueError:
        return {"kind": "json (unparseable)", "chars": len(body), "head": body[:200].decode("utf-8", "replace")}
    out = {"kind": "json", "chars": len(body)}
    if isinstance(d, dict):
        out["top_level_keys"] = list(d)[:30]
        if "paths" in d and isinstance(d["paths"], dict):
            paths = list(d["paths"])
            out["path_count"] = len(paths)
            out["paths_matching_budget"] = [
                p for p in paths if re.search(r"budg|expend|revenue|line|programme|mff|fts", p, re.I)
            ][:max_links]
            out["first_paths"] = paths[:20]
        for k in ("total", "count", "results", "data", "items"):
            if isinstance(d.get(k), list):
                out[f"{k}_items"] = len(d[k])
                if d[k] and isinstance(d[k][0], dict):
                    out[f"{k}_item_keys"] = list(d[k][0])[:30]
                break
    elif isinstance(d, list):
        out["items"] = len(d)
        if d and isinstance(d[0], dict):
            out["item_keys"] = list(d[0])[:30]
    return out


def describe_pdf(body: bytes) -> dict:
    m = re.search(rb"/Type\s*/Pages[^>]*?/Count\s+(\d+)", body)
    return {
        "kind": "pdf",
        "chars": len(body),
        "pages_declared": int(m.group(1)) if m else None,
        "starts_with_magic": body[:5] == b"%PDF-",
    }


def describe_csv(body: bytes) -> dict:
    line = body.split(b"\n", 1)[0].decode("utf-8", "replace")
    return {
        "kind": "csv/tsv",
        "chars": len(body),
        "header_fields": line.count(",") + 1,
        "header": line[:300],
        "line_count_sample": body.count(b"\n"),
    }


def describe_zip(body: bytes) -> dict:
    names = re.findall(rb"PK\x03\x04.{22}([A-Za-z0-9_\-/.]{1,80})", body, re.S)
    return {
        "kind": "zip (xlsx/docx/odt container)",
        "chars": len(body),
        "member_names_sample": [n.decode("utf-8", "replace") for n in names[:15]],
    }


def describe(ctype: str, body: bytes, max_links: int) -> dict:
    if "html" in ctype:
        return describe_html(body, max_links)
    if "json" in ctype:
        return describe_json(body, max_links)
    if "pdf" in ctype or body[:5] == b"%PDF-":
        return describe_pdf(body)
    if "csv" in ctype:
        return describe_csv(body)
    if "zip" in ctype or "officedocument" in ctype or "spreadsheet" in ctype or body[:2] == b"PK":
        return describe_zip(body)
    return {"kind": ctype or "unknown", "chars": len(body), "head": body[:200].decode("utf-8", "replace")}


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description="Probe one EU budget URL for shape. One request, no parsing of amounts.")
    ap.add_argument("url")
    ap.add_argument("--save", metavar="DIR", help="keep the raw body in DIR (gitignored .eu-probe by convention)")
    ap.add_argument("--max-links", type=int, default=8)
    a = ap.parse_args(argv)

    if urllib.parse.urlparse(a.url).scheme not in ("http", "https"):
        print("ERROR url must be http(s)", file=sys.stderr)
        return 2

    status, headers, body, final = request(a.url)
    ctype = headers.get("content-type", headers.get("Content-Type", ""))
    waf = headers.get("x-amzn-waf-action", headers.get("X-Amzn-Waf-Action", ""))

    print(f"requested   {a.url}")
    if final != a.url:
        print(f"final       {final}")
    print(f"status      {status}")
    print(f"content-type {ctype}")
    print(f"bytes       {len(body)}")
    for h in ("server", "Server", "x-amzn-waf-action", "X-Amzn-Waf-Action", "cache-control"):
        if headers.get(h):
            print(f"{h.lower():11s} {headers[h]}")
    if waf:
        print(f"note        AWS WAF action={waf}: body is a JS challenge, not the document")

    summary = describe(ctype, body, a.max_links)
    print("--- structure ---")
    print(json.dumps(summary, indent=2, ensure_ascii=False))

    if a.save:
        from pathlib import Path

        name = (urllib.parse.unquote(urllib.parse.urlparse(final).path.rstrip("/")).rsplit("/", 1)[-1] or "index") + (
            ".html" if "html" in ctype else ""
        )
        p = Path(a.save) / name
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(body)
        print(f"saved       {p}")

    return 0 if status < 400 else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
