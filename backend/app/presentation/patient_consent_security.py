from fastapi import Depends, HTTPException, status

from app.application.use_cases.get_patient_consent import GetPatientConsentUseCase
from app.core.errors import ThirdPartyServiceError
from app.presentation.dependencies import get_patient_consent_use_case
from app.presentation.patient_security import get_current_user_id


async def require_patient_consent(
    user_id: str = Depends(get_current_user_id),
    use_case: GetPatientConsentUseCase = Depends(get_patient_consent_use_case),
) -> None:
    try:
        consent = await use_case.execute(user_id)
    except ThirdPartyServiceError:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Status persetujuan belum tersedia. Fitur kesehatan belum dibuka.",
        ) from None
    except ValueError:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sesi pasien tidak valid.") from None
    if consent is None:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Persetujuan privasi aktif diperlukan sebelum fitur kesehatan digunakan.",
        )
