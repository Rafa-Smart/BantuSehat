from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.application.ports.token_verifier import TokenVerifier
from app.application.use_cases.authorize_patient_access import (
    AuthorizePatientAccessUseCase, PatientAccessDenied,
)
from app.composition.core import get_patient_access as get_patient_access  # diekspor ulang untuk router dan tes
from app.composition.core import get_token_verifier
from app.core.auth_errors import (
    AuthUnavailable,
    InvalidAccessToken,
    RecentAuthenticationRequired,
)

bearer = HTTPBearer(auto_error=False)


async def get_current_user_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    verifier: TokenVerifier = Depends(get_token_verifier),
) -> str:
    if credentials is None:
        raise HTTPException(401, "Silakan masuk untuk mengakses data pasien.",
                            headers={"WWW-Authenticate": "Bearer"})
    try:
        return await verifier.verify(credentials.credentials)
    except InvalidAccessToken:
        raise HTTPException(401, "Sesi tidak valid atau kedaluwarsa. Silakan masuk kembali.",
                            headers={"WWW-Authenticate": "Bearer"}) from None
    except AuthUnavailable:
        raise HTTPException(503, "Layanan autentikasi belum tersedia. Coba kembali nanti.") from None


async def get_optional_user_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    verifier: TokenVerifier = Depends(get_token_verifier),
) -> str | None:
    if credentials is None:
        return None
    try:
        return await verifier.verify(credentials.credentials)
    except Exception:
        return None


async def get_recently_authenticated_user_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    verifier: TokenVerifier = Depends(get_token_verifier),
) -> str:
    if credentials is None:
        raise HTTPException(401, "Silakan masuk kembali sebelum menghapus akun.",
                            headers={"WWW-Authenticate": "Bearer"})
    try:
        return await verifier.verify_recent_authentication(credentials.credentials)
    except InvalidAccessToken:
        raise HTTPException(401, "Sesi tidak valid atau kedaluwarsa. Silakan masuk kembali.",
                            headers={"WWW-Authenticate": "Bearer"}) from None
    except RecentAuthenticationRequired:
        raise HTTPException(403, "Masuk kembali dalam 5 menit terakhir sebelum menghapus akun.") from None
    except AuthUnavailable:
        raise HTTPException(503, "Layanan autentikasi belum tersedia. Coba kembali nanti.") from None


async def authorize_patient(access: AuthorizePatientAccessUseCase, user_id: str,
                            claimed_user_id: str | None = None,
                            consultation_id: str | None = None) -> str:
    try:
        return await access.execute(user_id, claimed_user_id, consultation_id)
    except PatientAccessDenied as exc:
        raise HTTPException(403, str(exc)) from None
    except Exception:
        raise HTTPException(503, "Kepemilikan data belum dapat diverifikasi.") from None
