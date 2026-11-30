"""Public-seam tests for the SLDC Kerala reservoir storage parser in sync_phase1_data."""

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


# Trimmed copy of the public https://sldckerala.com/index.php?id=7 table layout (29.11.2026).
SLDC_STORAGE_FIXTURE = (
    "<p>RESERVOIR STORAGE AS ON  29.11.2026</p><table>"
    + _row("Min.Draw Down Level(m)", "Level(m)", "Stg.(mcm)", "Stg.(mu)", "", "", "", "", "Gross", "Station")
    + _row("694.944", "732.43", "1460", "2190", "IDUKKI", "721.797", "907.992", "62", "1361.988", "1334.748", "", "", "0.19", "55.701", "62", "2368.1")
    + _row("963.168", "986.332", "31.001", "59.46", "PAMBA", "972.75", "9.17", "67", "611.905", "515.398", "", "", "1.902", "61.335", "67", "")
    + _row("908.304", "981.456", "446.542", "856.467", "KAKKI", "972.416", "309.863", "0", "0", "", "", "", "", "", "", "")
    + _row("844.86", "847.6", "1.614", "0.71", "SENGULAM (SBR)", "846.8", "", "", "", "", "", "", "", "", "", "")
    + _row("", "4140.252", "TOTAL", "", "65", "2684.94", "", "189.048", "268334", "")
    + "</table>"
)


class TestSldcStorageParser(unittest.TestCase):
    def setUp(self) -> None:
        self.parsed = sync_phase1_data.parse_sldc_storage_html(SLDC_STORAGE_FIXTURE)

    def test_reads_statewide_totals_and_bulletin_date(self) -> None:
        self.assertEqual(self.parsed["as_of_date"], "2026-11-29")
        self.assertEqual(self.parsed["hydro_storage_pct"], 65.0)
        self.assertEqual(self.parsed["hydro_storage_mu"], 2684.94)
        self.assertEqual(self.parsed["hydro_capacity_mu"], 4140.252)

    def test_lists_each_reservoir_with_level_and_storage(self) -> None:
        by_name = {r["name"]: r for r in self.parsed["reservoirs"]}
        self.assertEqual(list(by_name), ["Idukki", "Pamba", "Kakki", "Sengulam"])
        self.assertEqual(by_name["Idukki"]["storage_pct"], 62.0)
        self.assertEqual(by_name["Idukki"]["level_m"], 721.797)
        self.assertEqual(by_name["Idukki"]["frl_m"], 732.43)
        self.assertEqual(self.parsed["idukki_storage_pct"], 62.0)

    def test_jointly_reported_or_blank_reservoirs_stay_null_not_zero(self) -> None:
        by_name = {r["name"]: r for r in self.parsed["reservoirs"]}
        self.assertIsNone(by_name["Kakki"]["storage_pct"])
        self.assertIsNone(by_name["Sengulam"]["storage_pct"])

    def test_empty_page_returns_nulls(self) -> None:
        parsed = sync_phase1_data.parse_sldc_storage_html("<html></html>")
        self.assertIsNone(parsed["hydro_storage_pct"])
        self.assertEqual(parsed["reservoirs"], [])


if __name__ == "__main__":
    unittest.main()
