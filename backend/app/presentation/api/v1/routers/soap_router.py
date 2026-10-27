from fastapi import APIRouter, Depends, status
from app.application.dtos.soap_dtos import GenerateSoapInput, ExportSoapDocumentInput
from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase
from app.application.use_cases.render_soap_document import RenderSoapDocumentUseCase
from app.presentation.api.v1.schemas.soap_schemas import (
    SoapPreviewRequest, SoapPreviewResponse, SoapExportRequest, SoapExportResponse
)
from app.presentation.dependencies import (
    get_generate_soap_preview_use_case, get_render_soap_document_use_case
)

router = APIRouter(prefix="/soap", tags=["SOAP & RME Permenkes No. 24/2022"])

@router.post("/preview", response_model=SoapPreviewResponse, status_code=status.HTTP_200_OK)
async def preview_soap_record(
    req: SoapPreviewRequest,
    use_case: GenerateSoapPreviewUseCase = Depends(get_generate_soap_preview_use_case)
):
    inp = GenerateSoapInput(
        user_id=req.user_id, consultation_id=req.consultation_id,
        patient_latitude=req.patient_latitude, patient_longitude=req.patient_longitude
    )
    res = await use_case.execute(inp)
    return SoapPreviewResponse(**vars(res))

@router.post("/export", response_model=SoapExportResponse, status_code=status.HTTP_200_OK)
async def export_soap_document(
    req: SoapExportRequest,
    use_case: RenderSoapDocumentUseCase = Depends(get_render_soap_document_use_case)
):
    inp = ExportSoapDocumentInput(record_id=req.record_id, format=req.format)
    res = await use_case.execute(inp)
    return SoapExportResponse(**vars(res))
