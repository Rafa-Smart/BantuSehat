"""Kualitas isi wawancara skrining: nilai opsi, opsi 'tidak ada', dan batas angka."""

import pytest

from app.domain.screening.answer_validation import UNANSWERED, ScreeningAnswersError, validate_screening_answers
from backend.app.application.use_cases.screening.screening_engine import ScreeningEngine

ENGINE = ScreeningEngine()
MODULES = {m["id"]: ENGINE.get_module(m["id"]) for m in ENGINE.list_modules()}
QUESTIONS = [(mid, q) for mid, mod in MODULES.items() for q in mod["questions"]]


@pytest.mark.parametrize(("module_id", "question"), QUESTIONS, ids=lambda v: v if isinstance(v, str) else v["id"])
def test_no_option_uses_a_value_reserved_for_unanswered(module_id, question):
    values = {option["value"] for option in question["options"]}
    assert not values & UNANSWERED, f"{module_id}.{question['id']} memakai nilai yang dianggap belum dijawab"


def _answer_all(module_id: str, picks: dict) -> dict:
    return {q["id"]: picks[q["id"]] for q in MODULES[module_id]["questions"] if q["id"] in picks}


def test_hypertension_never_measured_blood_pressure_can_finish():
    mod = MODULES["hypertension"]
    answers = {}
    for q in mod["questions"]:
        if q["id"] == "last_bp_reading":
            answers[q["id"]] = "never_measured"
        elif q.get("type") == "multi":
            answers[q["id"]] = ["none"]
        else:
            answers[q["id"]] = q["options"][0]["value"]
    assert ENGINE.next_question("hypertension", answers) is None
    assert ENGINE.evaluate_screening("hypertension", answers)["risk_level"]


def test_skin_allergy_unclear_trigger_can_finish():
    answers = {}
    for q in MODULES["skin_allergy"]["questions"]:
        if q["id"] == "trigger_exposure":
            answers[q["id"]] = "unclear_trigger"
        elif q["id"] == "medication_reaction_timing":
            continue
        else:
            answers[q["id"]] = q["options"][0]["value"]
    assert ENGINE.next_question("skin_allergy", answers) is None


@pytest.mark.parametrize(
    ("module_id", "question_id"),
    [
        ("common_cold", "airway_symptoms"),
        ("dengue", "bleeding_signs"),
        ("diabetes", "trias_symptoms"),
        ("diarrhea", "dehydration_detail_checklist"),
        ("dyspepsia", "symptom_characteristics"),
        ("malaria", "systemic_symptoms"),
    ],
)
def test_multi_questions_offer_an_explicit_none_option(module_id, question_id):
    question = next(q for q in MODULES[module_id]["questions"] if q["id"] == question_id)
    none = [o for o in question["options"] if o["value"] == "none"]
    assert len(none) == 1 and none[0]["points"] == 0


def test_dengue_fever_day_rejects_values_outside_declared_range():
    questions = MODULES["dengue"]["questions"]
    fever = next(q for q in questions if q["id"] == "fever_day")
    assert (fever["min"], fever["max"], fever["unit"]) == (1, 14, "hari")
    for bad in (0, 15, 400):
        with pytest.raises(ScreeningAnswersError) as err:
            validate_screening_answers(
                [fever], {"fever_day": bad}, lambda *_: True
            )
        assert err.value.invalid_question_ids == ["fever_day"]
    validate_screening_answers([fever], {"fever_day": 5}, lambda *_: True)


def test_typhoid_fever_pattern_offers_a_no_pattern_answer_with_zero_points():
    question = next(q for q in MODULES["typhoid"]["questions"] if q["id"] == "fever_step_ladder")
    option = next(o for o in question["options"] if o["value"] == "no_clear_pattern")
    assert option["points"] == 0
