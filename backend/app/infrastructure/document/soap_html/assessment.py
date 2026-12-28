"""[A] Assessment section of the SOAP HTML."""

from app.domain.entities.soap_record import SoapMedicalRecord
from app.infrastructure.document.soap_html.common import bullet_list, chip, esc
from app.infrastructure.document.soap_html.header import URGENCY_CHIPS, URGENCY_LABELS


def _differentials(record: SoapMedicalRecord) -> str:
    items = [
        f"{d.get('name', '')} (Kode: {d.get('icd10', '-')})"
        for d in record.assessment.differential_diagnoses or []
        if isinstance(d, dict)
    ]
    return f'<div class="sub-label">Diagnosis banding</div>{bullet_list(items)}' if items else ""


def render_assessment(record: SoapMedicalRecord) -> str:
    a = record.assessment
    urgency = f'<span class="chip {URGENCY_CHIPS.get(a.triage_urgency, "chip-gray")}">{URGENCY_LABELS.get(a.triage_urgency, "BELUM DINILAI")}</span>'
    emergency = chip("segera", "Kegawatdaruratan medis") if a.is_emergency else ""
    guidelines = ", ".join(esc(g) for g in a.cited_guidelines) or "KMK No. HK.01.07/MENKES/1186/2022"
    return f"""<!-- [A] ASSESSMENT -->
        <div class="section-soap">
            <div class="soap-title">[A] Assessment (Sintesis Klinis & Diagnosis Banding)</div>
            <div class="soap-body">
                <p><strong>Diagnosis Utama (ICD-10):</strong> <strong>{esc(a.primary_diagnosis.get('name', 'Evaluasi Klinis'))} (Kode: {esc(a.primary_diagnosis.get('icd10', 'R69'))})</strong></p>
                <p><strong>Tingkat Triase:</strong> {urgency} {emergency}</p>
                <p><strong>Rangkuman Klinis:</strong> {esc(a.clinical_summary or "Belum tercatat")}</p>
                {_differentials(record)}
                <div class="note"><strong>Landasan Klinis Kemenkes:</strong> {guidelines}</div>
            </div>
        </div>"""
