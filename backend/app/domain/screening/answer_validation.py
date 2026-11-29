"""Pure validation of answers against the active screening questions."""

from math import isfinite
from typing import Any, Callable


UNANSWERED = {"unknown", "tidak_tahu", "dilewati"}


class ScreeningAnswersError(ValueError):
    def __init__(self, missing_question_ids: list[str], invalid_question_ids: list[str]):
        self.missing_question_ids = missing_question_ids
        self.invalid_question_ids = invalid_question_ids
        super().__init__("Jawaban skrining belum lengkap atau tidak valid.")


def validate_screening_answers(
    questions: list[dict[str, Any]],
    answers: dict[str, Any],
    matches: Callable[[dict[str, Any], dict[str, Any]], bool],
) -> None:
    missing: list[str] = []
    invalid: list[str] = []
    known_ids = {q["id"] for q in questions}
    invalid.extend(str(key) for key in answers if key not in known_ids)
    for q in questions:
        qid = q["id"]
        if q.get("show_if") and not matches(q["show_if"], answers):
            continue
        value = answers.get(qid)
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
            valid = type(value) in (int, float) and isfinite(value) and value >= 0
        else:
            valid = False
        if not valid:
            invalid.append(qid)
    if missing or invalid:
        raise ScreeningAnswersError(missing, invalid)
