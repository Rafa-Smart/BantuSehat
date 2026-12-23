"""GET /me/bootstrap: gerbang aplikasi (peran, persetujuan, onboarding) dalam satu request."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from app.application.services.community_service import CommunityError
from app.application.use_cases.get_session_bootstrap import GetSessionBootstrapUseCase
from app.domain.entities.patient_consent import PATIENT_PRIVACY_NOTICE_VERSION
from app.presentation.dependencies import get_session_bootstrap_use_case
from app.presentation.patient_security import get_current_user_id

router = APIRouter(prefix="/me", tags=["Session"])


class BootstrapConsent(BaseModel):
    accepted: bool
    notice_version: str
    accepted_at: str | None = None


class SessionBootstrapResponse(BaseModel):
    member: dict
    consent: BootstrapConsent | None
    needs_onboarding: bool | None


@router.get("/bootstrap", response_model=SessionBootstrapResponse)
async def session_bootstrap(
    user_id: str = Depends(get_current_user_id),
    use_case: GetSessionBootstrapUseCase = Depends(get_session_bootstrap_use_case),
):
    try:
        result = await use_case.execute(user_id)
    except CommunityError as exc:
        raise HTTPException(exc.status_code, str(exc)) from None
    except Exception:
        raise HTTPException(503, "Data sesi belum dapat dimuat. Coba lagi nanti.") from None
    consent = None
    if result.consent_known:
        consent = BootstrapConsent(
            accepted=result.consent is not None,
            notice_version=PATIENT_PRIVACY_NOTICE_VERSION,
            accepted_at=result.consent.accepted_at if result.consent else None,
        )
    return SessionBootstrapResponse(member=result.member, consent=consent,
                                    needs_onboarding=result.needs_onboarding)
