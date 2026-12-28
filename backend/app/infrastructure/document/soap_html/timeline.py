"""Linimasa entri klinis di HTML SOAP: sama dengan linimasa yang tampil di halaman Catatan."""

import html

from app.domain.entities.soap_record import SoapEntry, SoapMedicalRecord
from app.domain.services.readable_codes import humanize_codes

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
    return f'<div class="timeline-entry"><div class="timeline-date">{html.escape(entry.created_at)}</div>{paragraphs}{plain}</div>'


def render_timeline(record: SoapMedicalRecord) -> str:
    entries = getattr(record, "entries", None) or []
    if not entries:
        return ""
    body = "".join(_entry_html(e) for e in entries)
    return f"""<!-- LINIMASA ENTRI -->
        <div class="section-soap"><div class="soap-title">Linimasa Catatan ({len(entries)} entri)</div>
        <div class="soap-body">{body}</div></div>"""
