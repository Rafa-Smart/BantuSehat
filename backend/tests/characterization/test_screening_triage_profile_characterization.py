"""Characterization of screening scoring and conditions, catalog loading, instrument validation,
triage (use case + repository), patient profile persistence, storage listing, wound row mapping and
the composition root wiring (Task 12).

Goldens in golden/screening_triage_profile.json and golden/screening_modules.json were recorded
from the pre-refactor code (record_task12_expected.py, base commit 009ed3c). Each case pins the whole
result (or error type, message and cause) and every recorded collaborator call in order with full
arguments, plus stdout and log records. Comparisons use whole-object `==` and also compare the JSON
text, so dict key order is pinned too. The explicit assertions below keep the goldens from being
blind on the brief's mandatory points: all 35 modules, every operator with None, every urgency.
"""

import json
import pathlib

import pytest

import composition_harness as comp
import screening_harness as sh
import triage_profile_harness as th
from record_task12_expected import SECTIONS, build_modules

HERE = pathlib.Path(__file__).parent
GOLDEN = json.loads((HERE / "golden" / "screening_triage_profile.json").read_text(encoding="utf-8"))
MODULES_GOLDEN = json.loads((HERE / "golden" / "screening_modules.json").read_text(encoding="utf-8"))


def _norm(value):
    return json.loads(json.dumps(value, ensure_ascii=False))


# CPython reworded these built-in TypeError messages in newer releases (3.13+ vs. the 3.11 goldens).
# Both sides are rewritten to the golden wording, so the exception type, args and all other data
# remain pinned; only the interpreter's phrasing is ignored.
_INTERPRETER_MESSAGE_VARIANTS = (
    (" is not a container or iterable", " is not iterable"),
    ("cannot use 'list' as a dict key (unhashable type: 'list')", "unhashable type: 'list'"),
    ("cannot use 'list' as a set element (unhashable type: 'list')", "unhashable type: 'list'"),
)


def _canonical_messages(value):
    text = json.dumps(value, ensure_ascii=False)
    for variant, golden in _INTERPRETER_MESSAGE_VARIANTS:
        text = text.replace(variant, golden)
    return json.loads(text)


def _same(actual, expected):
    actual = _canonical_messages(_norm(actual))
    expected = _canonical_messages(expected)
    assert actual == expected
    assert json.dumps(actual, ensure_ascii=False) == json.dumps(expected, ensure_ascii=False)


def test_golden_sections_are_complete():
    expected_sections = list(SECTIONS) + [
        "evaluate_condition", "evaluate_condition_structure", "screening_synthetic",
        "validate_instrument_result", "composition"]
    assert list(GOLDEN) == expected_sections
    for section, cases in SECTIONS.items():
        assert list(GOLDEN[section]) == list(cases), section
    assert list(GOLDEN["evaluate_condition"]) == list(sh.condition_cases())
    assert list(GOLDEN["evaluate_condition_structure"]) == sh.STRUCTURAL_CASES
    assert list(GOLDEN["screening_synthetic"]) == sh.SYNTHETIC_CASES
    assert list(GOLDEN["validate_instrument_result"]) == list(sh.INSTRUMENT_CASES)
    assert list(GOLDEN["composition"]) == comp.PROVIDERS


CASES = [(section, name) for section, cases in SECTIONS.items() for name in cases]


@pytest.mark.parametrize("section,name", CASES, ids=[f"{s}:{n}" for s, n in CASES])
def test_scenario_unchanged(section, name):
    _same(SECTIONS[section][name](), GOLDEN[section][name])


@pytest.mark.parametrize("name", list(sh.condition_cases()))
def test_evaluate_condition_operator_unchanged(name):
    _same(sh.run_condition(name), GOLDEN["evaluate_condition"][name])


@pytest.mark.parametrize("name", sh.STRUCTURAL_CASES)
def test_evaluate_condition_structure_unchanged(name):
    _same(sh.run_structural(name), GOLDEN["evaluate_condition_structure"][name])


@pytest.mark.parametrize("name", sh.SYNTHETIC_CASES)
def test_screening_synthetic_scoring_unchanged(name):
    _same(sh.run_synthetic(name), GOLDEN["screening_synthetic"][name])


@pytest.mark.parametrize("name", list(sh.INSTRUMENT_CASES))
def test_validate_instrument_result_unchanged(name):
    _same(sh.run_instrument(name), GOLDEN["validate_instrument_result"][name])


@pytest.mark.parametrize("name", comp.PROVIDERS)
def test_composition_provider_unchanged(name):
    _same(comp.describe(name), GOLDEN["composition"][name])


@pytest.mark.parametrize("module_id", sh.MODULE_IDS)
def test_screening_module_scores_unchanged(module_id):
    _same(sh.run_module(module_id), MODULES_GOLDEN[module_id])


# --- explicit guards on the brief's mandatory points ---------------------------------------------

def test_all_35_modules_are_pinned_with_every_option_and_every_sample():
    assert len(sh.MODULE_IDS) == 35
    assert list(MODULES_GOLDEN) == sh.MODULE_IDS
    assert list(_norm(build_modules())) == sh.MODULE_IDS
    for module_id in sh.MODULE_IDS:
        module = sh.engine().get_module(module_id)
        names = set(MODULES_GOLDEN[module_id])
        for question in module["questions"]:
            for value in sh._option_values(question):
                assert f"{question['id']}={value}" in names
        assert sum(name.startswith("sample") for name in names) == len(sh.SAMPLE_ANSWERS)
    levels = {entry["final"]["result"]["risk_level"]
              for module in MODULES_GOLDEN.values() for entry in module.values()
              if "final" in entry and "result" in entry["final"]}
    assert levels == {"low", "medium", "high", "emergency"}


def test_every_operator_is_pinned_with_none_and_missing_values():
    operators = {"equals", "not_equals", "in", "contains", "contains_any", "contains_all",
                 "greater_than_or_equal", "less_than_or_equal"}
    seen = set()
    for name in sh.condition_cases():
        cname, vname = name.split("|")
        condition, _ = sh.condition_cases()[name]
        seen.update(set(condition) & operators)
    assert seen == operators
    for cname in sh._OPERAND_CONDITIONS:
        assert f"{cname}|none" in GOLDEN["evaluate_condition"]
        assert f"{cname}|missing" in GOLDEN["evaluate_condition"]
    assert GOLDEN["evaluate_condition"]["unknown_operator|str_yes"] == {"result": False}
    assert GOLDEN["evaluate_condition"]["equals_none|none"] == {"result": True}
    assert GOLDEN["evaluate_condition"]["not_equals_yes|none"] == {"result": False}
    assert GOLDEN["evaluate_condition"]["gte_7|none"] == {"result": False}


def test_triage_pins_every_reachable_urgency():
    urgencies = set()
    for outcome in GOLDEN["triage_execute"].values():
        if "result" in outcome:
            text = outcome["result"]["__repr__"]
            urgencies.add(text.split("urgency=<TriageUrgency.")[1].split(":")[0])
    # GREEN and YELLOW are not produced by EvaluateTriageUseCase.execute (pinned, not fixed).
    assert urgencies == {"RED", "UNKNOWN"}
    assert GOLDEN["triage_execute"]["red_repo_raises"]["logs"]
