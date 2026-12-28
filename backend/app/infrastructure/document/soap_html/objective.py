"""[O] Objective section of the SOAP HTML: lab table, skin and wound findings."""

import html
from typing import Any

from app.domain.entities.soap_record import SoapMedicalRecord
from app.domain.services.soap_lab_group import group_lab_entries
from app.domain.services.soap_overview import build_overview
from app.infrastructure.document.soap_html.common import esc, fact_grid
from app.infrastructure.document.soap_html.exam_plain import overview_block
from app.infrastructure.document.soap_html.exams import render_exams


def _lab_rows(record: SoapMedicalRecord) -> str:
    lab_rows = ""
    if record.objective.lab_findings:
        for item in record.objective.lab_findings:
            status_chip = "chip-red" if item.get("status") in ("panic", "high") else "chip-green" if item.get("status") == "normal" else "chip-yellow"
            lab_rows += f"""
                <tr>
                    <td>{html.escape(str(item.get('test_name', '')))}</td>
                    <td style="font-family: monospace;">{html.escape(str(item.get('loinc_code', '-')))}</td>
                    <td><strong>{html.escape(str(item.get('value', '')))} {html.escape(str(item.get('unit', '')))}</strong></td>
                    <td>{html.escape(str(item.get('ref_range', '-')))}</td>
                    <td><span class="chip {status_chip}">{html.escape(str(item.get('status', '')).upper())}</span></td>
                </tr>
                """
    else:
        lab_rows = "<tr><td colspan='5' class='note' style='text-align: center;'>Tidak ada rekam uji lab darah pada sesi ini.</td></tr>"
    return lab_rows


def _derma_section(record: SoapMedicalRecord) -> str:
    derma_section = ""
    if record.objective.skin_findings:
        sf = record.objective.skin_findings
        derma_section = f"""
            <div class="block">
                <strong>🔍 Skrining Kulit (DermaScan):</strong> {html.escape(str(sf.get('predicted_class', '')))} 
                <span class="chip chip-gray">Risiko: {html.escape(str(sf.get('risk_level', '')).upper())}</span>
                <div class="note">Evaluasi ABCDE: {html.escape(str(sf.get('abcde_score') or 'Belum tercatat'))}</div>
            </div>
            """
    return derma_section


def _infection_alert(infection_signs: Any) -> str:
    return (
        "<span class='danger'>Model melihat kemungkinan tanda infeksi; perlu penilaian tenaga kesehatan</span>"
        if infection_signs is True else
        "<span class='note'>Model tidak melihat tanda pada foto; infeksi tidak dapat disingkirkan lewat foto</span>"
        if infection_signs is False else
        "<span class='note'>Status infeksi belum tercatat</span>"
    )


def _healing_phase(raw_phase: Any) -> Any:
    return (
        "Belum dapat dinilai dari foto"
        if raw_phase is None or str(raw_phase).strip().casefold() in {"", "belum dinilai", "belum tercatat"}
        else raw_phase
    )


def _estimated_days(raw_days: Any) -> Any:
    return (
        "Belum diketahui"
        if raw_days is None or str(raw_days).strip().casefold() in {
            "", "belum diperkirakan", "belum diketahui", "belum tercatat"
        }
        else raw_days
    )


def _tetanus_text(tetanus_risk: Any) -> str:
    return (
        "Perlu penilaian tenaga kesehatan berdasarkan riwayat imunisasi dan kondisi luka"
        if tetanus_risk is True else
        "Tidak ditandai pada skrining foto; risiko tetanus tidak dapat disingkirkan dari foto"
        if tetanus_risk is False else
        "Belum tercatat"
    )


def _emergency_text(emergency_level: Any) -> str:
    return (
        {"green": "Temuan foto tidak menunjukkan tanda prioritas lebih tinggi",
         "yellow": "Perlu penilaian tenaga kesehatan",
         "red": "Cari pertolongan darurat segera"}.get(emergency_level, "Belum dinilai")
    )


def _wound_section(record: SoapMedicalRecord) -> str:
    wound_section = ""
    if record.objective.wound_findings:
        wf = record.objective.wound_findings
        inf_alert = _infection_alert(wf.get("infection_signs"))
        healing_phase = _healing_phase(wf.get("healing_phase"))
        estimated_days = _estimated_days(wf.get("estimated_days"))
        tetanus_text = _tetanus_text(wf.get("tetanus_risk"))
        emergency_text = _emergency_text(wf.get("emergency_level"))
        wound_summary = wf.get("clinical_summary")
        wound_section = f"""
            <div class="block block-alert">
                <strong>🩹 Analisis Luka (WoundScan):</strong> {html.escape(str(wf.get('wound_type', '')))} 
                (Fase: {html.escape(str(healing_phase))}, Waktu pemulihan: {html.escape(str(estimated_days))})
                <div class="note">Status Klinis: {inf_alert}</div>
                <div class="note">Prioritas skrining: {html.escape(emergency_text)}. Status tetanus: {html.escape(tetanus_text)}.</div>
                {f'<div class="note">Ringkasan model: {html.escape(wound_summary.strip())}</div>' if isinstance(wound_summary, str) and wound_summary.strip() else ''}
            </div>
            """
    return wound_section


def _vital_signs(record: SoapMedicalRecord) -> str:
    rows = []
    for label, value in (record.objective.vital_signs or {}).items():
        if value is None:
            continue
        if isinstance(value, dict):
            value = ", ".join(str(v) for v in value.values() if v is not None)
        rows.append({"label": str(label), "value": str(value)})
    return f'<div class="sub-label">Pemeriksaan Fisik & Tanda Vital</div>{fact_grid(rows)}' if rows else ""


def _legacy_findings(record: SoapMedicalRecord) -> str:
    """Catatan lama tanpa pemeriksaan terstruktur: kulit, luka, dan tabel lab."""
    return f"""{_derma_section(record)}{_wound_section(record)}
                <div class="sub-label">Uji Laboratorium Darah (LOINC Standar Kemenkes RI):</div>
                <table class="data">
                    <thead><tr><th>Parameter</th><th>Kode LOINC</th><th>Hasil Ekstraksi</th><th>Rentang Rujukan</th><th>Status</th></tr></thead>
                    <tbody>{_lab_rows(record)}</tbody>
                </table>"""


def render_objective(record: SoapMedicalRecord) -> str:
    obj = record.objective
    structured = obj.structured or []
    omitted = f'<p class="block">{esc(obj.omitted_reason)}</p>' if obj.omitted_reason and not structured else ""
    overview = overview_block(build_overview(group_lab_entries(structured))) if structured else ""
    notes = f'<p class="block"><strong>Catatan:</strong> {esc(obj.notes)}</p>' if obj.notes else ""
    body = render_exams(structured) if structured else ("" if obj.omitted_reason else _legacy_findings(record))
    return f"""<!-- [O] OBJECTIVE -->
        <div class="section-soap">
            <div class="soap-title">[O] Objective (Hasil Pemeriksaan Terukur & Visual)</div>
            <div class="soap-body">
                {omitted}{_vital_signs(record)}{overview}
                {body}
                {notes}
            </div>
        </div>"""
