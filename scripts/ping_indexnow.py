#!/usr/bin/env python3
"""
Best-effort IndexNow notifier for Ashareeri canonical URLs.

Notifies Bing, ChatGPT Search, Yandex, Seznam, and Naver immediately after deploy
whenever PUBLIC_SITE_URL hosts the matching `<INDEXNOW_KEY>.txt` verification file.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

from generate_seo_pages import DEFAULT_SITE_URL, INDEXNOW_PUBLIC_ID, KERALA_DISTRICTS, TOPIC_GUIDES
from seo_extended_pages import FORM_GUIDES


def build_indexnow_payload(site_url: str) -> dict[str, object]:
    base = site_url.rstrip("/")
    parsed = urllib.parse.urlparse(base)
    host = parsed.netloc
    urls = [
        f"{base}/",
        f"{base}/ml/",
        *[f"{base}/forms/{f['slug']}/" for f in FORM_GUIDES],
        f"{base}/directory/kerala-district-collectors/",
        f"{base}/directory/kerala-government-orders/",
        f"{base}/directory/kerala-dams-list/",
        f"{base}/directory/kerala-public-holidays-2026-2027/",
        *[f"{base}/kerala/{d['slug']}/" for d in KERALA_DISTRICTS],
        *[f"{base}/guide/{g['slug']}/" for g in TOPIC_GUIDES],
        f"{base}/llms.txt",
    ]
    return {
        "host": host,
        "key": INDEXNOW_PUBLIC_ID,
        "keyLocation": f"{base}/{INDEXNOW_PUBLIC_ID}.txt",
        "urlList": urls,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Submit Ashareeri canonical URLs to IndexNow.")
    parser.add_argument("--site-url", default=os.environ.get("PUBLIC_SITE_URL") or DEFAULT_SITE_URL)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    payload = build_indexnow_payload(args.site_url)
    if args.dry_run:
        print(json.dumps(payload, indent=2))
        return 0

    req = urllib.request.Request(
        "https://api.indexnow.org/indexnow",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json; charset=utf-8",
            "User-Agent": "Ashareeri-IndexNow/1.0 (+https://ashareeri.tinkeringdao.dev)",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            print(f"IndexNow accepted ({resp.status}) for {len(payload['urlList'])} URLs on {payload['host']}")
            return 0
    except (urllib.error.URLError, TimeoutError) as exc:
        print(f"IndexNow notice (non-fatal): {exc}", file=sys.stderr)
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
