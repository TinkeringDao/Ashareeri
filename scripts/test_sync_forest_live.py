"""Unit tests for scripts/sync_forest_live.py (NASA FIRMS, TIMBER BRAP 2026 & fast bundle)."""

from __future__ import annotations

import json
import pathlib
import tempfile
import unittest

from sync_forest_live import parse_timber_analytics_html, sync_forest_fires, write_civic_fast_bundle


class _StubGeoIdx:
    def is_in_kerala(self, lon: float, lat: float) -> bool:
        # Thrissur (inside Kerala) -> True; Tiruppur/Mysuru (outside Kerala) -> False
        return 8.2 <= lat <= 12.8 and 74.85 <= lon <= 76.85

    def locate_lsgi_district(self, lon: float, lat: float) -> tuple[str | None, str | None]:
        # Border point closer to Ernakulam centroid but inside Alappuzha LSGI polygon
        if abs(lat - 9.847) < 0.01 and abs(lon - 76.2902) < 0.01:
            return ("Alappuzha", "Aroor")
        if abs(lat - 10.52) < 0.05 and abs(lon - 76.21) < 0.05:
            return ("Thrissur", "Thrissur")
        return (None, None)


class TestSyncForestLive(unittest.TestCase):
    def test_sync_forest_fires_uses_is_in_kerala_and_lsgi_district(self) -> None:
        csv_body = (
            "latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,confidence,version,bright_ti5,frp,daynight\n"
            "10.52,76.21,332.5,0.4,0.4,2026-12-05,0815,N20,nominal,2.0NRT,280.1,4.2,D\n"
            "9.847,76.2902,335.0,0.4,0.4,2026-12-05,0820,N20,nominal,2.0NRT,281.0,6.1,D\n"
            "11.113,77.004,340.0,0.4,0.4,2026-12-05,0815,N20,high,2.0NRT,285.0,9.5,D\n"
        ).encode("utf-8")
        districts = [
            {"name": "Thrissur", "lat": 10.5276, "lon": 76.2144},
            {"name": "Ernakulam", "lat": 9.9816, "lon": 76.2999},
            {"name": "Alappuzha", "lat": 9.4981, "lon": 76.3388},
            {"name": "Palakkad", "lat": 10.7867, "lon": 76.6548},
        ]
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = pathlib.Path(tmp)
            cnt = sync_forest_fires(
                out_dir=out_dir,
                districts=districts,
                http_get_fn=lambda _url, timeout=20: csv_body,
                geo_idx=_StubGeoIdx(),
            )
            self.assertEqual(cnt, 2)
            fc = json.loads((out_dir / "forest-fires.geojson").read_text(encoding="utf-8"))
            self.assertEqual(len(fc["features"]), 2)
            by_dist = {f["properties"]["district"] for f in fc["features"]}
            self.assertEqual(by_dist, {"Thrissur", "Alappuzha"})

    def test_parse_timber_analytics_html_and_fast_bundle(self) -> None:
        sample_html = """
        <div>Last updated: 05-12-2026 08:30:00
        Tree Felling Permit (Cutting Permit) 1850 Applications received 1240 Approved 340 Pending 270 Rej.
        Tree Transit Permission (Transit Pass) 750 Applications received 540 Approved 140 Pending 70 Rej.
        </div>
        """
        parsed = parse_timber_analytics_html(sample_html)
        self.assertIsNotNone(parsed)
        assert parsed is not None
        self.assertEqual(parsed["services"]["cuttingPermit"]["received"], 1850)
        self.assertEqual(parsed["services"]["transitPass"]["approved"], 540)

        with tempfile.TemporaryDirectory() as tmp:
            out_dir = pathlib.Path(tmp)
            (out_dir / "dams.geojson").write_text('{"type":"FeatureCollection","features":[]}', encoding="utf-8")
            packed = write_civic_fast_bundle(out_dir=out_dir)
            self.assertEqual(packed, 1)
            bundle = json.loads((out_dir / "civic-fast-bundle.json").read_text(encoding="utf-8"))
            self.assertIn("dams", bundle)


if __name__ == "__main__":
    unittest.main()
