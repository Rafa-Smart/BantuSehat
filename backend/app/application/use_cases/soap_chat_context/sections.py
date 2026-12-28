"""Merender bagian rekam SOAP menjadi teks konteks (tanpa identitas pasien)."""

from typing import Any, List, Optional

from app.application.use_cases.soap_chat_context.budget import ENTRY_NARRATIVE_LIMIT, clip
from app.domain.entities.soap_record import SoapEntry, SoapMedicalRecord


def flatten(value: Any) -> str:
    """Ubah nilai terstruktur (dict, list, angka) menjadi teks ringkas dan terbaca."""
    if value is None:
        return ""
    if isinstance(value, str):
        return value.strip()
    if isinstance(value, dict):
        parts = [f"{key}: {text}" for key, text in ((k, flatten(v)) for k, v in value.items()) if text]
        return "; ".join(parts)
    if isinstance(value, (list, tuple)):
        return ", ".join(text for text in (flatten(item) for item in value) if text)
    return str(value).strip()


def _field(label: str, value: Any) -> Optional[str]:
    text = flatten(value)
    return f"{label}: {text}" if text else None


def _present(*lines: Optional[str]) -> List[str]:
    return [line for line in lines if line]


def clinical_summary_lines(record: SoapMedicalRecord) -> List[str]:
    subjective = record.subjective
    return _present(
        _field("Ringkasan gabungan", record.unified_summary),
        _field("Keluhan utama", subjective.chief_complaint),
        _field("Riwayat sekarang", subjective.history_of_present_illness),
        _field("Lama keluhan", subjective.onset_duration),
        _field("Skala nyeri (0-10)", subjective.pain_scale),
    )


def history_lines(record: SoapMedicalRecord) -> List[str]:
    return _present(
        _field("Alergi", record.subjective.allergies),
        _field("Penyakit penyerta", record.subjective.chronic_conditions),
        _field("Obat rutin", record.regular_medications),
    )


def examination_lines(record: SoapMedicalRecord) -> List[str]:
    objective = record.objective
    return _present(
        _field("Tanda vital", objective.vital_signs),
        _field("Hasil laboratorium", objective.lab_findings),
        _field("Temuan kulit", objective.skin_findings),
        _field("Temuan luka", objective.wound_findings),
    )


def structured_exam_lines(record: SoapMedicalRecord) -> List[str]:
    """Hasil pemeriksaan terstruktur (skor, risiko, penjelasan) yang tampil di halaman SOAP."""
    objective = record.objective
    lines: List[str] = []
    for item in objective.structured:
        if not isinstance(item, dict):
            continue
        metrics = "; ".join(
            f"{m.get('label')}: {m.get('value')}" for m in item.get("metrics") or [] if isinstance(m, dict) and m.get("value")
        )
        body = " ".join(str(x) for x in item.get("lines") or [] if x)
        lines.append(
            f"- {item.get('title') or 'Pemeriksaan'} ({str(item.get('captured_at') or '')[:10]})"
            + (f": {metrics}" if metrics else "") + (f". {clip(body, 600)}" if body else "")
        )
    if objective.notes:
        lines.append(f"- Catatan pasien: {objective.notes}")
    return lines


def interview_lines(record: SoapMedicalRecord) -> List[str]:
    return [
        f"- {qa.get('question')}: {qa.get('answer')}"
        for qa in record.subjective.qa[:12] if qa.get("question") and qa.get("answer")
    ]


def assessment_lines(record: SoapMedicalRecord) -> List[str]:
    assessment = record.assessment
    primary = assessment.primary_diagnosis or {}
    differential = [item.get("name") for item in assessment.differential_diagnoses if item.get("name")]
    return _present(
        _field("Diagnosis utama", primary.get("name") or "belum ditetapkan"),
        _field("Diagnosis banding", differential),
        _field("Tingkat urgensi", assessment.triage_urgency),
        _field("Penilaian klinis", assessment.clinical_summary),
    )


def plan_lines(record: SoapMedicalRecord) -> List[str]:
    plan = record.plan
    return _present(
        _field("Obat diresepkan", plan.prescribed_medications),
        _field("Pertolongan & perawatan", plan.first_aid_and_care),
        _field("Rujukan", plan.referral_facility),
        _field("Instruksi dokter", plan.doctor_instructions),
    )


def _entry_block(entry: SoapEntry) -> str:
    sources = [str(src.get("title") or src.get("source_type") or "") for src in entry.sources if isinstance(src, dict)]
    header = f"- {entry.created_at}" + (f" ({', '.join(s for s in sources if s)})" if any(sources) else "")
    body = _present(
        _field("Subjektif", clip(entry.subjective_narrative, ENTRY_NARRATIVE_LIMIT)),
        _field("Objektif", clip(entry.objective_narrative, ENTRY_NARRATIVE_LIMIT)),
        _field("Penilaian", clip(entry.assessment_narrative, ENTRY_NARRATIVE_LIMIT)),
        _field("Rencana", clip(entry.plan_narrative, ENTRY_NARRATIVE_LIMIT)),
    ) or _present(_field("Ringkasan", clip(entry.plain_summary, ENTRY_NARRATIVE_LIMIT)))
    return "\n".join([header, *(f"  {line}" for line in body)])


def entry_lines(entries: List[SoapEntry]) -> List[str]:
    return [_entry_block(entry) for entry in entries]


def soap_context_text(record: SoapMedicalRecord) -> str:
    """Seluruh bagian rekam; catatan harian ditaruh terakhir sebagai rincian per sumber."""
    sections = [
        ("Ringkasan klinis", clinical_summary_lines(record)),
        ("Riwayat & kondisi", history_lines(record)),
        ("Pemeriksaan", examination_lines(record)),
        ("Hasil pemeriksaan terstruktur", structured_exam_lines(record)),
        ("Tanya-jawab wawancara", interview_lines(record)),
        ("Penilaian", assessment_lines(record)),
        ("Rencana", plan_lines(record)),
        ("Catatan harian (wawancara, pemindaian, deteksi dini)", entry_lines(record.entries)),
    ]
    return "\n\n".join(f"{title}:\n" + "\n".join(lines) for title, lines in sections if lines)
