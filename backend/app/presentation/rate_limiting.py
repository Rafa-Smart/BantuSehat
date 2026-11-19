from fastapi import Depends, HTTPException, status

from app.application.use_cases.consume_patient_rate_limit import (
    ConsumePatientRateLimitUseCase,
)
from app.core.errors import ThirdPartyServiceError
from app.presentation.dependencies import get_consume_patient_rate_limit_use_case
from app.presentation.patient_security import get_current_user_id


def patient_rate_limit(bucket: str, *, per_minute: int, per_hour: int):
    async def enforce(
        user_id: str = Depends(get_current_user_id),
        use_case: ConsumePatientRateLimitUseCase = Depends(
            get_consume_patient_rate_limit_use_case
        ),
    ) -> None:
        try:
            retry_after = await use_case.execute(
                user_id, bucket, per_minute, per_hour
            )
        except ThirdPartyServiceError:
            raise HTTPException(
                status.HTTP_503_SERVICE_UNAVAILABLE,
                "Pembatasan penggunaan belum tersedia. Coba kembali nanti.",
            ) from None
        if retry_after > 0:
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "Batas permintaan tercapai. Tunggu sebelum mencoba kembali.",
                headers={"Retry-After": str(retry_after)},
            )

    enforce.__name__ = f"rate_limit_{bucket}"
    return enforce
