import json
import logging
from dataclasses import replace
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse

from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.ip_rate_limiting import ip_rate_limit
from app.application.dtos.chat_dtos import ChatClarificationAnswer, ClinicalChatInput
from app.application.dtos.triage_dtos import TriageEvaluationInput
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.application.use_cases.load_latest_clinical_chat_history import LoadLatestClinicalChatHistoryUseCase
from app.composition.clinical import get_personal_data_loader
from app.core.errors import ThirdPartyServiceError
from app.domain.services.personal_data_intent import detect_personal_topics
from app.domain.entities.clinical_sources import OFFICIAL_CLINICAL_SOURCES
from app.presentation.api.v1.schemas.chat_schemas import (
    ChatHistoryResponse,
    ChatConversationListResponse,
    ChatRequest,
    ChatResponse,
    OfficialSourcesResponse,
    ThinkingStepSchema,
)
from app.presentation.api.v1.schemas.triage_schemas import TriageRequest, TriageResponse
from app.presentation.dependencies import (
    get_clinical_chat_use_case,
    get_load_latest_clinical_chat_history_use_case,
    get_triage_use_case,
)
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.patient_security import (
    authorize_patient,
    get_current_user_id,
    get_patient_access,
)

router = APIRouter(prefix="/triage", tags=["Clinical Triage & Chatbot"])
logger = logging.getLogger(__name__)


def _build_chat_input(payload: ChatRequest, authenticated_user: str) -> ClinicalChatInput:
    return ClinicalChatInput(
        user_id=authenticated_user,
        message=payload.message,
        consultation_id=payload.consultation_id,
        duration_days=payload.duration_days,
        pain_scale=payload.pain_scale,
        screening_context=(
            payload.screening_context.to_dto() if payload.screening_context else None
        ),
        soap_record_id=payload.soap_record_id,
        soap_group_ids=payload.soap_group_ids,
        soap_record_ids=payload.soap_record_ids,
        result_sources=payload.result_sources.to_dto() if payload.result_sources else None,
        mode=payload.mode,
        deepen_round=payload.deepen_round,
        include_profile=payload.include_profile,
        clarification_answers=[
            ChatClarificationAnswer(
                question_id=item.question_id.strip(),
                question=item.question.strip() if item.question else None,
                answer=item.answer.strip(),
            )
            for item in payload.clarification_answers
        ],
    )


async def _attach_personal_data(inp: ClinicalChatInput) -> ClinicalChatInput:
    """Bila pesan meminta data pribadi (siapa saya, pengingat, SOAP, hasil tes), baca dari akun pengguna."""
    if not detect_personal_topics(inp.message):
        return inp
    try:
        text = await get_personal_data_loader().execute(inp.user_id, inp.message)
    except Exception as exc:  # noqa: BLE001 - chat tetap jalan tanpa data pribadi
        logger.warning("Data pribadi untuk chat gagal dimuat (%s).", type(exc).__name__)
        return inp
    return replace(inp, personal_data=text)


@router.post(
    "/evaluate",
    response_model=TriageResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("triage_evaluate", per_minute=20, per_hour=100)),
    ],
)
async def evaluate_symptoms(
    payload: TriageRequest,
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: EvaluateTriageUseCase = Depends(get_triage_use_case),
):
    """Evaluasi triase klinis deterministik sebelum LLM (<40 baris)."""
    await authorize_patient(access, authenticated_user, payload.user_id, payload.consultation_id)
    inp = TriageEvaluationInput(
        user_id=authenticated_user,
        chief_complaint=payload.chief_complaint,
        duration_days=payload.duration_days,
        pain_scale=payload.pain_scale,
        additional_symptoms=payload.additional_symptoms,
        consultation_id=payload.consultation_id,
    )
    result = await use_case.execute(inp)
    return TriageResponse(
        chief_complaint=result.chief_complaint,
        urgency=result.urgency.value,
        is_emergency=result.is_emergency,
        emergency_instruction=result.emergency_instruction,
        cited_guidelines=result.cited_guidelines,
        recommended_action=result.recommended_action,
        session_id=result.session_id,
    )


@router.post(
    "/chat",
    response_model=ChatResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("clinical_chat", per_minute=12, per_hour=120)),
    ],
)
async def clinical_chat(
    payload: ChatRequest,
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: ConductClinicalChatUseCase = Depends(get_clinical_chat_use_case),
):
    """Wawancara klinis RAG KMK 1186/2022 dengan sitasi transparan (<40 baris)."""
    await authorize_patient(access, authenticated_user, payload.user_id, payload.consultation_id)
    inp = await _attach_personal_data(_build_chat_input(payload, authenticated_user))
    try:
        output = await use_case.execute(inp)
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ThirdPartyServiceError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    return ChatResponse.from_output(output)


