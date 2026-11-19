from app.presentation.patient_security import (
    get_current_user_id, get_patient_access, authorize_patient,
)
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
from fastapi import APIRouter, Depends, HTTPException, status
from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.dtos.triage_dtos import TriageEvaluationInput
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.presentation.api.v1.schemas.chat_schemas import (
    ChatRequest,
    ChatResponse,
    CitationSchema,
    ChatHistoryMessageSchema,
    ChatHistoryResponse,
    OfficialSourcesResponse,
    OfficialSourceSchema,
)
from app.presentation.api.v1.schemas.triage_schemas import TriageRequest, TriageResponse
from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.dependencies import (
    get_clinical_chat_use_case,
    get_load_latest_clinical_chat_history_use_case,
    get_triage_use_case,
)
from app.application.use_cases.load_latest_clinical_chat_history import LoadLatestClinicalChatHistoryUseCase
from app.core.errors import ThirdPartyServiceError
from urllib.parse import urlparse

router = APIRouter(prefix="/triage", tags=["Clinical Triage & Chatbot"])

@router.post(
    "/evaluate", response_model=TriageResponse, status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_patient_consent), Depends(patient_rate_limit("triage_evaluate", per_minute=20, per_hour=100))],
)
async def evaluate_symptoms(
    payload: TriageRequest,
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: EvaluateTriageUseCase = Depends(get_triage_use_case)
):
    """Evaluasi triase klinis deterministik sebelum LLM (<40 baris)."""
    await authorize_patient(
        access, authenticated_user, payload.user_id, payload.consultation_id
    )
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
        session_id=result.session_id
    )

@router.post(
    "/chat", response_model=ChatResponse, status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_patient_consent), Depends(patient_rate_limit("clinical_chat", per_minute=12, per_hour=120))],
)
async def clinical_chat(
    payload: ChatRequest,
    authenticated_user: str = Depends(get_current_user_id),
    access: AuthorizePatientAccessUseCase = Depends(get_patient_access),
    use_case: ConductClinicalChatUseCase = Depends(get_clinical_chat_use_case)
):
    """Wawancara klinis RAG KMK 1186/2022 dengan sitasi transparan (<40 baris)."""
    await authorize_patient(access, authenticated_user, payload.user_id, payload.consultation_id)
    inp = ClinicalChatInput(
        user_id=authenticated_user,
        message=payload.message,
        consultation_id=payload.consultation_id,
        duration_days=payload.duration_days,
        pain_scale=payload.pain_scale
    )
    try:
        output = await use_case.execute(inp)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ThirdPartyServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    citations = [
        CitationSchema(
            source_title=c.source_title,
            source_chapter=c.source_chapter,
            page_number=c.page_number,
            source_url=c.source_url
        )
        for c in output.citations
    ]
    return ChatResponse(
        consultation_id=output.consultation_id,
        reply=output.reply,
        urgency=output.urgency.value,
        is_emergency=output.is_emergency,
        emergency_instruction=output.emergency_instruction,
        citations=citations,
        conversation_persisted=output.conversation_persisted,
    )


@router.get(
    "/chat/history/latest", response_model=ChatHistoryResponse,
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
    if history is None:
        return ChatHistoryResponse()

    messages = []
    for message in history.messages:
        citations = []
        for raw in message.citation_metadata:
            try:
                citation = CitationSchema(**raw)
                parsed_url = urlparse(citation.source_url)
                host = (parsed_url.hostname or "").lower()
                allowed_host = any(
                    host == domain or host.endswith("." + domain)
                    for domain in ("kemkes.go.id", "pionas.pom.go.id", "who.int", "medlineplus.gov")
                )
                if parsed_url.scheme == "https" and allowed_host and not parsed_url.username and not parsed_url.password:
                    citations.append(citation)
            except (TypeError, ValueError):
                continue
        messages.append(
            ChatHistoryMessageSchema(
                id=message.id or "",
                sender=message.sender,
                message_text=message.message_text,
                created_at=message.created_at,
                citations=citations,
            )
        )
    return ChatHistoryResponse(
        consultation_id=history.consultation_id,
        urgency=history.status.urgency.value,
        is_emergency=history.status.is_emergency,
        emergency_instruction=history.status.emergency_instruction,
        messages=messages,
    )

@router.get("/guidelines/sources", response_model=OfficialSourcesResponse)
async def get_official_sources():
    """Daftar tautan repositori dokumen resmi Kemenkes RI & WHO."""
    return OfficialSourcesResponse(
        official_guidelines=[
            OfficialSourceSchema(
                title="KMK No. HK.01.07/MENKES/1186/2022",
                description="Panduan Praktik Klinis Bagi Dokter di Fasilitas Pelayanan Kesehatan Tingkat Pertama (FKTP)",
                authority="Kementerian Kesehatan Republik Indonesia",
                url="https://jdih.kemkes.go.id/peraturan/detail/kmk-1186-2022-panduan-praktik-klinis-dokter-fktp"
            ),
            OfficialSourceSchema(
                title="PNPK Kemenkes RI (Pedoman Nasional Pelayanan Kedokteran)",
                description="Standar tata laksana penyakit rujukan spesialistik: Stroke Akut, Tuberkulosis, Gagal Jantung, PGK",
                authority="Direktorat Jenderal Pelayanan Kesehatan Kemenkes RI",
                url="https://yankes.kemkes.go.id"
            ),
            OfficialSourceSchema(
                title="PIONAS BPOM RI (Pusat Informasi Obat Nasional)",
                description="Monografi resmi obat terdaftar BPOM: Dosis, Kontraindikasi, Peringatan Kehamilan, Interaksi Obat",
                authority="Badan Pengawas Obat dan Makanan Republik Indonesia",
                url="https://pionas.pom.go.id"
            ),
            OfficialSourceSchema(
                title="SATUSEHAT Kamus Farmasi & Alkes (KFA)",
                description="Master data obat, alkes, dan terminologi medis terstandarisasi Kemenkes RI",
                authority="Kementerian Kesehatan Republik Indonesia",
                url="https://satusehat.kemkes.go.id/kfa"
            ),
            OfficialSourceSchema(
                title="Formularium Nasional (Fornas) Kemenkes",
                description="Daftar obat terpilih yang wajib tersedia di faskes primer dan rujukan",
                authority="Kementerian Kesehatan Republik Indonesia",
                url="https://e-fornas.kemkes.go.id/"
            ),
            OfficialSourceSchema(
                title="WHO Guidelines (World Health Organization)",
                description="Panduan klinis eliminasi malaria ACT, MTBS pneumonia balita, dan pencegahan infeksi global",
                authority="World Health Organization (WHO)",
                url="https://www.who.int/publications"
            ),
            OfficialSourceSchema(
                title="NIH MedlinePlus Medical Encyclopedia",
                description="Ensiklopedia klinis publik komprehensif: Tiroid, Autoimun, Kesehatan Mental, Fatty Liver",
                authority="U.S. National Library of Medicine (NIH)",
                url="https://medlineplus.gov"
            ),
            OfficialSourceSchema(
                title="Sistem Penanggulangan Gawat Darurat Terpadu (SPGDT) 119",
                description="Layanan panggilan darurat medis ambulans dan pra-faskes nasional",
                authority="Kementerian Kesehatan Republik Indonesia",
                url="https://kemkes.go.id"
            )
        ]
    )
