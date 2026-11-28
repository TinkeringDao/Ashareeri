"""Public-seam tests for compact KIIFB corridor search index extraction."""

from __future__ import annotations

import pathlib
import sys
import unittest

REPO_SCRIPTS = pathlib.Path(__file__).resolve().parent
if str(REPO_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(REPO_SCRIPTS))

import sync_phase1_data  # noqa: E402


class TestKiifbCorridorsIndex(unittest.TestCase):
    def test_extracts_midpoint_scrubs_pii_and_strips_polyline_geometry(self) -> None:
        features = [
            {
                "type": "Feature",
                "properties": {
                    "id": "corr-1",
                    "name": "Coastal Highway Reach 1",
                    "district": "Thiruvananthapuram",
                    "contractor": "ULCCS Ltd (+91 9876543210)",
                    "as_cr": 124.5,
                    "paid_cr": 62.1,
                    "achieved_pct": 54.0,
                    "status_raw": "Work in Progress",
                    "source_url": "https://gis.kiifb.org/",
                },
                "geometry": {
                    "type": "LineString",
                    "coordinates": [[76.91, 8.48], [76.95, 8.54]],
                },
            },
            {
                "type": "Feature",
                "properties": {"id": "corr-2", "name": "Hill Highway Segment", "district": "Idukki"},
                "geometry": {
                    "type": "MultiLineString",
                    "coordinates": [[[77.01, 9.81], [77.05, 9.85]], [[77.06, 9.86], [77.1, 9.9]]],
                },
            },
        ]

        rows = sync_phase1_data.build_kiifb_corridors_index(features)
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0]["id"], "corr-1")
        # True geometric midpoint of 2-point segment ((76.91+76.95)/2, (8.48+8.54)/2)
        self.assertEqual((rows[0]["lon"], rows[0]["lat"]), (76.93, 8.51))
        # DPDP Act 2023 phone scrubbing enforced inside build_kiifb_corridors_index
        self.assertNotIn("9876543210", rows[0]["contractor"])
        self.assertNotIn("coordinates", rows[0])
        self.assertNotIn("geometry", rows[0])
        self.assertEqual(rows[1]["id"], "corr-2")
        self.assertEqual((rows[1]["lon"], rows[1]["lat"]), (77.08, 9.88))


if __name__ == "__main__":
    unittest.main()
