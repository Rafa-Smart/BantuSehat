from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.infrastructure.document.medical_document_renderer import MedicalDocumentRenderer
from app.application.dtos.soap_dtos import ExportSoapDocumentInput, ExportSoapDocumentOutput

class RenderSoapDocumentUseCase:
    """
    Use Case untuk merender dokumen rekam medis SOAP Permenkes No. 24/2022
    menjadi dokumen siap cetak berkop resmi (Print-Ready HTML / PDF).
    """

    def __init__(self, soap_repository: BaseSoapRepository):
        self.soap_repo = soap_repository

    async def execute(self, inp: ExportSoapDocumentInput) -> ExportSoapDocumentOutput:
        # Cari record dari repositori lokal
        local_records = getattr(self.soap_repo, "local_soap_records", {})
        record = local_records.get(inp.record_id)

        if not record:
            raise ValueError(f"Dokumen rekam medis dengan ID {inp.record_id} tidak ditemukan. Harap lakukan pratinjau terlebih dahulu.")

        html_content = MedicalDocumentRenderer.render_html_document(record)

        filename = f"Resume_Medis_{record.record_number}.html"
        return ExportSoapDocumentOutput(
            record_id=record.id,
            content=html_content,
            mime_type="text/html",
            filename=filename
        )
