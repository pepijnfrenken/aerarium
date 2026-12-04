"""Fetch the Commission's 2024 FTS CSV and report its shape."""

import csv
import json
from datetime import datetime, timezone
from pathlib import Path
from shutil import copyfileobj
from urllib.error import HTTPError
from urllib.request import urlopen

URL = "https://ec.europa.eu/budget/financial-transparency-system/download/2024_FTS_dataset_en.csv"
RAW = Path(__file__).resolve().parents[2] / ".eu-probe" / "eu3-fts-fetch.csv"


def main():
    try:
        response = urlopen(URL, timeout=60)
    except HTTPError as error:
        response = error

    RAW.parent.mkdir(exist_ok=True)
    with response, RAW.open("wb") as output:
        copyfileobj(response, output)
        result = {
            "url": response.geturl(),
            "status": response.status,
            "content_type": response.headers.get("Content-Type"),
            "retrieved_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        }

    result["bytes"] = RAW.stat().st_size
    if result["status"] != 200 or response.headers.get_content_type() != "text/csv":
        print(json.dumps(result, indent=2))
        return 1

    with RAW.open(encoding="utf-8-sig", newline="") as source:
        rows = csv.DictReader(source)
        result["columns"] = rows.fieldnames
        result["rows"] = sum(1 for _ in rows)
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
