"""[S] Subjective section of the SOAP HTML: sama dengan kartu Keluhan di halaman Catatan."""

from app.domain.entities.soap_record import SoapMedicalRecord
from app.infrastructure.document.soap_html.common import esc, fact_grid

KIND_LABEL = {
    "interview": "Dari wawancara AI", "detection": "Dari deteksi dini", "scan": "Dari pindai",
    "mixed": "Dari beberapa sumber", "manual": "Ditulis sendiri",
}


def _pain_text(scale) -> str:
    if scale is None:
        return "Belum tercatat"
    band = "ringan" if scale <= 3 else "sedang" if scale <= 6 else "berat"
    return f"{scale}/10 ({band})"


def _qa_block(record: SoapMedicalRecord) -> str:
    if not record.subjective.qa:
        return ""
    rows = "".join(
        f'<li><div class="qa-q">{esc(i["question"])}</div><div class="qa-a">{esc(i.get("answer") or "Tidak dijawab")}</div></li>'
        for i in record.subjective.qa
    )
    return f'<div class="sub-label">Pertanyaan dan jawaban ({len(record.subjective.qa)})</div><ol class="qa">{rows}</ol>'


def render_subjective(record: SoapMedicalRecord) -> str:
    sub = record.subjective
    kind = KIND_LABEL.get(sub.source_kind or "")
    kind_html = f'<p><span class="chip chip-gray">{kind}</span></p>' if kind else ""
    pending = '<p class="note">Keluhan belum diisi pasien (opsional).</p>' if sub.complaint_pending else ""
    facts = fact_grid([
        {"label": "Tingkat nyeri", "value": _pain_text(sub.pain_scale)},
        {"label": "Sudah berapa lama", "value": sub.onset_duration or "Belum tercatat"},
        {"label": "Riwayat alergi", "value": ", ".join(sub.allergies) or "Belum tercatat"},
        {"label": "Penyakit penyerta (komorbid)", "value": ", ".join(sub.chronic_conditions) or "Belum tercatat"},
        {"label": "Obat rutin", "value": ", ".join(getattr(record, "regular_medications", []) or []) or "Belum tercatat"},
    ])
    return f"""<!-- [S] SUBJECTIVE -->
        <div class="section-soap">
            <div class="soap-title">[S] Subjective (Anamnesis & Keluhan Pasien)</div>
            <div class="soap-body">
                {kind_html}
                <p><strong>Keluhan Utama:</strong> {esc(sub.chief_complaint or "Belum tercatat")}</p>
                {pending}
                <p><strong>Riwayat Penyakit Sekarang:</strong> {esc(sub.history_of_present_illness or "Belum tercatat")}</p>
                {facts}
                {_qa_block(record)}
            </div>
        </div>"""
