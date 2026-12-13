"""[P] Plan section of the SOAP HTML: medications, first aid and referral facility."""

import html

from app.domain.entities.soap_record import SoapMedicalRecord


def _medication_items(record: SoapMedicalRecord) -> str:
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
    return med_items


def _faskes_card(record: SoapMedicalRecord) -> str:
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
    return faskes_card


def render_plan(record: SoapMedicalRecord) -> str:
    med_items = _medication_items(record)
    first_aid_items = "".join([f"<li>{html.escape(step)}</li>" for step in record.plan.first_aid_and_care]) or "<li>Belum ada instruksi perawatan yang tercatat.</li>"
    faskes_card = _faskes_card(record)
    return f"""<!-- [P] PLAN -->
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
        </div>"""
