"""Public-seam tests for zero-PII data-fetching sync pipeline observability."""

from __future__ import annotations

import json
import pathlib
import tempfile
import unittest

from scripts import sync_phase1_data


class TestSyncPipelineTelemetry(unittest.TestCase):
    def test_records_stage_timings_and_upstream_host_health_without_pii_or_query_leaks(self) -> None:
        rec = sync_phase1_data.SyncPipelineRecorder()

        def stage_ok() -> int:
            rec.record_http_fetch("https://gis.kiifb.org/api/projects?token=secret123", ok=True, duration_ms=142.4, nbytes=8192)
            return 1250

        def stage_fallback() -> tuple[int, int]:
            rec.record_http_fetch("https://sdma.kerala.gov.in/dam-water-level/?session=abc", ok=False, duration_ms=4010.2, nbytes=0)
            return (22, 5)

        c1 = rec.run_stage("kiifb", stage_ok)
        c2 = rec.run_stage("dams_and_rivers", stage_fallback)
        self.assertEqual(c1, 1250)
        self.assertEqual(c2, (22, 5))

        with tempfile.TemporaryDirectory() as tmp:
            out_path = pathlib.Path(tmp) / "sync-telemetry.json"
            payload = rec.write_manifest(out_path)
            raw = out_path.read_text(encoding="utf-8")
            self.assertNotIn("secret123", raw)
            self.assertNotIn("session=abc", raw)
            parsed = json.loads(raw)
            self.assertEqual(parsed["upstream_requests"], 2)
            self.assertEqual(parsed["upstream_failures"], 1)
            self.assertEqual(parsed["degraded_feeds"], ["dams_and_rivers"])
            self.assertIn("gis.kiifb.org", parsed["upstream_hosts"])
            self.assertEqual(parsed["upstream_hosts"]["sdma.kerala.gov.in"]["failures"], 1)
            stages = {s["stage"]: s for s in payload["stages"]}
            self.assertEqual(stages["kiifb"]["records"], 1250)
            self.assertEqual(stages["dams_and_rivers"]["records"], 27)
            self.assertEqual(stages["dams_and_rivers"]["status"], "degraded")


if __name__ == "__main__":
    unittest.main()
