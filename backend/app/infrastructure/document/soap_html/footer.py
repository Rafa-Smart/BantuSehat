"""Integrity fingerprint footer of the SOAP HTML."""

import html

from app.domain.entities.soap_record import SoapMedicalRecord


def render_footer(record: SoapMedicalRecord) -> str:
    return f"""<!-- Local integrity fingerprint; no online verification endpoint is implemented. -->
        <div class="footer">
            <div style="max-width: 580px;">
                <div><strong>Fingerprint SHA-256 lokal (bukan tanda tangan digital):</strong> <code>{record.integrity_hash_sha256}</code></div>
                <div class="note">{html.escape(record.legal_disclaimer)}</div>
            </div>
            <div style="max-width: 150px;">Belum ada tanda tangan atau verifikasi daring</div>
        </div>"""
