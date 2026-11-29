#!/usr/bin/env python3
"""Unit tests for Ashareeri static SEO/GEO generator, forms, directories, LSGI/ward pages, and IndexNow."""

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

            # 6 root files (robots, sitemap, sitemap-core, llms, llms-full, indexnow) + ml + 14 districts + 10 guides + 4 forms + 3 directories = 38
            self.assertEqual(result["files_written"], 38)
            self.assertTrue((out_dir / "robots.txt").exists())
            self.assertTrue((out_dir / "sitemap.xml").exists())
            self.assertTrue((out_dir / "sitemap-core.xml").exists())
            self.assertTrue((out_dir / "llms.txt").exists())
            self.assertTrue((out_dir / "llms-full.txt").exists())
            self.assertTrue((out_dir / f"{seo.INDEXNOW_PUBLIC_ID}.txt").exists())
            self.assertTrue((out_dir / "ml/index.html").exists())
            self.assertTrue((out_dir / "forms/kerala-rti-application-form/index.html").exists())
            self.assertTrue((out_dir / "directory/kerala-district-collectors/index.html").exists())

            # Validate sitemap index & core sitemap URL count (35 core URLs)
            ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
            idx_root = ET.fromstring((out_dir / "sitemap.xml").read_text(encoding="utf-8"))
            idx_locs = [el.text for el in idx_root.findall("sm:sitemap/sm:loc", ns)]
            self.assertEqual(idx_locs, ["https://ashareeri.tinkeringdao.dev/sitemap-core.xml"])

            core_root = ET.fromstring((out_dir / "sitemap-core.xml").read_text(encoding="utf-8"))
            locs = [el.text for el in core_root.findall("sm:url/sm:loc", ns)]
            self.assertEqual(len(locs), 35)
            self.assertIn("https://ashareeri.tinkeringdao.dev/forms/kerala-rti-application-form/", locs)
            self.assertIn("https://ashareeri.tinkeringdao.dev/directory/kerala-district-collectors/", locs)

            # Validate every generated HTML file: valid JSON-LD, zero personal mobile PII, zero ZWJ chillus
            html_files = list(out_dir.rglob("*.html"))
            self.assertEqual(len(html_files), 32)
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

    def test_live_data_enrichment_builds_lsgi_ward_pages_collector_names_and_scrubs_pii(self) -> None:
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
                        "civic_indicators": {
                            "public_servants": {
                                "district_collectors": [
                                    {"district": "Idukki", "collector": "Sample Collector, IAS", "portal": "https://idukki.nic.in/"}
                                ]
                            }
                        },
                    }
                ),
                encoding="utf-8",
            )
            (data_dir / "lsgi-index.json").write_text(
                json.dumps(
                    [
                        {
                            "id": "G060101",
                            "district": "Idukki",
                            "name": "Devikulam",
                            "name_ml": "ദേവികുളം",
                            "lsg_type": "gram_panchayat",
                            "wikidata": "Q16134001",
                            "lat": 10.06,
                            "lon": 77.1,
                        }
                    ]
                ),
                encoding="utf-8",
            )
            (data_dir / "wards-index.json").write_text(
                json.dumps(
                    [
                        {
                            "id": "G060101-W1",
                            "w": "1",
                            "n": "Devikulam Town",
                            "ml": "ദേവികുളം ടൗൺ",
                            "l": "Devikulam",
                            "t": "Grama Panchayat",
                            "d": "Idukki",
                            "c": "G060101",
                        }
                    ]
                ),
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

            res = seo.generate_all(data_dir, out_dir, "https://ashareeri.tinkeringdao.dev")
            self.assertEqual(res["lsgi_pages"], 1)
            self.assertTrue((out_dir / "sitemap-lsgi.xml").exists())

            idukki_html = (out_dir / "kerala/idukki/index.html").read_text(encoding="utf-8")
            self.assertIn("Devikulam Grama Panchayat", idukki_html)
            self.assertIn("Sample Collector, IAS", idukki_html)
            self.assertIn("88.5%", idukki_html)
            self.assertNotIn("9876543210", idukki_html)

            lsgi_html = (out_dir / "lsgi/idukki/devikulam-grama-panchayat/index.html").read_text(encoding="utf-8")
            self.assertIn("Devikulam Town", lsgi_html)
            self.assertIn("ദേവികുളം ടൗൺ", lsgi_html)
            self.assertIn("https://www.wikidata.org/wiki/Q16134001", lsgi_html)
            self.assertIn("Sample Collector, IAS", lsgi_html)

            collectors_html = (out_dir / "directory/kerala-district-collectors/index.html").read_text(encoding="utf-8")
            self.assertIn("Sample Collector, IAS", collectors_html)

            ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
            idx_root = ET.fromstring((out_dir / "sitemap.xml").read_text(encoding="utf-8"))
            idx_locs = [el.text for el in idx_root.findall("sm:sitemap/sm:loc", ns)]
            self.assertIn("https://ashareeri.tinkeringdao.dev/sitemap-lsgi.xml", idx_locs)

    def test_indexnow_payload_lists_all_canonical_urls(self) -> None:
        payload = ping_indexnow.build_indexnow_payload("https://ashareeri.tinkeringdao.dev")
        self.assertEqual(payload["host"], "ashareeri.tinkeringdao.dev")
        self.assertEqual(payload["key"], seo.INDEXNOW_PUBLIC_ID)
        urls = payload["urlList"]
        self.assertEqual(len(urls), 34)
        self.assertIn("https://ashareeri.tinkeringdao.dev/forms/kerala-rti-application-form/", urls)
        self.assertIn("https://ashareeri.tinkeringdao.dev/directory/kerala-district-collectors/", urls)


if __name__ == "__main__":
    unittest.main()
