"""Public-seam tests for the SLDC Kerala maximum-demand parser in sync_phase1_data."""

from __future__ import annotations

import pathlib
import sys
import unittest

REPO_SCRIPTS = pathlib.Path(__file__).resolve().parent
if str(REPO_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(REPO_SCRIPTS))

import sync_phase1_data  # noqa: E402


def _row(*cells: str) -> str:
    return "<tr>" + "".join(f"<td>{c}</td>" for c in cells) + "</tr>"


# Trimmed copy of the public https://sldckerala.com/index.php?id=9 layout (29.11.2026).
SLDC_OTHERS_FIXTURE = (
    "<table>"
    + _row("Maximum Demand - 29.11.2026")
    + _row("", "", "MW", "Time", "", "", "", "Freq")
    + _row("Day", "Generation", "535", "17:30", "to", "18:00", "", "50.12")
    + _row("", "Consumption", "3999", "17:30", "to", "18:00", "", "50.12")
    + _row("Evening", "Generation", "637", "18:00", "to", "18:30", "", "50.04")
    + _row("", "Consumption", "4593", "22:00", "to", "22:30", "", "50.07")
    + _row("Morning", "Generation", "190", "08:00", "to", "08:30", "", "49.9")
    + _row("", "Consumption", "3712", "06:00", "to", "06:30", "", "50.04")
    + _row("Minimum Demand")
    + _row("Night", "Generation", "48", "04:30", "to", "05:00", "", "50.10")
    + _row("", "Consumption", "3556", "04:30", "to", "05:00", "", "50.10")
    + _row("R E C O R D S", "Consumption (mu)", "Morning MD (MW)", "Evening MD (MW)")
    + _row("For the month", "97.28732757", "25/11/2026", "4141", "25/11/2026", "5134", "24/11/2026")
    + _row("All time", "118.26191911", "27/04/2026", "4624", "24/04/2026", "6033", "18/04/2026")
    + "</table>"
)


class TestSldcPeakDemandParser(unittest.TestCase):
    def test_reads_previous_day_maximum_demand_blocks(self) -> None:
        parsed = sync_phase1_data.parse_sldc_peak_demand_html(SLDC_OTHERS_FIXTURE)
        self.assertEqual(parsed["as_of_date"], "2026-11-29")
        self.assertEqual(parsed["evening_md_mw"], 4593.0)
        self.assertEqual(parsed["evening_md_block"], "22:00–22:30")
        self.assertEqual(parsed["morning_md_mw"], 3712.0)

    def test_reads_month_and_all_time_evening_records(self) -> None:
        parsed = sync_phase1_data.parse_sldc_peak_demand_html(SLDC_OTHERS_FIXTURE)
        self.assertEqual(parsed["month_record_mw"], 5134.0)
        self.assertEqual(parsed["month_record_date"], "2026-11-24")
        self.assertEqual(parsed["all_time_record_mw"], 6033.0)
        self.assertEqual(parsed["all_time_record_date"], "2026-04-18")

    def test_minimum_demand_rows_do_not_overwrite_maximums(self) -> None:
        parsed = sync_phase1_data.parse_sldc_peak_demand_html(SLDC_OTHERS_FIXTURE)
        self.assertNotEqual(parsed["evening_md_mw"], 3556.0)

    def test_unrecognised_page_returns_nulls(self) -> None:
        parsed = sync_phase1_data.parse_sldc_peak_demand_html("<html></html>")
        self.assertIsNone(parsed["evening_md_mw"])
        self.assertIsNone(parsed["all_time_record_mw"])


if __name__ == "__main__":
    unittest.main()
