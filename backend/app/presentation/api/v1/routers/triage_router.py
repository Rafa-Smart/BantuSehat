from fastapi import APIRouter, Depends, status
from app.application.dtos.triage_dtos import TriageEvaluationInput
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.presentation.api.v1.schemas.triage_schemas import TriageRequest, TriageResponse
from app.presentation.dependencies import get_triage_use_case

router = APIRouter(prefix="/triage", tags=["Clinical Triage"])

@router.post("/evaluate", response_model=TriageResponse, status_code=status.HTTP_200_OK)
async def evaluate_symptoms(
    payload: TriageRequest,
    use_case: EvaluateTriageUseCase = Depends(get_triage_use_case)
):
    """
    Thin Controller (<40 baris):
    Hanya menerima DTO, mendelegasikan ke UseCase, dan memformat respon HTTP.
    """
    inp = TriageEvaluationInput(
        user_id=payload.user_id,
        chief_complaint=payload.chief_complaint,
        duration_days=payload.duration_days,
        pain_scale=payload.pain_scale,
        additional_symptoms=payload.additional_symptoms
    )
    result = await use_case.execute(inp)
    return TriageResponse(
        chief_complaint=result.chief_complaint,
        urgency=result.urgency.value,
        is_emergency=result.is_emergency,
        emergency_instruction=result.emergency_instruction,
        cited_guidelines=result.cited_guidelines,
        recommended_action=result.recommended_action,
        session_id=result.session_id
    )
