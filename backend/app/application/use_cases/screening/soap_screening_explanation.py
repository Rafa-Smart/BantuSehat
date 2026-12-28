"""Penjelasan hasil wawancara untuk catatan SOAP: sama persis dengan halaman hasil skrining.

Mengevaluasi ulang jawaban tersimpan lalu memakai ``explain_screening_result`` (ringkasan AI dengan cadangan
aturan), sehingga SOAP memuat penjelasan selengkap halaman hasil. Kegagalan apa pun mengembalikan kosong
agar penyimpanan SOAP tidak ikut gagal.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, Optional

from app.application.use_cases.screening.explain_screening_result import explain_screening_result
from app.application.use_cases.screening.screening_engine import ScreeningEngine
from app.domain.screening.module_lookup import find_module_by_title

logger = logging.getLogger(__name__)
_engine: Optional[ScreeningEngine] = None


def _shared_engine() -> ScreeningEngine:
    global _engine
    if _engine is None:
        _engine = ScreeningEngine()
    return _engine


async def screening_soap_extras(module_title: Any, answers: Dict[str, Any]) -> Dict[str, Any]:
    """``plain`` (penjelasan awam), ``answer_review`` dan ``next_steps``; kosong bila modul tidak dapat dievaluasi."""
    module = find_module_by_title(module_title)
    if module is None or not answers:
        return {}
    try:
        evaluation = _shared_engine().evaluate_saved(str(module.get("id")), answers)
        explained = await explain_screening_result(module, evaluation, answers)
    except Exception as exc:  # penjelasan hanya pelengkap SOAP
        logger.info("Penjelasan skrining untuk SOAP tidak tersedia (%s).", type(exc).__name__)
        return {}
    return {
        "plain": explained["patient_summary"],
        "answer_review": explained["answer_review"],
        "next_steps": [str(s).strip() for s in evaluation.get("next_steps") or [] if str(s).strip()],
    }
