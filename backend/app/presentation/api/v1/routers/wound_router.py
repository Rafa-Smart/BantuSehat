from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from app.application.dtos.wound_dtos import WoundScanInput
from app.application.use_cases.analyze_wound import AnalyzeWoundUseCase
from app.presentation.api.v1.schemas.wound_schemas import WoundScanResponse, FirstAidStepSchema
from app.presentation.api.v1.schemas.chat_schemas import CitationSchema
from app.presentation.dependencies import get_analyze_wound_use_case

router = APIRouter(prefix="/wound", tags=["WoundScan & First Aid Protocol"])

@router.post("/analyze", response_model=WoundScanResponse, status_code=status.HTTP_200_OK)
async def analyze_wound(
    file: UploadFile = File(..., description="Foto luka (JPEG/PNG)"),
    user_id: str = Form(..., description="UUID pengguna"),
    consultation_id: Optional[str] = Form(None),
    patient_notes: Optional[str] = Form(None),
    use_case: AnalyzeWoundUseCase = Depends(get_analyze_wound_use_case)
):
    """Menganalisis foto luka, mendeteksi infeksi & risiko tetanus, serta memberikan panduan first aid."""
    try:
        image_bytes = await file.read()
        inp = WoundScanInput(
            user_id=user_id,
            image_bytes=image_bytes,
            consultation_id=consultation_id,
            patient_notes=patient_notes
        )
        res = await use_case.execute(inp)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(e))

    return WoundScanResponse(
        record_id=res.record_id,
        user_id=res.user_id,
        wound_type=res.wound_type,
        healing_phase=res.healing_phase.value,
        estimated_healing_min_days=res.estimated_healing_min_days,
        estimated_healing_max_days=res.estimated_healing_max_days,
        infection_signs=res.infection_signs,
        tetanus_risk=res.tetanus_risk,
        emergency_level=res.emergency_level,
        clinical_summary=res.clinical_summary,
        first_aid_steps=[FirstAidStepSchema(**s.__dict__) for s in res.first_aid_steps],
        anti_myth_warnings=res.anti_myth_warnings,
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
