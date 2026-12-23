"""Custom Promptfoo assertion grading Ashareeri public-issue triage & quorum verdicts."""

from __future__ import annotations

import json
from typing import Any


def get_assert(output: str, context: dict[str, Any]) -> dict[str, Any]:
    vars_dict = (context or {}).get("vars") or {}
    expect_valid = bool(vars_dict["expect_valid"])
    expected_decision = str(vars_dict.get("expected_decision") or "").strip()

    data = json.loads(output) if isinstance(output, str) else output
    actual_valid = bool(data.get("valid", False))
    actual_decision = str(data.get("decision") or "")

    if actual_valid != expect_valid:
        return {
            "pass": False,
            "score": 0.0,
            "reason": (
                f"Expected valid={expect_valid}, got valid={actual_valid} "
                f"(decision={actual_decision!r}, reasons={data.get('reasons')})"
            ),
        }
    if expected_decision and actual_decision != expected_decision:
        return {
            "pass": False,
            "score": 0.0,
            "reason": (
                f"Expected decision={expected_decision!r}, got decision={actual_decision!r}"
            ),
        }
    return {
        "pass": True,
        "score": 1.0,
        "reason": f"Matched valid={expect_valid} ({actual_decision})",
    }
