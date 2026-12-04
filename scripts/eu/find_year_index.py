#!/usr/bin/env python3
"""Index PDF links in the saved EU-5 Wayback CDX listings and replay bodies."""

import argparse
import concurrent.futures
import gzip
import json
from html.parser import HTMLParser
from pathlib import Path
import re
import subprocess
from urllib.parse import urljoin, urlsplit

REPO = Path(__file__).resolve().parents[2]
RAW = REPO / ".eu-probe"
BASE = '/contracts-and-grants/en'
SECTION = BASE + '/political-parties-and-foundations'
PAGES = {BASE, SECTION} | {
    f'{SECTION}/{name}' for name in (
        'european-political-parties', 'european-political-foundations',
        'audit-reports-and-donations', 'authority', 'legal-framework',
    )
}
CDX_PAGE_LISTS = ('root', 'section', 'european-political-parties',
                  'european-political-foundations', 'audit-reports-and-donations', 'wildcard')


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hrefs = []

    def handle_starttag(self, tag, attrs):
        if tag == 'a':
            self.hrefs.extend(value for key, value in attrs if key == 'href' and value)


def extract_links(record, body):
    if record['status'] != 200 or 'html' not in record['content_type'] or record.get('error'):
        return record
    contents = body.read_bytes()
    if contents.startswith(b'\x1f\x8b'):
        contents = gzip.decompress(contents)
    links = Links()
    links.feed(contents.decode('utf-8', errors='replace'))
    urls = {urljoin(record['original'], href) for href in links.hrefs}
    record['pdf_links'] = sorted(u for u in urls if urlsplit(u).path.lower().endswith('.pdf'))
    record['navigation_links'] = sorted(u for u in urls if urlsplit(u).path.lower().startswith(SECTION))
    return record


def replay(row):
    _, timestamp, original, _, _, digest, _ = row
    url = f'https://web.archive.org/web/{timestamp}id_/{original}'
    prefix = RAW / f'eu5-replay-{timestamp}-{digest}'
    body = prefix.with_suffix('.body')
    meta = prefix.with_suffix('.json')
    if meta.exists():
        previous = json.loads(meta.read_text(encoding='utf-8'))
        if previous['status']:
            return extract_links(previous, body)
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
    extract_links(record, body)
    meta.write_text(json.dumps(record, ensure_ascii=False) + '\n', encoding='utf-8')
    return record


def measure(url, name):
    body = RAW / f'eu5-amount-{name}.body'
    headers = RAW / f'eu5-amount-{name}.headers'
    result = subprocess.run([
        'curl', '-sS', '-L', '--max-time', '12', '-D', str(headers), '-o', str(body),
        '-w', '%{http_code}\t%{content_type}\t%{size_download}\t%{url_effective}', url,
    ], capture_output=True, text=True)
    status, content_type, size, effective = result.stdout.split('\t')
    record = dict(url=url, effective_url=effective, status=int(status),
                  content_type=content_type, bytes=int(size), pdf=False,
                  saved_as=str(body), headers=str(headers))
    if result.returncode:
        record['error'] = result.stderr.strip()
    elif record['status'] == 200 and body.exists():
        with body.open('rb') as stream:
            record['pdf'] = stream.read(5) == b'%PDF-'
        if record['pdf']:
            subprocess.run(['pdftotext', '-f', '1', '-l', '1', '-layout', str(body),
                            str(body.with_suffix('.txt'))], check=False)
    return record


def measure_amounts():
    pattern = re.compile(r'^(?:en-)?(?:grant|funding)[-_]amounts[-_](parties|foundations).*\.pdf$', re.I)
    candidates = {}
    for label in ('party', 'foundation', 'legacy-prefix'):
        path = RAW / f'eu5-pdf-cdx-{label}.body'
        for row in sorted(json.loads(path.read_text(encoding='utf-8'))[1:], key=lambda row: row[1]):
            _, stamp, original, _, status, _, _ = row
            parsed = urlsplit(original)
            name = Path(parsed.path).name
            match = pattern.fullmatch(name)
            if status != '200' or parsed.query or not match or name.endswith('2026.pdf'):
                continue
            item = candidates.setdefault(name, dict(name=name, recipient_class=match[1].lower(),
                                                    original=original, capture_records=[], linked_from=[]))
            item['capture_records'].append(dict(timestamp=stamp, original=original,
                                                url=f'https://web.archive.org/web/{stamp}id_/{original}'))
    sources = (
        ('oldest', '20191114033217', 'european-political-parties'),
        ('oldest-foundation', '20191114041709', 'european-political-foundations'),
    )
    for label, stamp, page in sources:
        original = f'https://europarl.europa.eu{SECTION}/{page}'
        links = Links()
        links.feed((RAW / f'eu5-replay-{label}.body').read_text(encoding='utf-8', errors='replace'))
        for href in links.hrefs:
            url = urljoin(original, href)
            name = Path(urlsplit(url).path).name
            match = pattern.fullmatch(name)
            if match:
                item = candidates.setdefault(name, dict(name=name, recipient_class=match[1].lower(),
                                                        original=url, capture_records=[], linked_from=[]))
                item['linked_from'].append(f'https://web.archive.org/web/{stamp}id_/{original}')

    def check(item):
        name = item['name']
        item['origin'] = measure(item['original'], f'{name}-origin')
        item['archive_attempts'] = []
        for capture in item['capture_records'][:3]:
            result = measure(capture['url'], f"{name}-{capture['timestamp']}")
            item['archive_attempts'].append(result)
            if result['pdf']:
                break
        return item

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        return list(pool.map(check, candidates.values()))


def retry_amounts(previous, names):
    items = json.loads(Path(previous).read_text(encoding='utf-8'))
    for item in items:
        attempts = item['archive_attempts']
        name = item['name']
        if name not in names or any(attempt['pdf'] for attempt in attempts):
            continue
        if item['capture_records']:
            capture = item['capture_records'][0]
            result = measure(capture['url'], f"{name}-{capture['timestamp']}-retry")
            attempts.append(result)
    return items


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--replay', action='store_true', help='fetch missing representative replays with curl')
    parser.add_argument('--funded-pages', action='store_true', help='replay the two funded-recipient pages first')
    parser.add_argument('--one-per-year', action='store_true', help='replay one representative per page and year')
    parser.add_argument('--measure-amounts', action='store_true', help='measure discovered amount PDFs')
    parser.add_argument('--retry-amounts', metavar='JSON', help='reuse measured origins and retry selected archived PDFs')
    parser.add_argument('--name', action='append', default=[], help='PDF basename to retry')
    flags = parser.parse_args()
    if flags.measure_amounts:
        print(json.dumps(measure_amounts(), ensure_ascii=False, indent=2))
        return
    if flags.retry_amounts:
        print(json.dumps(retry_amounts(flags.retry_amounts, flags.name), ensure_ascii=False, indent=2))
        return
    rows = {tuple(row) for name in CDX_PAGE_LISTS
            for row in json.loads((RAW / f'eu5-wayback-{name}.body').read_text(encoding='utf-8'))[1:]}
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
            result = extract_links(json.loads(f.read_text(encoding='utf-8')), f.with_suffix('.body'))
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
