"""Penjelasan hasil wawancara untuk pasien awam: tinjauan tiap jawaban + ringkasan cadangan tanpa AI.

Semua disusun dari modul dan jawaban nyata: poin opsi yang dipilih menentukan apakah jawaban
menambah risiko, dan ``why_asked`` menjelaskan alasan pertanyaannya.
"""

from __future__ import annotations

from typing import Any, Dict, List

from app.domain.screening.module_lookup import _answer_text
from app.domain.services.scan_plain_language import SOURCE_SYSTEM

_LEVEL = {"low": "tenang", "medium": "perhatian", "high": "perhatian", "emergency": "segera"}
_HEADLINE = {
    "tenang": "Hasil wawancara Anda menunjukkan risiko yang rendah",
    "perhatian": "Ada beberapa jawaban yang perlu diperhatikan",
    "segera": "Ada tanda bahaya, sebaiknya segera ke fasilitas kesehatan",
}


def _points_for(question: Dict[str, Any], raw: Any) -> int:
    values = raw if isinstance(raw, list) else [raw]
    total = 0
    for option in question.get("options") or []:
        if isinstance(option, dict) and option.get("value") in values:
            total += int(option.get("points") or 0)
    return total


def build_answer_review(module: Dict[str, Any], answers: Dict[str, Any]) -> List[Dict[str, str]]:
    """Per jawaban: pertanyaan, jawaban pasien, pengaruhnya pada hasil, dan alasan pertanyaan itu ditanyakan."""
    review: List[Dict[str, str]] = []
    for question in module.get("questions") or []:
        qid = question.get("id")
        if qid not in answers or answers[qid] is None:
            continue
        points = _points_for(question, answers[qid])
        review.append({
            "question": str(question.get("text_plain") or question.get("text_doctor_style") or qid).strip(),
            "answer": _answer_text(question, answers[qid]),
            "effect": "naik" if points > 0 else "netral",
            "note": str(question.get("why_asked") or "").strip(),
        })
    return review


def screening_plain_summary(*, evaluation: Dict[str, Any], review: List[Dict[str, str]]) -> Dict[str, Any]:
    level = _LEVEL.get(str(evaluation.get("risk_level")), "perhatian")
    raised = [r for r in review if r["effect"] == "naik"]
    summary = str(evaluation.get("summary") or "").strip() or _HEADLINE[level]
    points = [{"title": r["question"], "text": f"Anda menjawab \"{r['answer']}\". " + (r["note"] or "Jawaban ini ikut menambah tingkat risiko.")}
              for r in raised[:8]]
    reasons = [str(rule.get("explanation") or "").strip() for rule in evaluation.get("triggered_rules") or []
               if isinstance(rule, dict) and str(rule.get("explanation") or "").strip()]
    points += [{"title": "Yang membuat hasil ini muncul", "text": text} for text in reasons[:3]]
    steps = [str(s).strip() for s in evaluation.get("next_steps") or [] if str(s).strip()][:5]
    flags = [str(f).strip() for f in evaluation.get("red_flags") or [] if str(f).strip()][:5]
    return {
        "headline": str(evaluation.get("title") or _HEADLINE[level])[:140],
        "level": level,
        "summary": summary,
        "points": points,
        "actions": steps or ["Bawa hasil wawancara ini ke dokter agar dinilai sesuai kondisi Anda."],
        "warning_signs": flags,
        "source": SOURCE_SYSTEM,
    }
