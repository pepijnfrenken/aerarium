#!/usr/bin/env python3
"""Index PDF links in the saved EU-5 Wayback CDX listings and replay bodies."""

import argparse
import concurrent.futures
import json
from html.parser import HTMLParser
from pathlib import Path
import subprocess
from urllib.parse import urljoin, urlsplit

RAW = Path('.eu-probe')
BASE = '/contracts-and-grants/en'
SECTION = BASE + '/political-parties-and-foundations'
PAGES = {BASE, SECTION} | {
    f'{SECTION}/{name}' for name in (
        'european-political-parties', 'european-political-foundations',
        'audit-reports-and-donations', 'authority', 'legal-framework',
    )
}


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hrefs = []

    def handle_starttag(self, tag, attrs):
        if tag == 'a':
            self.hrefs.extend(value for key, value in attrs if key == 'href' and value)


def replay(row):
    _, timestamp, original, _, _, digest, _ = row
    url = f'https://web.archive.org/web/{timestamp}id_/{original}'
    prefix = RAW / f'eu5-replay-{timestamp}-{digest}'
    meta = prefix.with_suffix('.json')
    if meta.exists():
        previous = json.loads(meta.read_text())
        if previous['status']:
            return previous
    body = prefix.with_suffix('.body')
    result = subprocess.run([
        'curl', '-sS', '--max-time', '12', '-D', str(prefix.with_suffix('.headers')),
        '-o', str(body), '-w', '%{http_code}\t%{content_type}\t%{size_download}', url,
    ], text=True, capture_output=True)
    status, content_type, size = result.stdout.split('\t')
    record = dict(url=url, timestamp=timestamp, original=original,
                  status=int(status), content_type=content_type, bytes=int(size),
                  pdf_links=None, navigation_links=None)
    if result.returncode:
        record['error'] = result.stderr.strip()
    if record['status'] == 200 and 'html' in content_type and not result.returncode:
        links = Links()
        links.feed(body.read_text(errors='replace'))
        urls = set(urljoin(original, href) for href in links.hrefs)
        record['pdf_links'] = sorted(u for u in urls if urlsplit(u).path.lower().endswith('.pdf'))
        record['navigation_links'] = sorted(u for u in urls if urlsplit(u).path.lower().startswith(SECTION))
    meta.write_text(json.dumps(record, ensure_ascii=False) + '\n')
    return record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--replay', action='store_true', help='fetch missing representative replays with curl')
    parser.add_argument('--funded-pages', action='store_true', help='replay the two funded-recipient pages first')
    parser.add_argument('--one-per-year', action='store_true', help='replay one representative per page and year')
    flags = parser.parse_args()
    rows = {tuple(row) for f in RAW.glob('eu5-wayback-*.body')
            for row in json.loads(f.read_text())[1:]}
    rows = sorted(rows, key=lambda row: (row[1], row[2], row[4]))
    captures = [row for row in rows if urlsplit(row[2]).path.lower().rstrip('/') in PAGES]
    groups = {}
    for row in captures:
        if row[4] in ('200', '-'):
            groups.setdefault(row[5], []).append(row)
    if flags.funded_pages:
        selected = {row[5] for row in captures if 'european-political-' in urlsplit(row[2]).path}
        groups = {key: group for key, group in groups.items() if key in selected}
    if flags.one_per_year:
        by_page_year = {}
        for row in captures:
            if row[4] == '200' and row[5] in groups:
                page_year = (urlsplit(row[2]).path.lower().rstrip('/'), row[1][:4])
                by_page_year[page_year] = row[5]
        groups = {key: groups[key] for key in dict.fromkeys(by_page_year.values())}
    indexed = {}
    if flags.replay:
        def from_group(group):
            # Prefer original HTML records. A revisit may still replay cleanly.
            for row in sorted(group, key=lambda row: row[4] != '200')[:3]:
                result = replay(row)
                if result['pdf_links'] is not None:
                    break
            return group[0][5], result

        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            indexed.update(pool.map(from_group, groups.values()))
    else:
        for f in sorted(RAW.glob('eu5-replay-*.json')):
            key = f.stem.rsplit('-', 1)[-1]
            result = json.loads(f.read_text())
            if key not in indexed or result['pdf_links'] is not None:
                indexed[key] = result
    print(json.dumps({
        'capture_columns': ['urlkey', 'timestamp', 'original', 'mimetype', 'statuscode', 'digest', 'length'],
        'captures': captures,
        'replays_by_cdx_digest': indexed,
        'other_cdx_records': [row for row in rows if urlsplit(row[2]).path.lower().rstrip('/') not in PAGES],
    }, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
