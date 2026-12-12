"""Opsi jawaban yang memicu aturan red flag harus ditandai agar UI memberi peringatan dini."""

import pytest

from app.domain.screening.red_flag_options import red_flag_values, with_red_flag_options
from backend.app.application.use_cases.screening.screening_engine import ScreeningEngine

ENGINE = ScreeningEngine()
MODULES = {m["id"]: ENGINE.get_module(m["id"]) for m in ENGINE.list_modules()}


def _flagged(module_id: str, question_id: str) -> set[str]:
    module = MODULES[module_id]
    question = next(q for q in module["questions"] if q["id"] == question_id)
    marked = with_red_flag_options(question, module)
    return {o["value"] for o in marked["options"] if o.get("red_flag")}


def test_tbc_coughing_blood_is_flagged_but_blood_streaks_are_not():
    assert _flagged("tbc", "cough_characteristics") == {"coughing_blood"}


def test_multi_question_flags_only_the_dangerous_options():
    flagged = _flagged("child_illness_imci", "general_danger")
    assert "convulsion" in flagged and "none" not in flagged


def test_all_condition_flags_only_the_dependent_answer():
    assert _flagged("diabetes", "leg_wound_severity") == {"infected_or_dark"}
    assert _flagged("diabetes", "has_leg_wound") == set()


def test_question_without_red_flag_is_returned_unchanged():
    question = MODULES["tbc"]["questions"][0]
    assert with_red_flag_options(question, MODULES["tbc"]) is question


def test_marking_does_not_mutate_the_module():
    module = MODULES["tbc"]
    question = next(q for q in module["questions"] if q["id"] == "cough_characteristics")
    with_red_flag_options(question, module)
    assert not any(o.get("red_flag") for o in question["options"])


def test_next_question_serves_flagged_options():
    question = ENGINE.next_question("tbc", {"cough_duration": "two_weeks_or_more"})
    assert question["id"] == "cough_characteristics"
    assert [o["value"] for o in question["options"] if o.get("red_flag")] == ["coughing_blood"]


@pytest.mark.parametrize("module_id", sorted(MODULES))
def test_every_flagged_value_exists_as_an_option(module_id):
    module = MODULES[module_id]
    options = {q["id"]: {o["value"] for o in q["options"]} for q in module["questions"]}
    for question_id, values in red_flag_values(module).items():
        assert values <= options[question_id], (module_id, question_id)
