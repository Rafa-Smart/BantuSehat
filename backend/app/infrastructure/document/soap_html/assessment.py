"""[A] Assessment section of the SOAP HTML."""

import html

from app.domain.entities.soap_record import SoapMedicalRecord


def render_assessment(record: SoapMedicalRecord) -> str:
    return f"""<!-- [A] ASSESSMENT -->
        <div class="section-soap">
            <div class="soap-title">[A] Assessment (Sintesis Klinis & Diagnosis Banding)</div>
            <div class="soap-body">
                <p><strong>Diagnosis Utama (ICD-10):</strong> <strong>{html.escape(record.assessment.primary_diagnosis.get('name', 'Evaluasi Klinis'))} (Kode: {html.escape(record.assessment.primary_diagnosis.get('icd10', 'R69'))})</strong></p>
                <p><strong>Rangkuman Klinis:</strong> {html.escape(record.assessment.clinical_summary)}</p>
                <div class="note">
                    <strong>Landasan Klinis Kemenkes:</strong> {", ".join([html.escape(g) for g in record.assessment.cited_guidelines]) or "KMK No. HK.01.07/MENKES/1186/2022"}
                </div>
            </div>
        </div>"""
