"""[O] Objective section of the SOAP HTML: lab table, skin and wound findings."""

import html
from typing import Any

from app.domain.entities.soap_record import SoapMedicalRecord
from app.infrastructure.document.soap_html.exams import render_exams


def _lab_rows(record: SoapMedicalRecord) -> str:
    lab_rows = ""
    if record.objective.lab_findings:
        for item in record.objective.lab_findings:
            status_color = "#ef4444" if item.get("status") in ("panic", "high") else "#10b981" if item.get("status") == "normal" else "#f59e0b"
            lab_rows += f"""
                <tr>
                    <td style="padding: 6px 10px; border: 1px solid #e2e8f0;">{html.escape(str(item.get('test_name', '')))}</td>
                    <td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-family: monospace;">{html.escape(str(item.get('loinc_code', '-')))}</td>
                    <td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-weight: bold;">{html.escape(str(item.get('value', '')))} {html.escape(str(item.get('unit', '')))}</td>
                    <td style="padding: 6px 10px; border: 1px solid #e2e8f0;">{html.escape(str(item.get('ref_range', '-')))}</td>
                    <td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-weight: bold; color: {status_color}; text-transform: uppercase;">{html.escape(str(item.get('status', '')))}</td>
                </tr>
                """
    else:
        lab_rows = "<tr><td colspan='5' style='padding: 8px; text-align: center; color: #64748b; font-style: italic;'>Tidak ada rekam uji lab darah pada sesi ini.</td></tr>"
    return lab_rows


def _derma_section(record: SoapMedicalRecord) -> str:
    derma_section = ""
    if record.objective.skin_findings:
        sf = record.objective.skin_findings
        derma_section = f"""
            <div style="background: #f8fafc; border-left: 4px solid #3b82f6; padding: 10px 14px; margin-bottom: 8px; border-radius: 4px;">
                <strong>🔍 Skrining Kulit (DermaScan):</strong> {html.escape(str(sf.get('predicted_class', '')))} 
                <span style="background: #e0f2fe; color: #0369a1; padding: 2px 6px; border-radius: 4px; font-size: 11px;">Risiko: {html.escape(str(sf.get('risk_level', '')).upper())}</span>
                <div style="font-size: 12px; color: #475569; margin-top: 4px;">Evaluasi ABCDE: {html.escape(str(sf.get('abcde_score') or 'Belum tercatat'))}</div>
            </div>
            """
    return derma_section


def _infection_alert(infection_signs: Any) -> str:
    return (
        "<span style='color: #ef4444; font-weight: bold;'>Model melihat kemungkinan tanda infeksi; perlu penilaian tenaga kesehatan</span>"
        if infection_signs is True else
        "<span style='color: #64748b;'>Model tidak melihat tanda pada foto; infeksi tidak dapat disingkirkan lewat foto</span>"
        if infection_signs is False else
        "<span style='color: #64748b;'>Status infeksi belum tercatat</span>"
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
            <div style="background: #f8fafc; border-left: 4px solid #f97316; padding: 10px 14px; margin-bottom: 8px; border-radius: 4px;">
                <strong>🩹 Analisis Luka (WoundScan):</strong> {html.escape(str(wf.get('wound_type', '')))} 
                (Fase: {html.escape(str(healing_phase))}, Waktu pemulihan: {html.escape(str(estimated_days))})
                <div style="font-size: 12px; margin-top: 4px;">Status Klinis: {inf_alert}</div>
                <div style="font-size: 12px; margin-top: 4px;">Prioritas skrining: {html.escape(emergency_text)}. Status tetanus: {html.escape(tetanus_text)}.</div>
                {f'<div style="font-size: 12px; margin-top: 4px;">Ringkasan model: {html.escape(wound_summary.strip())}</div>' if isinstance(wound_summary, str) and wound_summary.strip() else ''}
            </div>
            """
    return wound_section


def render_objective(record: SoapMedicalRecord) -> str:
    derma_section = _derma_section(record)
    wound_section = _wound_section(record)
    lab_rows = _lab_rows(record)
    exam_section = render_exams(record.objective.structured)
    return f"""<!-- [O] OBJECTIVE -->
        <div class="section-soap">
            <div class="soap-title">[O] Objective (Hasil Pemeriksaan Terukur & Visual)</div>
            <div style="padding: 0 4px; font-size: 13.5px;">
                {derma_section}
                {wound_section}{exam_section}
                <div style="margin-top: 10px; margin-bottom: 4px; font-weight: 600; font-size: 13px;">Uji Laboratorium Darah (LOINC Standar Kemenkes RI):</div>
                <table style="width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 12px;">
                    <thead>
                        <tr style="background: #f1f5f9; text-align: left;">
                            <th style="padding: 6px 10px; border: 1px solid #cbd5e1;">Parameter</th>
                            <th style="padding: 6px 10px; border: 1px solid #cbd5e1;">Kode LOINC</th>
                            <th style="padding: 6px 10px; border: 1px solid #cbd5e1;">Hasil Ekstraksi</th>
                            <th style="padding: 6px 10px; border: 1px solid #cbd5e1;">Rentang Rujukan</th>
                            <th style="padding: 6px 10px; border: 1px solid #cbd5e1;">Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {lab_rows}
                    </tbody>
                </table>
            </div>
        </div>"""
