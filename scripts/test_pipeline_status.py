"""Public-seam tests for autonomous pipeline freshness telemetry in sync_phase1_data."""

from __future__ import annotations

import datetime as dt
import pathlib
import sys
import unittest

REPO_SCRIPTS = pathlib.Path(__file__).resolve().parent
if str(REPO_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(REPO_SCRIPTS))

import sync_phase1_data  # noqa: E402


class TestPipelineFreshnessStatus(unittest.TestCase):
    def test_builds_pipeline_status_with_dynamic_utc_date_and_connector_modes(self) -> None:
        now = dt.datetime(2026, 11, 29, 6, 15, 0, tzinfo=dt.timezone.utc)
        feeds = [
            {
                "id": "kiifb",
                "label": "KIIFB GIS Projects & Corridors",
                "mode": "live",
                "records": 3966,
                "duration_ms": 620,
                "source_url": "https://gis.kiifb.org/",
            },
            {
                "id": "gsi-landslides",
                "label": "GSI Bhusanket Landslides",
                "mode": "snapshot_fallback",
                "records": 213,
                "duration_ms": 1205,
                "source_url": "https://bhusanket.gsi.gov.in/",
            },
        ]
        status = sync_phase1_data.build_pipeline_status(
            feeds=feeds,
            now_utc=now,
            total_duration_ms=2150,
            upstream_requests=14,
            upstream_failures=1,
            trigger="schedule",
        )
        self.assertEqual(status["as_of_date"], "2026-11-29")
        self.assertEqual(status["schedule_cron"], "15 */6 * * *")
        self.assertEqual(status["cadence_hours"], 6)
        self.assertEqual(status["max_healthy_age_hours"], 9)
        self.assertEqual(status["trigger"], "schedule")
        self.assertEqual(status["live_count"], 1)
        self.assertEqual(status["seed_count"], 0)
        self.assertEqual(status["fallback_count"], 1)
        self.assertEqual(status["upstream_requests"], 14)
        self.assertEqual(status["upstream_failures"], 1)
        self.assertEqual(len(status["feeds"]), 2)
        self.assertEqual(status["feeds"][0]["synced_at"], "2026-11-29T06:15:00+00:00")


if __name__ == "__main__":
    unittest.main()
