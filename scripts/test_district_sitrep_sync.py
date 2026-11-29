"""Public-seam tests for KIIFB corridor bottleneck classification and district normalization (#44)."""

from __future__ import annotations

import datetime as dt
import pathlib
import sys
import unittest

REPO_SCRIPTS = pathlib.Path(__file__).resolve().parent
if str(REPO_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(REPO_SCRIPTS))

import sync_phase1_data  # noqa: E402


class TestDistrictSitRepSync(unittest.TestCase):
    def test_normalizes_thiruvananthapuram_taluk_typo(self) -> None:
        self.assertEqual(
            sync_phase1_data.canonical_district_name("Thiruvanthapuram"),
            "Thiruvananthapuram",
        )
        self.assertEqual(
            sync_phase1_data.canonical_district_name("Trivandrum"),
            "Thiruvananthapuram",
        )

    def test_formats_kiifb_corridor_title_preserving_road_and_scheme(self) -> None:
        self.assertEqual(
            sync_phase1_data.format_kiifb_corridor_title("Akkarapadam bridge", "17 Bypasses", "Fallback"),
            "Akkarapadam bridge (17 Bypasses)",
        )
        self.assertEqual(
            sync_phase1_data.format_kiifb_corridor_title("Coastal Highway", "Coastal Highway", "Fallback"),
            "Coastal Highway",
        )
        self.assertEqual(
            sync_phase1_data.format_kiifb_corridor_title("", "Hill Highway", "Fallback"),
            "Hill Highway",
        )

    def test_classifies_kiifb_blockers_and_overdue_schedule(self) -> None:
        today = dt.date(2026, 11, 29)
        b_la, overdue_la = sync_phase1_data.classify_kiifb_blocker(
            "LARR 11 (1) notification published; SIA completed.",
            "Work in Progress",
            "15-03-2025",
            today=today,
        )
        self.assertEqual(b_la, "la")
        self.assertTrue(overdue_la)

        b_util, _ = sync_phase1_data.classify_kiifb_blocker(
            "KWA pipeline shifting and KSEB pole relocation awaited.",
            "Work in Progress",
            "30-12-2027",
            today=today,
        )
        self.assertEqual(b_util, "utility_shift")

        b_clr, _ = sync_phase1_data.classify_kiifb_blocker(
            "Southern Railway GAD and forest clearance pending.",
            "Work in Progress",
            "",
            today=today,
        )
        self.assertEqual(b_clr, "clearance")

        b_ret, _ = sync_phase1_data.classify_kiifb_blocker(
            "Package terminated; retender initiated.",
            "Terminated",
            "01-01-2024",
            today=today,
        )
        self.assertEqual(b_ret, "retender")

        b_crt, _ = sync_phase1_data.classify_kiifb_blocker(
            "Work stayed by High Court WP(C) 1234/2025.",
            "Work in Progress",
            "",
            today=today,
        )
        self.assertEqual(b_crt, "court_stay")

        b_done, overdue_done = sync_phase1_data.classify_kiifb_blocker(
            "Work completed and handed over.",
            "Completed",
            "10-01-2024",
            today=today,
        )
        self.assertEqual(b_done, "none")
        self.assertFalse(overdue_done)

        # Ensure "Kerala" ("la ") and "Work awarded" ("award") do not false-positive as LA blockers
        b_false, _ = sync_phase1_data.classify_kiifb_blocker(
            "Work awarded in Kerala under standard contract.",
            "Work in Progress",
            "30-12-2027",
            today=today,
        )
        self.assertEqual(b_false, "none")

    def test_corridors_index_retains_reach_budget_and_blocker_fields_without_pii(self) -> None:
        rows = sync_phase1_data.build_kiifb_corridors_index([
            {
                "type": "Feature",
                "properties": {
                    "id": "PWD003-18",
                    "name": "Akkarapadam bridge (17 Bypasses)",
                    "district": "Kottayam",
                    "lac": "Vaikom",
                    "spv": "KRFB",
                    "contractor": "ABC Infra (+91 9876543210)",
                    "as_cr": 6500.0,
                    "pkg_cr": 42.5,
                    "contr_cr": 39.2,
                    "paid_cr": 18.4,
                    "achieved_pct": 45.0,
                    "finish_dt": "30-06-2025",
                    "is_overdue": True,
                    "blocker": "la",
                    "progress_note": "11(1) published; contact staff@gmail.com",
                    "status_raw": "Work in Progress",
                    "source_url": "https://gis.kiifb.org/",
                },
                "geometry": {"type": "LineString", "coordinates": [[76.38, 9.75], [76.40, 9.76]]},
            }
        ])
        self.assertEqual(len(rows), 1)
        row = rows[0]
        self.assertEqual(row["lac"], "Vaikom")
        self.assertEqual(row["spv"], "KRFB")
        self.assertEqual(row["pkg_cr"], 42.5)
        self.assertEqual(row["contr_cr"], 39.2)
        self.assertEqual(row["blocker"], "la")
        self.assertTrue(row["is_overdue"])
        self.assertNotIn("9876543210", row["contractor"])
        self.assertNotIn("staff@gmail.com", row["progress_note"])


if __name__ == "__main__":
    unittest.main()
