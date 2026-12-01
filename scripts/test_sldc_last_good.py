"""Tests for keeping the last published SLDC Kerala snapshot when a sync gets nothing."""

from __future__ import annotations

import pathlib
import sys
import unittest

REPO_SCRIPTS = pathlib.Path(__file__).resolve().parent
if str(REPO_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(REPO_SCRIPTS))

import sync_phase1_data  # noqa: E402

merge = sync_phase1_data.merge_last_good_power_grid

EMPTY = {"available": False, "as_of_date": "2026-12-01", "checked_at_utc": "now", "hydro_storage_pct": None, "reservoirs": [], "peak_demand": None}
PEAK = {"as_of_date": "2026-11-29", "evening_md_mw": 5008.0}
GOOD = {"available": True, "as_of_date": "2026-11-30", "checked_at_utc": "then", "hydro_storage_pct": 65.0, "reservoirs": [{"name": "IDUKKI"}], "peak_demand": PEAK}


class TestMergeLastGoodPowerGrid(unittest.TestCase):
    def test_empty_fetch_keeps_previous_figures_and_date(self):
        out = merge(EMPTY, GOOD)
        self.assertTrue(out["available"])
        self.assertTrue(out["stale"])
        self.assertEqual(out["as_of_date"], "2026-11-30")
        self.assertEqual(out["hydro_storage_pct"], 65.0)
        self.assertEqual(out["checked_at_utc"], "now")
        self.assertEqual(out["peak_demand"], PEAK)

    def test_fresh_fetch_is_not_overwritten(self):
        fresh = {**GOOD, "as_of_date": "2026-12-01", "hydro_storage_pct": 64.0, "peak_demand": {"evening_md_mw": 4900.0}}
        out = merge(fresh, GOOD)
        self.assertEqual(out, fresh)

    def test_only_missing_peak_demand_is_filled(self):
        fresh = {**GOOD, "as_of_date": "2026-12-01", "peak_demand": None}
        out = merge(fresh, GOOD)
        self.assertEqual(out["as_of_date"], "2026-12-01")
        self.assertNotIn("stale", out)
        self.assertEqual(out["peak_demand"], PEAK)

    def test_no_previous_snapshot_returns_current(self):
        self.assertEqual(merge(EMPTY, None), EMPTY)
        self.assertEqual(merge(EMPTY, {"available": False}), EMPTY)


if __name__ == "__main__":
    unittest.main()
