"""Pure validation of answers against the active screening questions."""

from math import isfinite
from typing import Any, Callable


UNANSWERED = {"unknown", "tidak_tahu", "dilewati"}


def _valid_number(value: Any, question: dict[str, Any]) -> bool:
    """Angka harus terbatas, tidak negatif, dan di dalam min/max bila ditetapkan."""
    if type(value) not in (int, float) or not isfinite(value) or value < 0:
        return False
    low, high = question.get("min"), question.get("max")
    return (low is None or value >= low) and (high is None or value <= high)


class ScreeningAnswersError(ValueError):
    def __init__(self, missing_question_ids: list[str], invalid_question_ids: list[str]):
        self.missing_question_ids = missing_question_ids
        self.invalid_question_ids = invalid_question_ids
        super().__init__("Jawaban skrining belum lengkap atau tidak valid.")


def active_screening_answers(
    questions: list[dict[str, Any]],
    answers: dict[str, Any],
    matches: Callable[[dict[str, Any], dict[str, Any]], bool],
) -> tuple[dict[str, Any], set[str]]:
    """Return answers for visible questions, resolving branches in question order."""
    active: dict[str, Any] = {}
    inactive_ids: set[str] = set()
    for question in questions:
        qid = question["id"]
        if question.get("show_if") and not matches(question["show_if"], active):
            inactive_ids.add(qid)
            continue
        if qid in answers:
            active[qid] = answers[qid]
    return active, inactive_ids


def validate_screening_answers(
    questions: list[dict[str, Any]],
    answers: dict[str, Any],
    matches: Callable[[dict[str, Any], dict[str, Any]], bool],
) -> None:
    missing: list[str] = []
    invalid: list[str] = []
    known_ids = {q["id"] for q in questions}
    invalid.extend(str(key) for key in answers if key not in known_ids)
    active_answers, inactive_ids = active_screening_answers(questions, answers, matches)
    invalid.extend(
        qid for qid in inactive_ids
        if qid in answers and answers[qid] is not None
    )
    for q in questions:
        qid = q["id"]
        if qid in inactive_ids:
            continue
        value = active_answers.get(qid)
        if value is None or (isinstance(value, str) and value in UNANSWERED):
            missing.append(qid)
            continue
        qtype = q.get("type", "single")
        options = {option["value"] for option in q.get("options", [])}
        if qtype == "single":
            valid = isinstance(value, str) and value in options
        elif qtype == "multi":
            valid = isinstance(value, list) and all(
                isinstance(item, str) and item in options for item in value
            ) and len(value) == len(set(value))
        elif qtype == "number":
            valid = _valid_number(value, q)
        else:
            valid = False
        if not valid:
            invalid.append(qid)
    if missing or invalid:
        raise ScreeningAnswersError(missing, invalid)
