"""Document head, header (kop surat) and patient identity box of the SOAP HTML."""

import html

from app.domain.entities.soap_record import SoapMedicalRecord
from app.domain.services.readable_codes import humanize_codes
from app.infrastructure.document.soap_html.style import STYLE_BLOCK

URGENCY_CHIPS = {"green": "chip-green", "yellow": "chip-yellow", "red": "chip-red"}
GENDER_LABEL = {"male": "Laki-laki", "female": "Perempuan"}
URGENCY_LABELS = {
    "green": "HIJAU (Non-Kritis)",
    "yellow": "KUNING (Prioritas Faskes)",
    "red": "MERAH (KEDARURATAN MEDIS / IGD 119)",
}


def render_head(record: SoapMedicalRecord) -> str:
    return f"""<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Resume Medis RME & Surat Rujukan - {record.record_number}</title>
{STYLE_BLOCK}
</head>"""


def render_header(record: SoapMedicalRecord) -> str:
    return f"""<!-- HEADER KOP SURAT MEDIS -->
        <div class="header">
            <div>
                <div class="header-title">BANTUSEHAT — PRATINJAU</div>
                <div class="header-subtitle">Ringkasan klinis otomatis — bukan RME resmi atau surat rujukan</div>
            </div>
            <div class="header-meta">
                <div class="record-number">{record.record_number}</div>
                <div class="record-date">{record.created_at}</div>
            </div>
        </div>"""


def render_patient_box(record: SoapMedicalRecord) -> str:
    urgency = record.assessment.triage_urgency
    urgency_chip = URGENCY_CHIPS.get(urgency, "chip-gray")
    urgency_label = URGENCY_LABELS.get(urgency, "BELUM DINILAI")
    return f"""<!-- IDENTITAS PASIEN -->
        <div class="meta-box">
            <div><span class="fact-label">Nama Pasien</span><span class="fact-value">{html.escape(record.patient_name)}</span></div>
            <div><span class="fact-label">NIK (Privasi Terjaga)</span><span class="fact-value">{html.escape(record.patient_nik_masked)}</span></div>
            <div><span class="fact-label">Usia / Gender</span><span class="fact-value">{record.patient_age or '-'} Tahun / {GENDER_LABEL.get((record.patient_gender or '').lower(), html.escape(record.patient_gender or '-').capitalize())}</span></div>
            <div><span class="fact-label">Status Triase</span><span class="chip {urgency_chip}">{urgency_label}</span></div>
        </div>"""


def render_unified_summary(record: SoapMedicalRecord) -> str:
    summary = getattr(record, "unified_summary", "")
    if not summary:
        return ""
    return f"""<!-- RINGKASAN TERPADU (jika ada) -->
        <div class="section-soap"><div class="soap-title">Ringkasan Klinis Terpadu (v{getattr(record, "version", 1)})</div>
        <div class="soap-body"><p>{html.escape(humanize_codes(summary))}</p></div></div>"""
