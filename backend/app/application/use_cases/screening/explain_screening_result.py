"""Penjelasan hasil wawancara untuk pasien: ringkasan AI (cadangan aturan) + tinjauan tiap jawaban."""

from typing import Any, Dict

from app.application.use_cases.scan_patient_summary import compose_patient_summary
from app.application.use_cases.screening.explanation_cache import get_cached_summary, store_summary
from app.domain.services.screening_explanation import build_answer_review, screening_plain_summary


async def explain_screening_result(module: Dict[str, Any], evaluation: Dict[str, Any], answers: Dict[str, Any]) -> Dict[str, Any]:
    review = build_answer_review(module, answers)
    cached = get_cached_summary(module.get("id"), answers)
    if cached is not None:
        return {"patient_summary": cached, "answer_review": review}
    fallback = screening_plain_summary(evaluation=evaluation, review=review)
    facts = {
        "modul": module.get("title"),
        "tingkat_risiko": evaluation.get("risk_level"),
        "level_sistem": fallback["level"],
        "judul_hasil": evaluation.get("title"),
        "ringkasan_hasil": evaluation.get("summary"),
        "langkah_dari_sistem": evaluation.get("next_steps"),
        "tanda_bahaya": evaluation.get("red_flags"),
        "alasan_aturan": [r.get("explanation") for r in evaluation.get("triggered_rules") or [] if isinstance(r, dict)],
        "jawaban_pasien": [
            {"pertanyaan": r["question"], "jawaban": r["answer"], "menambah_risiko": r["effect"] == "naik", "alasan_ditanyakan": r["note"]}
            for r in review
        ],
    }
    summary = await compose_patient_summary("screening", facts, fallback)
    store_summary(module.get("id"), answers, summary)
    return {"patient_summary": summary, "answer_review": review}
