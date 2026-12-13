"""[A] Assessment section of the SOAP HTML."""

import html

from app.domain.entities.soap_record import SoapMedicalRecord


def render_assessment(record: SoapMedicalRecord) -> str:
    return f"""<!-- [A] ASSESSMENT -->
        <div class="section-soap">
            <div class="soap-title">[A] Assessment (Sintesis Klinis & Diagnosis Banding)</div>
            <div style="padding: 0 4px; font-size: 13.5px;">
                <p><strong>Diagnosis Utama (ICD-10):</strong> <span style="font-weight: bold; color: #0f172a;">{html.escape(record.assessment.primary_diagnosis.get('name', 'Evaluasi Klinis'))} (Kode: {html.escape(record.assessment.primary_diagnosis.get('icd10', 'R69'))})</span></p>
                <p><strong>Rangkuman Klinis:</strong> {html.escape(record.assessment.clinical_summary)}</p>
                <div style="font-size: 12px; color: #0284c7; margin-top: 4px;">
                    <strong>Landasan Klinis Kemenkes:</strong> {", ".join([html.escape(g) for g in record.assessment.cited_guidelines]) or "KMK No. HK.01.07/MENKES/1186/2022"}
                </div>
            </div>
        </div>"""
