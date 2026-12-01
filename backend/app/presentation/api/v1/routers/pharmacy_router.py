from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.application.dtos.medicine_dtos import MedicineSearchInput
from app.application.use_cases.search_medicines import SearchMedicinesUseCase
from app.core.errors import ThirdPartyServiceError
from app.presentation.api.v1.schemas.pharmacy_schemas import MedicineSearchResponse
from app.presentation.dependencies import get_search_medicines_use_case
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.rate_limiting import patient_rate_limit

router = APIRouter(prefix="/pharmacy", tags=["Pharmacy Directory"])


@router.get(
    "/search",
    response_model=MedicineSearchResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("pharmacy_search", per_minute=30, per_hour=180)),
    ],
)
async def search_medicines(
    q: str = Query(default="", max_length=200, description="Kata kunci nama generik, merk obat, atau indikasi penyakit (kosongkan untuk melihat semua katalog)"),
    limit: int = Query(default=50, ge=1, le=100),
    drug_class: Optional[Literal["Bebas", "Bebas Terbatas", "Keras"]] = Query(
        default=None,
        description="Filter golongan resmi: Bebas, Bebas Terbatas, atau Keras",
    ),
    use_case: SearchMedicinesUseCase = Depends(get_search_medicines_use_case),
):
    """Thin Controller (<40 baris): menerima query dan mendelegasikan ke UseCase."""
    inp = MedicineSearchInput(query=q, limit=limit, filter_class=drug_class)
    try:
        result = await use_case.execute(inp)
    except ThirdPartyServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Katalog obat sementara tidak tersedia. Coba lagi nanti.",
        ) from exc

    return MedicineSearchResponse.from_result(result)
