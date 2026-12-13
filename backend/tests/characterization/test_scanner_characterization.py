"""Characterization of the scanner use cases, vision gateways and first-aid generator (Task 8).

Goldens in golden/scanner.json were recorded from the pre-refactor code
(record_task8_expected.py). Each case pins the whole outcome object, every recorded
collaborator/HTTP call (URL, headers, payload with prompt text), sleeps and log records.
"""

import json
import pathlib

import pytest

import scanner_first_aid_harness as fa
import scanner_gateway_harness as gw
import scanner_usecase_harness as uc

GOLDEN = json.loads((pathlib.Path(__file__).parent / "golden" / "scanner.json").read_text(encoding="utf-8"))

GATEWAYS = {
    "gemini_skin": (gw.GEMINI_SKIN, gw.run_gemini_skin),
    "gemini_wound": (gw.GEMINI_WOUND, gw.run_gemini_wound),
    "groq_skin": (gw.GROQ_SKIN, gw.run_groq_skin),
    "groq_wound": (gw.GROQ_WOUND, gw.run_groq_wound),
}


def test_golden_covers_every_scenario():
    assert set(GOLDEN["first_aid"]) == set(fa.SCENARIOS)
    assert set(GOLDEN["skin_use_case"]) == set(uc.SKIN_SCENARIOS)
    assert set(GOLDEN["wound_use_case"]) == set(uc.WOUND_SCENARIOS)
    for group, (table, _) in GATEWAYS.items():
        assert set(GOLDEN[group]) == set(table)


@pytest.mark.parametrize("name", sorted(fa.SCENARIOS))
def test_first_aid_steps_unchanged(name):
    assert fa.run_first_aid(name) == GOLDEN["first_aid"][name]


@pytest.mark.parametrize("name", sorted(uc.SKIN_SCENARIOS))
def test_skin_use_case_unchanged(name):
    assert vars(uc.run_skin(name)) == GOLDEN["skin_use_case"][name]


@pytest.mark.parametrize("name", sorted(uc.WOUND_SCENARIOS))
def test_wound_use_case_unchanged(name):
    assert vars(uc.run_wound(name)) == GOLDEN["wound_use_case"][name]


def _gateway_cases():
    return [(group, name) for group, (table, _) in GATEWAYS.items() for name in sorted(table)]


@pytest.mark.parametrize("group,name", _gateway_cases())
def test_vision_gateway_unchanged(group, name):
    assert vars(GATEWAYS[group][1](name)) == GOLDEN[group][name]


def test_fail_closed_scenarios_actually_refuse():
    """Guard against a golden that silently recorded guessed results for broken input."""
    for group in GATEWAYS:
        for name, rec in GOLDEN[group].items():
            if "timeout" in name and "fallback" not in name and "second_pass" not in name:
                assert rec["outcome"].startswith("('err'"), (group, name)
            if name.startswith("parse_text_") or name.startswith("direct_parse_text_not_json"):
                assert rec["outcome"].startswith("('err'"), (group, name)
