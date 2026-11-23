from typing import List
from fastapi import APIRouter, HTTPException, status
from app.application.usecases.screening.screening_engine import ScreeningEngine
from app.presentation.api.v1.schemas.screening_schemas import (
    EvaluateScreeningRequest,
    EvaluateScreeningResponse,
    NextQuestionRequest,
    NextQuestionResponse,
    ScreeningModuleSummary,
)

router = APIRouter(prefix="/screening", tags=["Pusat Deteksi Dini"])
engine = ScreeningEngine()


@router.get("/modules", response_model=List[ScreeningModuleSummary])
async def list_screening_modules():
    return engine.list_modules()


@router.post("/{module_id}/next", response_model=NextQuestionResponse)
async def get_next_screening_question(module_id: str, payload: NextQuestionRequest):
    try:
        next_q = engine.next_question(module_id, payload.answers)
        return NextQuestionResponse(
            module_id=module_id,
            next_question=next_q,
            is_completed=next_q is None,
        )
    except KeyError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Modul skrining tidak ditemukan.")


@router.post("/{module_id}/evaluate", response_model=EvaluateScreeningResponse)
async def evaluate_screening_session(module_id: str, payload: EvaluateScreeningRequest):
    try:
        result = engine.evaluate_screening(module_id, payload.answers)
        return EvaluateScreeningResponse(**result)
    except KeyError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Modul skrining tidak ditemukan.")
