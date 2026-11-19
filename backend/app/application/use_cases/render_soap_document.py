from app.core.errors import EntityNotFoundException
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.domain.repositories.base_medical_document_renderer import BaseMedicalDocumentRenderer
from app.application.dtos.soap_dtos import ExportSoapDocumentInput, ExportSoapDocumentOutput

class RenderSoapDocumentUseCase:
    """
    Use Case untuk merender dokumen rekam medis SOAP Permenkes No. 24/2022
    menjadi dokumen siap cetak berkop resmi (Print-Ready HTML / PDF).
    """

    def __init__(self, soap_repository: BaseSoapRepository, renderer: BaseMedicalDocumentRenderer):
        self.soap_repo = soap_repository
        self.renderer = renderer

    async def execute(self, inp: ExportSoapDocumentInput) -> ExportSoapDocumentOutput:
        if inp.format != "html":
            raise ValueError("Format ekspor SOAP yang tersedia adalah HTML.")

        # Ambil dari memory terlebih dahulu, lalu repository persisten setelah
        # restart worker. Implementasi repository menentukan sumber datanya.
        record = await self.soap_repo.get_soap_record(inp.record_id)
        if record is None:
            local_records = getattr(self.soap_repo, "local_soap_records", {})
            record = local_records.get(inp.record_id)

        if not record or record.user_id != inp.user_id:
            raise EntityNotFoundException("Dokumen rekam medis tidak tersedia.")

        html_content = self.renderer.render_html_document(record)

        filename = f"Resume_Medis_{record.record_number}.html"
        return ExportSoapDocumentOutput(
            record_id=record.id,
            content=html_content,
            mime_type="text/html",
            filename=filename
        )
