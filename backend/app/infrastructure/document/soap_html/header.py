"""Document head, header (kop surat) and patient identity box of the SOAP HTML."""

import html

from app.domain.entities.soap_record import SoapMedicalRecord
from app.infrastructure.document.soap_html.style import STYLE_BLOCK

URGENCY_COLORS = {"green": "#10b981", "yellow": "#f59e0b", "red": "#ef4444"}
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
    <title>Resume Medis RME & Surat Rujukan - {record.record_number}</title>
{STYLE_BLOCK}
</head>"""


def render_header(record: SoapMedicalRecord) -> str:
    return f"""<!-- HEADER KOP SURAT MEDIS -->
        <div class="header">
            <div>
                <div class="header-title">HEALTY / MEDICORE AI — PRATINJAU</div>
                <div class="header-subtitle">Ringkasan klinis otomatis — bukan RME resmi atau surat rujukan</div>
            </div>
            <div style="text-align: right;">
                <div style="font-weight: bold; font-family: monospace; font-size: 14px; color: #0284c7;">{record.record_number}</div>
                <div style="font-size: 11px; color: #64748b;">{record.created_at}</div>
            </div>
        </div>"""


def render_patient_box(record: SoapMedicalRecord) -> str:
    urgency = record.assessment.triage_urgency
    urgency_color = URGENCY_COLORS.get(urgency, "#64748b")
    urgency_label = URGENCY_LABELS.get(urgency, "BELUM DINILAI")
    return f"""<!-- IDENTITAS PASIEN -->
        <div class="meta-box">
            <div><strong>Nama Pasien:</strong> {html.escape(record.patient_name)}</div>
            <div><strong>NIK (Privasi Terjaga):</strong> {html.escape(record.patient_nik_masked)}</div>
            <div><strong>Usia / Gender:</strong> {record.patient_age or '-'} Tahun / {html.escape(record.patient_gender or '-').capitalize()}</div>
            <div><strong>Status Triase:</strong> <span style="font-weight: bold; color: {urgency_color};">{urgency_label}</span></div>
        </div>"""


def render_unified_summary(record: SoapMedicalRecord) -> str:
    return f"""<!-- RINGKASAN TERPADU & LINIMASA ENTRI (jika ada) -->
        {"".join([
            f'<div class="section-soap"><div class="soap-title">Ringkasan Klinis Terpadu (v{getattr(record, "version", 1)})</div>'
            f'<div style="padding: 0 4px; font-size: 13.5px;"><p>{html.escape(record.unified_summary)}</p></div></div>'
        ]) if getattr(record, "unified_summary", "") else ""}"""
