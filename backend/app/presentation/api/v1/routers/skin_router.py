from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from app.application.dtos.skin_dtos import SkinScanInput
from app.application.use_cases.analyze_skin_lesion import AnalyzeSkinLesionUseCase
from app.presentation.api.v1.schemas.skin_schemas import SkinScanResponse, ABCDEAssessmentSchema
from app.presentation.api.v1.schemas.chat_schemas import CitationSchema
from app.presentation.dependencies import get_analyze_skin_lesion_use_case

router = APIRouter(prefix="/skin", tags=["DermaScan & Skin Cancer Screening"])

@router.post("/analyze", response_model=SkinScanResponse, status_code=status.HTTP_200_OK)
async def analyze_skin_lesion(
    file: UploadFile = File(..., description="Foto lesi kulit (JPEG/PNG)"),
    user_id: str = Form(..., description="UUID pengguna"),
    consultation_id: Optional[str] = Form(None),
    patient_notes: Optional[str] = Form(None),
    use_case: AnalyzeSkinLesionUseCase = Depends(get_analyze_skin_lesion_use_case)
):
    """Menganalisis lesi kulit dengan evaluasi ABCDE dan Explainable AI (Grad-CAM)."""
    try:
        image_bytes = await file.read()
        inp = SkinScanInput(
            user_id=user_id,
            image_bytes=image_bytes,
            consultation_id=consultation_id,
            patient_notes=patient_notes
        )
        res = await use_case.execute(inp)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))

    return SkinScanResponse(
        record_id=res.record_id,
        user_id=res.user_id,
        predicted_class=res.predicted_class,
        confidence=res.confidence,
        risk_level=res.risk_level.value,
        abcde=ABCDEAssessmentSchema(**res.abcde.__dict__),
        gradcam_base64=res.gradcam_base64,
        kemenkes_triage_guideline=res.kemenkes_triage_guideline,
        medical_disclaimer=res.medical_disclaimer,
        citations=[
            CitationSchema(
                source_title=c.source_title,
                source_chapter=c.source_chapter or "",
                page_number=c.page_number,
                source_url=c.source_url or ""
            ) for c in res.citations
        ]
    )
