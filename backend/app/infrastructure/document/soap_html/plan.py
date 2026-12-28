"""[P] Plan section of the SOAP HTML: medications, first aid and referral facility."""

import html

from app.domain.entities.soap_record import SoapMedicalRecord


def _medication_items(record: SoapMedicalRecord) -> str:
    med_items = ""
    if record.plan.prescribed_medications:
        for med in record.plan.prescribed_medications:
            badge = "chip-green" if med.get("drug_class") in ("Bebas", "Bebas Terbatas") else "chip-red"
            rx_notice = "<span class='danger'> (Wajib Resep Dokter)</span>" if med.get("is_prescription") else ""
            med_items += f"""
                <li>
                    <strong>{html.escape(str(med.get('generic_name', '')))}</strong>
                    <span class="chip {badge}">Gol. {html.escape(str(med.get('drug_class', 'Bebas')))}</span>
                    {rx_notice}
                    <div class="note">Dosis: {html.escape(str(med.get('dosage', 'Sesuai indikasi kemasan')))}</div>
                </li>
                """
    else:
        med_items = "<li class='note'>Belum ada rekomendasi obat yang tercatat.</li>"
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
            <div class="block block-facility">
                <div class="facility-name">🏥 {html.escape(str(rf.get('facility_name', '')))}</div>
                <div>{html.escape(str(rf.get('address', '')))}</div>
                <div class="note">
                    📞 Telepon faskes: {html.escape(str(referral_phone))} | 📍 Jarak: {rf.get('distance_km', '0.0')} km
                </div>
                <div class="note">
                    {html.escape(emergency_label)} · Sumber: {html.escape(str(referral_source))}
                </div>
                <div>
                    <a class="btn-link" href="{html.escape(str(rf.get('google_maps_url', '#')))}">Buka Rute Google Maps</a>
                </div>
            </div>
            """
    return faskes_card


def render_plan(record: SoapMedicalRecord) -> str:
    med_items = _medication_items(record)
    first_aid_items = "".join([f"<li>{html.escape(step)}</li>" for step in record.plan.first_aid_and_care]) or "<li>Belum ada instruksi perawatan yang tercatat.</li>"
    faskes_card = _faskes_card(record)
    doctor_notes = (record.plan.doctor_instructions or "").strip()
    instructions = (
        f'<div class="sub-label">Instruksi / Rekomendasi Rujukan</div><p>{html.escape(doctor_notes)}</p>' if doctor_notes else ""
    )
    return f"""<!-- [P] PLAN -->
        <div class="section-soap">
            <div class="soap-title">[P] Plan (Tata Laksana, Obat BPOM & Faskes Rujukan)</div>
            <div class="soap-body">
                <div class="sub-label">Rekomendasi Farmakoterapi:</div>
                <ul>
                    {med_items}
                </ul>
                <div class="sub-label">Pertolongan Pertama / Perawatan Mandiri:</div>
                <ul>
                    {first_aid_items}
                </ul>
                {instructions}
                {faskes_card}
            </div>
        </div>"""
