#!/usr/bin/env python3
"""Unit tests for Ashareeri static SEO/GEO generator and IndexNow payload."""

from __future__ import annotations

import json
import pathlib
import re
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET

SCRIPTS_DIR = pathlib.Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

import generate_seo_pages as seo  # noqa: E402
import ping_indexnow  # noqa: E402


JSON_LD_RE = re.compile(r'<script type="application/ld\+json">(.*?)</script>', re.DOTALL)
ZWJ_CHILLU_RE = re.compile(r"[\u0D15-\u0D39]\u0D4D\u200D")


class SeoGeneratorTest(unittest.TestCase):
    def test_offline_generation_produces_all_canonical_assets_with_valid_xml_and_jsonld(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = pathlib.Path(tmp)
            data_dir = tmp_path / "empty-data"
            out_dir = tmp_path / "dist"
            result = seo.generate_all(data_dir, out_dir, "https://ashareeri.tinkeringdao.dev")

            # 5 root files (robots, sitemap, llms, llms-full, indexnow key) + ml + 14 districts + 10 guides = 30
            self.assertEqual(result["files_written"], 30)
            self.assertTrue((out_dir / "robots.txt").exists())
            self.assertTrue((out_dir / "sitemap.xml").exists())
            self.assertTrue((out_dir / "llms.txt").exists())
            self.assertTrue((out_dir / "llms-full.txt").exists())
            self.assertTrue((out_dir / f"{seo.INDEXNOW_PUBLIC_ID}.txt").exists())
            self.assertTrue((out_dir / "ml/index.html").exists())

            robots = (out_dir / "robots.txt").read_text(encoding="utf-8")
            self.assertIn("Sitemap: https://ashareeri.tinkeringdao.dev/sitemap.xml", robots)
            self.assertIn("User-agent: OAI-SearchBot", robots)
            self.assertIn("User-agent: PerplexityBot", robots)
            self.assertIn("User-agent: ClaudeBot", robots)
            self.assertIn("Disallow: /api/", robots)

            # Validate sitemap XML & URL count (/, /ml/, 14 districts, 10 guides, llms.txt, llms-full.txt = 28)
            root = ET.fromstring((out_dir / "sitemap.xml").read_text(encoding="utf-8"))
            ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
            locs = [el.text for el in root.findall("sm:url/sm:loc", ns)]
            self.assertEqual(len(locs), 28)
            self.assertIn("https://ashareeri.tinkeringdao.dev/", locs)
            self.assertIn("https://ashareeri.tinkeringdao.dev/ml/", locs)
            self.assertIn("https://ashareeri.tinkeringdao.dev/kerala/ernakulam/", locs)
            self.assertIn("https://ashareeri.tinkeringdao.dev/guide/pwd-roads-pothole-warranty-dlp/", locs)

            # Validate every generated HTML file: valid JSON-LD, zero personal mobile PII, zero ZWJ chillus
            html_files = list(out_dir.rglob("*.html"))
            self.assertEqual(len(html_files), 25)
            for hf in html_files:
                content = hf.read_text(encoding="utf-8")
                self.assertNotRegex(content, seo.MOBILE_PHONE_RE, f"PII mobile leak in {hf}")
                self.assertNotRegex(content, ZWJ_CHILLU_RE, f"Legacy ZWJ chillu in {hf}")
                self.assertIn('rel="canonical"', content)
                self.assertIn('property="og:image"', content)
                m = JSON_LD_RE.search(content)
                self.assertIsNotNone(m, f"Missing JSON-LD in {hf}")
                parsed = json.loads(m.group(1))
                self.assertEqual(parsed.get("@context"), "https://schema.org")

    def test_live_data_enrichment_injects_district_lsgis_dams_and_scrubs_pii(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = pathlib.Path(tmp)
            data_dir = tmp_path / "data"
            out_dir = tmp_path / "dist"
            data_dir.mkdir(parents=True)

            (data_dir / "state-summary.json").write_text(
                json.dumps(
                    {
                        "as_of_date": "2026-11-29",
                        "counts": {"wards_indexed": 21050, "dams": 38},
                        "districts": [{"name": "Idukki", "nilaavu_pct": 88.5, "nilaavu_done": 1200, "nilaavu_demand": 1356}],
                    }
                ),
                encoding="utf-8",
            )
            (data_dir / "lsgi-index.json").write_text(
                json.dumps([{"district": "Idukki", "name": "Devikulam Grama Panchayat"}]),
                encoding="utf-8",
            )
            (data_dir / "dams.geojson").write_text(
                json.dumps(
                    {
                        "type": "FeatureCollection",
                        "features": [
                            {"type": "Feature", "properties": {"district": "Idukki", "name": "Mullaperiyar Dam 9876543210"}}
                        ],
                    }
                ),
                encoding="utf-8",
            )

            seo.generate_all(data_dir, out_dir, "https://ashareeri.tinkeringdao.dev")
            idukki_html = (out_dir / "kerala/idukki/index.html").read_text(encoding="utf-8")
            self.assertIn("Devikulam Grama Panchayat", idukki_html)
            self.assertIn("88.5%", idukki_html)
            self.assertIn("Mullaperiyar Dam", idukki_html)
            self.assertNotIn("9876543210", idukki_html)

            llms_txt = (out_dir / "llms.txt").read_text(encoding="utf-8")
            self.assertIn("21,050 delimited wards", llms_txt)

    def test_indexnow_payload_lists_all_canonical_urls(self) -> None:
        payload = ping_indexnow.build_indexnow_payload("https://ashareeri.tinkeringdao.dev")
        self.assertEqual(payload["host"], "ashareeri.tinkeringdao.dev")
        self.assertEqual(payload["key"], seo.INDEXNOW_PUBLIC_ID)
        urls = payload["urlList"]
        self.assertEqual(len(urls), 27)
        self.assertIn("https://ashareeri.tinkeringdao.dev/ml/", urls)
        self.assertIn("https://ashareeri.tinkeringdao.dev/kerala/wayanad/", urls)


if __name__ == "__main__":
    unittest.main()
