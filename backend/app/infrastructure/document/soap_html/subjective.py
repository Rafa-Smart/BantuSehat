"""[S] Subjective section of the SOAP HTML."""

import html

from app.domain.entities.soap_record import SoapMedicalRecord


def render_subjective(record: SoapMedicalRecord) -> str:
    allergies_str = ", ".join(record.subjective.allergies) if record.subjective.allergies else "Belum tercatat"
    chronic_str = ", ".join(record.subjective.chronic_conditions) if record.subjective.chronic_conditions else "Belum tercatat"
    return f"""<!-- [S] SUBJECTIVE -->
        <div class="section-soap">
            <div class="soap-title">[S] Subjective (Anamnesis & Keluhan Pasien)</div>
            <div style="padding: 0 4px; font-size: 13.5px;">
                <p><strong>Keluhan Utama:</strong> {html.escape(record.subjective.chief_complaint)}</p>
                <p><strong>Riwayat Penyakit Sekarang:</strong> {html.escape(record.subjective.history_of_present_illness)}</p>
                <p><strong>Riwayat Alergi:</strong> <span style="color: #b91c1c; font-weight: 500;">{html.escape(allergies_str)}</span></p>
                <p><strong>Penyakit Penyerta (Komorbid):</strong> {html.escape(chronic_str)}</p>
                <p><strong>Obat Rutin:</strong> {html.escape(", ".join(getattr(record, "regular_medications", []) or []) or "Belum tercatat")}</p>
            </div>
        </div>"""
