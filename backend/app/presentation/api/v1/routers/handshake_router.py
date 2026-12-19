from fastapi import APIRouter, Depends, HTTPException, Request, status
from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.ip_rate_limiting import ip_rate_limit
from app.core.errors import ThirdPartyServiceError
from app.presentation.patient_security import get_current_user_id
from app.presentation.patient_consent_security import require_patient_consent
from app.application.dtos.handshake_dtos import (
    ClaimHandshakeDTO,
    CompleteHandshakeDTO,
    CreateHandshakeDTO,
)
from app.application.use_cases.create_doctor_handshake_session import CreateDoctorHandshakeSessionUseCase
from app.application.use_cases.claim_doctor_handshake_session import ClaimDoctorHandshakeSessionUseCase
from app.application.use_cases.complete_doctor_handshake_session import CompleteDoctorHandshakeSessionUseCase
from app.application.use_cases.get_doctor_handshake_status import GetDoctorHandshakeStatusUseCase
from app.presentation.dependencies import (
    get_claim_doctor_handshake_use_case,
    get_complete_doctor_handshake_use_case,
    get_create_doctor_handshake_use_case,
    get_doctor_handshake_status_use_case,
)
from app.presentation.api.v1.schemas.handshake_schemas import (
    ClaimHandshakeRequest,
    ClaimHandshakeResponse,
    CompleteHandshakeRequest,
    CompleteHandshakeResponse,
    CreateHandshakeRequest,
    CreateHandshakeResponse,
    HandshakeStatusResponse,
)

router = APIRouter(prefix="/handshake", tags=["Doctor Handshake & Dual-View RME"])


@router.post(
    "/create",
    response_model=CreateHandshakeResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("handshake_create", per_minute=10, per_hour=60)),
    ],
)
async def create_handshake_session(
    payload: CreateHandshakeRequest,
    authenticated_user: str = Depends(get_current_user_id),
    use_case: CreateDoctorHandshakeSessionUseCase = Depends(get_create_doctor_handshake_use_case),
):
    """Membuat sesi handshake baru (QR + PIN 4-digit) untuk ditunjukkan ke dokter."""
    dto = CreateHandshakeDTO(patient_id=authenticated_user, soap_bundle=payload.soap_bundle)
    try:
        res = await use_case.execute(dto)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from None
    except ThirdPartyServiceError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    return CreateHandshakeResponse(
        handshake_id=res.handshake_id,
        pin=res.pin,
        qr_payload=res.qr_payload,
        web_review_url=res.web_review_url,
        expires_at=res.expires_at,
    )


@router.post(
    "/claim",
    response_model=ClaimHandshakeResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(ip_rate_limit("handshake_claim", per_minute=20, per_hour=200))],
)
async def claim_handshake_session(
    payload: ClaimHandshakeRequest,
    request: Request,
    use_case: ClaimDoctorHandshakeSessionUseCase = Depends(get_claim_doctor_handshake_use_case),
):
    """Klaim sesi pemeriksaan oleh dokter menggunakan PIN 4-digit tanpa login."""
    client_ip = request.client.host if request.client else "unknown"
    dto = ClaimHandshakeDTO(
        handshake_id=payload.handshake_id,
        pin=payload.pin,
        client_ip=client_ip,
    )
    try:
        res = await use_case.execute(dto)
    except ThirdPartyServiceError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as e:
        msg = str(e)
        if "Batas" in msg or "dibatalkan" in msg:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=msg) from None
        if "kedaluwarsa" in msg:
            raise HTTPException(status_code=status.HTTP_410_GONE, detail=msg) from None
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=msg) from None

    return ClaimHandshakeResponse(
        handshake_id=res.handshake_id,
        session_token=res.session_token,
        soap_bundle=res.soap_bundle,
        expires_at=res.expires_at,
    )


@router.post(
    "/complete",
    response_model=CompleteHandshakeResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(ip_rate_limit("handshake_complete", per_minute=30, per_hour=300))],
)
async def complete_handshake_session(
    payload: CompleteHandshakeRequest,
    use_case: CompleteDoctorHandshakeSessionUseCase = Depends(get_complete_doctor_handshake_use_case),
):
    """Dokter mengesahkan resep obat dan menyelesaikan sesi pemeriksaan."""
    meds = [m.model_dump() for m in payload.prescribed_medications] if payload.prescribed_medications else []
    dto = CompleteHandshakeDTO(
        handshake_id=payload.handshake_id,
        session_token=payload.session_token,
        prescribed_medications=meds,
        doctor_notes=payload.doctor_notes,
    )
    try:
        res = await use_case.execute(dto)
    except ThirdPartyServiceError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) from None

    return CompleteHandshakeResponse(
        handshake_id=res.handshake_id,
        status=res.status,
        completed_at=res.completed_at,
        prescribed_medications=payload.prescribed_medications,
    )


@router.get(
    "/status/{session_id}",
    response_model=HandshakeStatusResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(ip_rate_limit("handshake_status", per_minute=60, per_hour=1200))],
)
async def get_handshake_status(
    session_id: str,
    authenticated_user: str = Depends(get_current_user_id),
    use_case: GetDoctorHandshakeStatusUseCase = Depends(get_doctor_handshake_status_use_case),
):
    """Pasien pemilik sesi mengecek hasil handshake melalui polling."""
    try:
        res = await use_case.execute(session_id, authenticated_user)
    except ThirdPartyServiceError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e)) from None

    return HandshakeStatusResponse(
        handshake_id=res.handshake_id,
        status=res.status,
        is_expired=res.is_expired,
        prescribed_medications=res.prescribed_medications,
        doctor_notes=res.doctor_notes,
    )
