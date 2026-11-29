"""Public-seam tests for Statutory G.O./Bill ticker & Civic Bar Slabs (#45)."""

from __future__ import annotations

import json
import pathlib
import re
import sys
import tempfile
import unittest

REPO_SCRIPTS = pathlib.Path(__file__).resolve().parent
if str(REPO_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(REPO_SCRIPTS))

import sync_phase1_data  # noqa: E402

DISALLOWED_ACCUSATORY_EN_RE = re.compile(
    r"\b(?:scam|scams|corrupt|corruption|fraudulent|loot|looting|bribe|bribery|kickback|kickbacks|mafia|thief|thieves|cartel|dubious|shady|crook)\b|(?<!cyber\s)\bfraud\b",
    re.I,
)
DISALLOWED_ACCUSATORY_ML_RE = re.compile(r"അഴിമതി|(?<!സൈബർ\s)തട്ടിപ്പ്|കൈക്കൂലി|മാഫിയ")
DENYLISTED_HOSTS = (
    "go.kerala.gov.in",
    "egazette.kerala.gov.in",
    "audit.kerala.gov.in",
    "localfund.kerala.gov.in",
    "ombudsmanlsgd.kerala.gov.in",
    "eoffice.kerala.gov.in",
)


def _walk_strings(obj: object) -> list[str]:
    out: list[str] = []
    if isinstance(obj, str):
        out.append(obj)
    elif isinstance(obj, list):
        for item in obj:
            out.extend(_walk_strings(item))
    elif isinstance(obj, dict):
        for v in obj.values():
            out.extend(_walk_strings(v))
    return out


class TestStatutoryCivicSlabs(unittest.TestCase):
    def test_filters_staff_pen_and_kat_oa_rows_from_lsgd_go_feed(self) -> None:
        self.assertTrue(
            sync_phase1_data.is_public_policy_go_entry(
                "G.O.(P) No. 15/2025/LSGD — Instant self-certified building permits up to 150 sq.m on K-SMART"
            )
        )
        self.assertFalse(
            sync_phase1_data.is_public_policy_go_entry(
                "G.O.(Rt) No. 2283/2026/LSGD — OA No. 1422/2025 PEN: 833861 employee transfer order"
            )
        )

    def test_sync_statutory_civic_slabs_is_neutral_denylist_clean_and_complete(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = pathlib.Path(tmp)
            # Offline stub so unit test never touches network
            def fake_get(_url: str, *args: object, **kwargs: object) -> bytes:
                raise OSError("offline test")

            count = sync_phase1_data.sync_statutory_civic_slabs(out_dir=out_dir, http_get_fn=fake_get)
            self.assertGreaterEqual(count, 10)
            payload = json.loads((out_dir / "civic-slabs.json").read_text(encoding="utf-8"))

            self.assertGreaterEqual(len(payload["statutory_orders"]), 10)
            self.assertIn("migration_kms", payload)
            self.assertIn("police_safety_scrb", payload)
            self.assertIn("vigilance_audit_cag", payload)
            self.assertGreaterEqual(len(payload["migration_kms"]["bars"]), 3)
            self.assertGreaterEqual(len(payload["police_safety_scrb"]["bars"]), 4)
            self.assertGreaterEqual(len(payload["vigilance_audit_cag"]["vacb_bars"]), 3)
            self.assertGreaterEqual(len(payload["vigilance_audit_cag"]["cag_bars"]), 5)

            for s in _walk_strings(payload):
                self.assertIsNone(
                    DISALLOWED_ACCUSATORY_EN_RE.search(s),
                    f"BNS Sec. 356 English guard failed on: {s!r}",
                )
                self.assertIsNone(
                    DISALLOWED_ACCUSATORY_ML_RE.search(s),
                    f"BNS Sec. 356 Malayalam guard failed on: {s!r}",
                )
                for bad_host in DENYLISTED_HOSTS:
                    self.assertNotIn(bad_host, s.lower(), f"Denylisted host {bad_host} found in {s!r}")


if __name__ == "__main__":
    unittest.main()
