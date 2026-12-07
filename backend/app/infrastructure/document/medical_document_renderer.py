import html
from typing import Optional
from app.domain.entities.soap_record import SoapMedicalRecord
from app.domain.repositories.base_medical_document_renderer import BaseMedicalDocumentRenderer

class MedicalDocumentRenderer(BaseMedicalDocumentRenderer):
    """
    Template Renderer Dokumen Medis Resmi (HTML Print-Ready & PDF Export)
    Mematuhi format RME Permenkes RI No. 24/2022 dan KMK 1186/2022.
    """

    @classmethod
    def render_html_document(cls, record: SoapMedicalRecord) -> str:
        """
        Menghasilkan dokumen HTML responsif dan print-ready (CSS @media print)
        dengan tabel S-O-A-P dan fingerprint SHA-256; bukan RME resmi atau tanda tangan digital.
        """
        allergies_str = ", ".join(record.subjective.allergies) if record.subjective.allergies else "Belum tercatat"
        chronic_str = ", ".join(record.subjective.chronic_conditions) if record.subjective.chronic_conditions else "Belum tercatat"

        # Badge Urgensi
        urgency_colors = {"green": "#10b981", "yellow": "#f59e0b", "red": "#ef4444"}
        urgency_labels = {
            "green": "HIJAU (Non-Kritis)",
            "yellow": "KUNING (Prioritas Faskes)",
            "red": "MERAH (KEDARURATAN MEDIS / IGD 119)",
        }
        urgency = record.assessment.triage_urgency
        urgency_color = urgency_colors.get(urgency, "#64748b")
        urgency_label = urgency_labels.get(urgency, "BELUM DINILAI")

        # Lab Findings Table Rows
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

        # Skin & Wound Findings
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

        wound_section = ""
        if record.objective.wound_findings:
            wf = record.objective.wound_findings
            infection_signs = wf.get("infection_signs")
            inf_alert = (
                "<span style='color: #ef4444; font-weight: bold;'>Model melihat kemungkinan tanda infeksi; perlu penilaian tenaga kesehatan</span>"
                if infection_signs is True else
                "<span style='color: #64748b;'>Model tidak melihat tanda pada foto; infeksi tidak dapat disingkirkan lewat foto</span>"
                if infection_signs is False else
                "<span style='color: #64748b;'>Status infeksi belum tercatat</span>"
            )
            raw_phase = wf.get("healing_phase")
            raw_days = wf.get("estimated_days")
            healing_phase = (
                "Belum dapat dinilai dari foto"
                if raw_phase is None or str(raw_phase).strip().casefold() in {"", "belum dinilai", "belum tercatat"}
                else raw_phase
            )
            estimated_days = (
                "Belum diketahui"
                if raw_days is None or str(raw_days).strip().casefold() in {
                    "", "belum diperkirakan", "belum diketahui", "belum tercatat"
                }
                else raw_days
            )
            tetanus_risk = wf.get("tetanus_risk")
            tetanus_text = (
                "Perlu penilaian tenaga kesehatan berdasarkan riwayat imunisasi dan kondisi luka"
                if tetanus_risk is True else
                "Tidak ditandai pada skrining foto; risiko tetanus tidak dapat disingkirkan dari foto"
                if tetanus_risk is False else
                "Belum tercatat"
            )
            emergency_level = wf.get("emergency_level")
            emergency_text = (
                {"green": "Temuan foto tidak menunjukkan tanda prioritas lebih tinggi",
                 "yellow": "Perlu penilaian tenaga kesehatan",
                 "red": "Cari pertolongan darurat segera"}.get(emergency_level, "Belum dinilai")
            )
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

        # Prescribed Medications
        med_items = ""
        if record.plan.prescribed_medications:
            for med in record.plan.prescribed_medications:
                badge_bg = "#dcfce7" if med.get("drug_class") in ("Bebas", "Bebas Terbatas") else "#fee2e2"
                badge_fg = "#15803d" if med.get("drug_class") in ("Bebas", "Bebas Terbatas") else "#b91c1c"
                rx_notice = "<span style='color: #b91c1c; font-weight: bold;'> (Wajib Resep Dokter)</span>" if med.get("is_prescription") else ""
                med_items += f"""
                <li style="margin-bottom: 6px;">
                    <strong>{html.escape(str(med.get('generic_name', '')))}</strong>
                    <span style="background: {badge_bg}; color: {badge_fg}; font-size: 11px; padding: 2px 6px; border-radius: 4px; margin-left: 4px;">Gol. {html.escape(str(med.get('drug_class', 'Bebas')))}</span>
                    {rx_notice}
                    <div style="font-size: 12px; color: #475569;">Dosis: {html.escape(str(med.get('dosage', 'Sesuai indikasi kemasan')))}</div>
                </li>
                """
        else:
            med_items = "<li style='color: #64748b; font-style: italic;'>Belum ada rekomendasi obat yang tercatat.</li>"

        # First Aid
        first_aid_items = "".join([f"<li>{html.escape(step)}</li>" for step in record.plan.first_aid_and_care]) or "<li>Belum ada instruksi perawatan yang tercatat.</li>"

        # Referral Facility Card
        faskes_card = ""
        if record.plan.referral_facility:
            rf = record.plan.referral_facility
            referral_phone = rf.get("phone") or "Belum tersedia"
            referral_source = rf.get("source") or "Sumber belum tercatat"
            emergency_label = (
                "IGD terverifikasi Kemenkes"
                if rf.get("is_emergency_room") is True
                else "Status IGD belum terverifikasi"
            )
            faskes_card = f"""
            <div style="background: #eff6ff; border: 1px solid #bfdbfe; padding: 12px 16px; border-radius: 6px; margin-top: 10px;">
                <div style="font-weight: bold; color: #1e3a8a; font-size: 15px;">🏥 {html.escape(str(rf.get('facility_name', '')))}</div>
                <div style="font-size: 13px; color: #334155; margin-top: 2px;">{html.escape(str(rf.get('address', '')))}</div>
                <div style="font-size: 12px; color: #1e40af; margin-top: 4px;">
                    📞 Telepon faskes: {html.escape(str(referral_phone))} | 📍 Jarak: {rf.get('distance_km', '0.0')} km
                </div>
                <div style="font-size: 12px; color: #475569; margin-top: 4px;">
                    {html.escape(emergency_label)} · Sumber: {html.escape(str(referral_source))}
                </div>
                <div style="margin-top: 8px;">
                    <a href="{html.escape(str(rf.get('google_maps_url', '#')))}" style="background: #2563eb; color: #ffffff; text-decoration: none; padding: 5px 10px; border-radius: 4px; font-size: 12px; font-weight: bold; display: inline-block;">Buka Rute Google Maps</a>
                </div>
            </div>
            """

        html_content = f"""<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Resume Medis RME & Surat Rujukan - {record.record_number}</title>
    <style>
        body {{
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: #1e293b;
            line-height: 1.5;
            background-color: #f1f5f9;
            margin: 0;
            padding: 24px;
        }}
        .document-container {{
            max-width: 800px;
            margin: 0 auto;
            background: #ffffff;
            padding: 36px 44px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.08);
            border: 1px solid #cbd5e1;
        }}
        .header {{
            border-bottom: 2px solid #0284c7;
            padding-bottom: 16px;
            margin-bottom: 20px;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }}
        .header-title {{
            font-size: 20px;
            font-weight: 800;
            color: #0369a1;
            letter-spacing: -0.5px;
        }}
        .header-subtitle {{
            font-size: 12px;
            color: #64748b;
            margin-top: 2px;
        }}
        .meta-box {{
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            padding: 12px 16px;
            border-radius: 6px;
            margin-bottom: 20px;
            font-size: 13px;
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px;
        }}
        .section-soap {{
            margin-bottom: 20px;
        }}
        .soap-title {{
            font-size: 14px;
            font-weight: bold;
            color: #0f172a;
            background: #e2e8f0;
            padding: 6px 12px;
            border-radius: 4px;
            margin-bottom: 8px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }}
        .footer {{
            border-top: 1px solid #e2e8f0;
            padding-top: 16px;
            margin-top: 28px;
            font-size: 11px;
            color: #64748b;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }}
        @media print {{
            body {{ background: transparent; padding: 0; }}
            .document-container {{ box-shadow: none; border: none; padding: 0; width: 100%; }}
            .no-print {{ display: none; }}
        }}
    </style>
</head>
<body>
    <div class="document-container">
        <!-- HEADER KOP SURAT MEDIS -->
        <div class="header">
            <div>
                <div class="header-title">HEALTY / MEDICORE AI — PRATINJAU</div>
                <div class="header-subtitle">Ringkasan klinis otomatis — bukan RME resmi atau surat rujukan</div>
            </div>
            <div style="text-align: right;">
                <div style="font-weight: bold; font-family: monospace; font-size: 14px; color: #0284c7;">{record.record_number}</div>
                <div style="font-size: 11px; color: #64748b;">{record.created_at}</div>
            </div>
        </div>

        <!-- IDENTITAS PASIEN -->
        <div class="meta-box">
            <div><strong>Nama Pasien:</strong> {html.escape(record.patient_name)}</div>
            <div><strong>NIK (Privasi Terjaga):</strong> {html.escape(record.patient_nik_masked)}</div>
            <div><strong>Usia / Gender:</strong> {record.patient_age or '-'} Tahun / {html.escape(record.patient_gender or '-').capitalize()}</div>
            <div><strong>Status Triase:</strong> <span style="font-weight: bold; color: {urgency_color};">{urgency_label}</span></div>
        </div>

        <!-- RINGKASAN TERPADU & LINIMASA ENTRI (jika ada) -->
        {"".join([
            f'<div class="section-soap"><div class="soap-title">Ringkasan Klinis Terpadu (v{getattr(record, "version", 1)})</div>'
            f'<div style="padding: 0 4px; font-size: 13.5px;"><p>{html.escape(record.unified_summary)}</p></div></div>'
        ]) if getattr(record, "unified_summary", "") else ""}

        <!-- [S] SUBJECTIVE -->
        <div class="section-soap">
            <div class="soap-title">[S] Subjective (Anamnesis & Keluhan Pasien)</div>
            <div style="padding: 0 4px; font-size: 13.5px;">
                <p><strong>Keluhan Utama:</strong> {html.escape(record.subjective.chief_complaint)}</p>
                <p><strong>Riwayat Penyakit Sekarang:</strong> {html.escape(record.subjective.history_of_present_illness)}</p>
                <p><strong>Riwayat Alergi:</strong> <span style="color: #b91c1c; font-weight: 500;">{html.escape(allergies_str)}</span></p>
                <p><strong>Penyakit Penyerta (Komorbid):</strong> {html.escape(chronic_str)}</p>
                <p><strong>Obat Rutin:</strong> {html.escape(", ".join(getattr(record, "regular_medications", []) or []) or "Belum tercatat")}</p>
            </div>
        </div>

        <!-- [O] OBJECTIVE -->
        <div class="section-soap">
            <div class="soap-title">[O] Objective (Hasil Pemeriksaan Terukur & Visual)</div>
            <div style="padding: 0 4px; font-size: 13.5px;">
                {derma_section}
                {wound_section}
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
        </div>

        <!-- [A] ASSESSMENT -->
        <div class="section-soap">
            <div class="soap-title">[A] Assessment (Sintesis Klinis & Diagnosis Banding)</div>
            <div style="padding: 0 4px; font-size: 13.5px;">
                <p><strong>Diagnosis Utama (ICD-10):</strong> <span style="font-weight: bold; color: #0f172a;">{html.escape(record.assessment.primary_diagnosis.get('name', 'Evaluasi Klinis'))} (Kode: {html.escape(record.assessment.primary_diagnosis.get('icd10', 'R69'))})</span></p>
                <p><strong>Rangkuman Klinis:</strong> {html.escape(record.assessment.clinical_summary)}</p>
                <div style="font-size: 12px; color: #0284c7; margin-top: 4px;">
                    <strong>Landasan Klinis Kemenkes:</strong> {", ".join([html.escape(g) for g in record.assessment.cited_guidelines]) or "KMK No. HK.01.07/MENKES/1186/2022"}
                </div>
            </div>
        </div>

        <!-- [P] PLAN -->
        <div class="section-soap">
            <div class="soap-title">[P] Plan (Tata Laksana, Obat BPOM & Faskes Rujukan)</div>
            <div style="padding: 0 4px; font-size: 13.5px;">
                <div style="font-weight: 600; margin-bottom: 4px;">Rekomendasi Farmakoterapi:</div>
                <ul style="margin-top: 0; padding-left: 20px;">
                    {med_items}
                </ul>
                <div style="font-weight: 600; margin-top: 10px; margin-bottom: 4px;">Pertolongan Pertama / Perawatan Mandiri:</div>
                <ul style="margin-top: 0; padding-left: 20px;">
                    {first_aid_items}
                </ul>
                {faskes_card}
            </div>
        </div>

        <!-- Local integrity fingerprint; no online verification endpoint is implemented. -->
        <div class="footer">
            <div style="max-width: 580px;">
                <div><strong>Fingerprint SHA-256 lokal (bukan tanda tangan digital):</strong> <code style="background: #f1f5f9; padding: 2px 4px; border-radius: 3px;">{record.integrity_hash_sha256}</code></div>
                <div style="margin-top: 4px; font-size: 10px; color: #94a3b8;">
                    {html.escape(record.legal_disclaimer)}
                </div>
            </div>
            <div style="text-align: center; max-width: 140px; font-size: 10px; color: #64748b;">Belum ada tanda tangan atau verifikasi daring</div>
        </div>
    </div>
</body>
</html>
"""
        return html_content
