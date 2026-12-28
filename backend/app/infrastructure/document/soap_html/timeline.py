"""Linimasa entri klinis di HTML SOAP: sama dengan linimasa yang tampil di halaman Catatan."""

import html

from app.domain.entities.soap_record import SoapEntry, SoapMedicalRecord
from app.domain.services.readable_codes import humanize_codes
from app.infrastructure.document.soap_html.common import bullet_list

_PARTS = (
    ("S", "subjective_narrative"),
    ("O", "objective_narrative"),
    ("A", "assessment_narrative"),
    ("P", "plan_narrative"),
)


def _entry_html(entry: SoapEntry) -> str:
    paragraphs = "".join(
        f"<p><strong>[{letter}]</strong> {html.escape(humanize_codes(getattr(entry, attr)))}</p>"
        for letter, attr in _PARTS
        if getattr(entry, attr, "")
    )
    plain = (
        f'<p class="note">Ringkasan sederhana: {html.escape(humanize_codes(entry.plain_summary))}</p>'
        if entry.plain_summary else ""
    )
    ai = "Disusun tanpa AI" if entry.ai_status == "fallback" else "Ringkasan AI • Perlu konfirmasi dokter"
    warnings = (
        '<div class="sub-label">Catatan kelengkapan</div>' + bullet_list(entry.completeness_warnings)
        if entry.completeness_warnings else ""
    )
    return (
        f'<div class="timeline-entry"><div class="timeline-date">{html.escape(entry.created_at)} '
        f'<span class="chip chip-gray">{ai}</span></div>{paragraphs}{plain}{warnings}</div>'
    )


def render_timeline(record: SoapMedicalRecord) -> str:
    entries = getattr(record, "entries", None) or []
    if not entries:
        return ""
    body = "".join(_entry_html(e) for e in entries)
    return f"""<!-- LINIMASA ENTRI -->
        <div class="section-soap"><div class="soap-title">Linimasa Catatan ({len(entries)} entri)</div>
        <div class="soap-body">{body}</div></div>"""
