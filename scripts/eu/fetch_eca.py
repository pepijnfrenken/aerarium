"""Fetch the ECA's 2024 annual report PDF and report its response shape."""

import json
from datetime import datetime, timezone
from pathlib import Path
from shutil import copyfileobj
from urllib.error import HTTPError
from urllib.request import urlopen

URL = "https://www.eca.europa.eu/ECAPublications/AR-2024/AR-2024_EN.pdf"
RAW = Path(__file__).resolve().parents[2] / ".eu-probe" / "eu3-eca-fetch.pdf"


def main():
    try:
        response = urlopen(URL, timeout=60)
    except HTTPError as error:
        response = error

    RAW.parent.mkdir(exist_ok=True)
    with response, RAW.open("wb") as output:
        signature = response.read(8)
        output.write(signature)
        copyfileobj(response, output)
        result = {
            "url": response.geturl(),
            "status": response.status,
            "content_type": response.headers.get("Content-Type"),
            "retrieved_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        }

    result["bytes"] = RAW.stat().st_size
    if signature.startswith(b"%PDF-"):
        result["pdf_signature"] = signature.decode("ascii", errors="replace")
    print(json.dumps(result, indent=2))
    return 0 if result["status"] == 200 and "pdf_signature" in result else 1


if __name__ == "__main__":
    raise SystemExit(main())
