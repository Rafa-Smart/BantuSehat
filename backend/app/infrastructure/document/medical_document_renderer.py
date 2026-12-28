from app.domain.entities.soap_record import SoapMedicalRecord
from app.domain.repositories.base_medical_document_renderer import BaseMedicalDocumentRenderer
from app.infrastructure.document.soap_html.assessment import render_assessment
from app.infrastructure.document.soap_html.footer import render_footer
from app.infrastructure.document.soap_html.header import (
    render_head,
    render_header,
    render_patient_box,
    render_unified_summary,
)
from app.infrastructure.document.soap_html.objective import render_objective
from app.infrastructure.document.soap_html.plan import render_plan
from app.infrastructure.document.soap_html.subjective import render_subjective
from app.infrastructure.document.soap_html.timeline import render_timeline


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
        return f"""{render_head(record)}
<body>
    <div class="document-container">
        {render_header(record)}
        <div class="doc-body">
        {render_patient_box(record)}

        {render_unified_summary(record)}

        {render_timeline(record)}

        {render_subjective(record)}

        {render_objective(record)}

        {render_assessment(record)}

        {render_plan(record)}

        {render_footer(record)}
        </div>
    </div>
</body>
</html>
"""
