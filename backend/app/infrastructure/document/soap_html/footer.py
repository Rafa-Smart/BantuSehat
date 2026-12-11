"""Integrity fingerprint footer of the SOAP HTML."""

import html

from app.domain.entities.soap_record import SoapMedicalRecord


def render_footer(record: SoapMedicalRecord) -> str:
    return f"""<!-- Local integrity fingerprint; no online verification endpoint is implemented. -->
        <div class="footer">
            <div style="max-width: 580px;">
                <div><strong>Fingerprint SHA-256 lokal (bukan tanda tangan digital):</strong> <code style="background: #f1f5f9; padding: 2px 4px; border-radius: 3px;">{record.integrity_hash_sha256}</code></div>
                <div style="margin-top: 4px; font-size: 10px; color: #94a3b8;">
                    {html.escape(record.legal_disclaimer)}
                </div>
            </div>
            <div style="text-align: center; max-width: 140px; font-size: 10px; color: #64748b;">Belum ada tanda tangan atau verifikasi daring</div>
        </div>"""