async def _ndjson_chat_stream(
    use_case: ConductClinicalChatUseCase,
    inp: ClinicalChatInput,
):
    try:
        async for event in use_case.execute_stream(inp):
            if event["type"] == "step":
                step = event["step"]
                line = {
                    "type": "step",
                    "step": ThinkingStepSchema(
                        id=step.id,
                        label=step.label,
                        status=step.status,
                        detail=step.detail,
                    ).model_dump(),
                }
                yield json.dumps(line, ensure_ascii=False) + "\n"
            elif event["type"] == "final":
                line = {
                    "type": "final",
                    "data": ChatResponse.from_output(event["output"]).model_dump(),
                }
                yield json.dumps(line, ensure_ascii=False) + "\n"
    except (ValueError, PermissionError) as exc:
        yield json.dumps({"type": "error", "detail": str(exc)}, ensure_ascii=False) + "\n"
    except Exception as exc:
        logger.error("Chat streaming gagal (%s).", type(exc).__name__)
        yield json.dumps(
            {"type": "error", "detail": "Layanan AI sementara tidak tersedia."},
            ensure_ascii=False,
        ) + "\n"


@router.post(
    "/chat/stream",
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("clinical_chat", per_minute=12, per_hour=120)),
    ],
)
async def clinical_chat_stream(
    payload: ChatRequest,
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: ConductClinicalChatUseCase = Depends(get_clinical_chat_use_case),
):
    """Streaming NDJSON langkah berpikir bertahap + respons akhir wawancara klinis (<20 baris)."""
    await authorize_patient(access, authenticated_user, payload.user_id, payload.consultation_id)
    inp = await _attach_personal_data(_build_chat_input(payload, authenticated_user))
    return StreamingResponse(
        _ndjson_chat_stream(use_case, inp),
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get(
    "/chat/history/latest",
    response_model=ChatHistoryResponse,
    dependencies=[Depends(require_patient_consent)],
)
async def latest_clinical_chat_history(
    authenticated_user: str = Depends(get_current_user_id),
    use_case: LoadLatestClinicalChatHistoryUseCase = Depends(
        get_load_latest_clinical_chat_history_use_case
    ),
):
    """Memulihkan percakapan terbaru hanya untuk pemilik token login."""
    try:
        history = await use_case.execute(authenticated_user)
    except ThirdPartyServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Riwayat percakapan belum dapat dimuat saat ini.",
        ) from exc
    return ChatHistoryResponse.from_history(history)


@router.get(
    "/chat/history",
    response_model=ChatConversationListResponse,
    dependencies=[Depends(require_patient_consent)],
)
async def clinical_chat_history_list(
    authenticated_user: str = Depends(get_current_user_id),
    use_case: LoadLatestClinicalChatHistoryUseCase = Depends(
        get_load_latest_clinical_chat_history_use_case
    ),
):
    try:
        conversations = await use_case.list_conversations(authenticated_user)
    except ThirdPartyServiceError as exc:
        raise HTTPException(status_code=503, detail="Riwayat percakapan belum dapat dimuat saat ini.") from exc
    return ChatConversationListResponse(conversations=conversations)


@router.get(
    "/chat/history/{consultation_id}",
    response_model=ChatHistoryResponse,
    dependencies=[Depends(require_patient_consent)],
)
async def clinical_chat_history_by_id(
    consultation_id: str,
    authenticated_user: str = Depends(get_current_user_id),
    use_case: LoadLatestClinicalChatHistoryUseCase = Depends(
        get_load_latest_clinical_chat_history_use_case
    ),
):
    try:
        history = await use_case.execute(authenticated_user, consultation_id)
    except ThirdPartyServiceError as exc:
        raise HTTPException(status_code=503, detail="Riwayat percakapan belum dapat dimuat saat ini.") from exc
    if history is None:
        raise HTTPException(status_code=404, detail="Percakapan tidak ditemukan.")
    return ChatHistoryResponse.from_history(history)


@router.get(
    "/guidelines/sources",
    response_model=OfficialSourcesResponse,
    dependencies=[Depends(ip_rate_limit("guideline_sources", per_minute=120))],
)
async def get_official_sources():
    """Daftar tautan repositori dokumen resmi Kemenkes RI & WHO."""
    return OfficialSourcesResponse.from_sources(OFFICIAL_CLINICAL_SOURCES)
