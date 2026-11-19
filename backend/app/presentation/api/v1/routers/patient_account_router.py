from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field

from app.application.use_cases.delete_patient_account import DeletePatientAccountUseCase
from app.core.errors import ThirdPartyServiceError
from app.presentation.dependencies import get_delete_patient_account_use_case
from app.presentation.patient_security import get_recently_authenticated_user_id


class DeleteAccountRequest(BaseModel):
    confirmation: str = Field(min_length=1, max_length=32)


router = APIRouter(prefix="/auth", tags=["Patient Account"])


@router.delete(
    "/me",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def delete_my_account(
    payload: DeleteAccountRequest,
    user_id: str = Depends(get_recently_authenticated_user_id),
    use_case: DeletePatientAccountUseCase = Depends(get_delete_patient_account_use_case),
):
    """Delete owned medical scans, then Auth user and cascading patient rows."""
    if payload.confirmation != "HAPUS AKUN":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Konfirmasi penghapusan akun tidak sesuai.")
    try:
        await use_case.execute(user_id)
        return Response(status_code=status.HTTP_204_NO_CONTENT)
    except ThirdPartyServiceError:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Penghapusan belum selesai. Data akun tetap dipertahankan; coba lagi nanti.",
        ) from None
    except ValueError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(exc)) from None
