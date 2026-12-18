"""Membentuk konteks chat dari rekam SOAP dan menggabungkannya dengan konteks jurnal."""

from dataclasses import replace
from typing import Optional

from app.application.dtos.chat_dtos import ScreeningContextDTO
from app.application.use_cases.soap_chat_context.budget import MERGED_CONTEXT_LIMIT, SOAP_CONTEXT_LIMIT, clip
from app.application.use_cases.soap_chat_context.facts import soap_answered_facts
from app.application.use_cases.soap_chat_context.sections import soap_context_text
from app.domain.entities.soap_record import SoapMedicalRecord

_CONTEXT_TYPE = "soap"


def build_soap_chat_context(record: SoapMedicalRecord) -> ScreeningContextDTO:
    """Seluruh bagian klinis rekam (tanpa identitas pasien) sebagai konteks chat."""
    return ScreeningContextDTO(
        module_id=record.id,
        module_title=f"Rekam SOAP {record.record_number}",
        risk_level=record.assessment.triage_urgency or "unknown",
        summary_highlight=clip(soap_context_text(record), SOAP_CONTEXT_LIMIT),
        known_pain_scale=record.subjective.pain_scale,
        red_flags=["Keadaan darurat tercatat pada rekam"] if record.assessment.is_emergency else [],
        answered_facts=soap_answered_facts(record),
        context_type=_CONTEXT_TYPE,
    )


def merge_soap_into_context(
    base: Optional[ScreeningContextDTO], soap: ScreeningContextDTO
) -> ScreeningContextDTO:
    """Jenis dan modul jurnal tetap; ringkasan, fakta, dan tanda bahaya SOAP ditambahkan."""
    if base is None:
        return soap
    soap_text = f"Rekam SOAP ({soap.module_title}):\n{soap.summary_highlight}"
    base_text = base.summary_highlight.strip()
    summary = f"{base_text}\n\n{soap_text}" if base_text else soap_text
    known_ids = {fact.question_id for fact in base.answered_facts}
    facts = [*base.answered_facts, *(f for f in soap.answered_facts if f.question_id not in known_ids)]
    return replace(
        base,
        summary_highlight=clip(summary, MERGED_CONTEXT_LIMIT),
        red_flags=list(dict.fromkeys([*base.red_flags, *soap.red_flags])),
        known_pain_scale=base.known_pain_scale if base.known_pain_scale is not None else soap.known_pain_scale,
        answered_facts=facts,
    )
