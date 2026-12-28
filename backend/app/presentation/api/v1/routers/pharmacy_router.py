from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Path, Query, status

from app.application.dtos.medicine_dtos import MedicineSearchInput
from app.application.use_cases.search_medicines import SearchMedicinesUseCase
from app.core.errors import ThirdPartyServiceError
from app.presentation.api.v1.schemas.pharmacy_schemas import MedicineSearchResponse
from app.application.use_cases.get_medicine_detail import GetMedicineDetailUseCase
from app.presentation.api.v1.schemas.pharmacy_schemas import MedicineItemResponse
from app.core.config import get_settings
from app.presentation.api.v1.schemas.pharmacy_recommendation_schemas import (
    RecommendMedicinesRequest,
    RecommendMedicinesResponse,
)
from app.application.use_cases.recommend_medicines import RecommendMedicinesUseCase
from app.presentation.dependencies import (
    get_medicine_detail_use_case,
    get_recommend_medicines_use_case,
    get_search_medicines_use_case,
)
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.rate_limiting import patient_rate_limit

# Katalog umum berisi lebih dari 100 nama obat; batas ini membuat seluruhnya bisa dimuat sekali jalan.
MAX_CATALOG_LIMIT = 200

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
    limit: int = Query(default=50, ge=1, le=MAX_CATALOG_LIMIT),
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


@router.get(
    "/medicines/{ref}",
    response_model=MedicineItemResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("pharmacy_search", per_minute=30, per_hour=180)),  # bucket yang sudah ada: tanpa migrasi DB
    ],
)
async def get_medicine_detail(
    ref: str = Path(..., min_length=3, max_length=60, pattern=r"^EREG[A-Za-z0-9]{1,36}\.\d{1,3}$"),
    use_case: GetMedicineDetailUseCase = Depends(get_medicine_detail_use_case),
):
    """Detail produk Cek BPOM; ref tidak valid atau tidak ditemukan menghasilkan 404."""
    item = await use_case.execute(ref)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Produk tidak ditemukan atau izin edarnya sudah tidak berlaku.")
    return MedicineItemResponse.from_entity(item)


@router.post(
    "/recommendations",
    response_model=RecommendMedicinesResponse,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("pharmacy_search", per_minute=30, per_hour=180)),
    ],
)
async def recommend_medicines(
    body: RecommendMedicinesRequest,
    use_case: RecommendMedicinesUseCase = Depends(get_recommend_medicines_use_case),
) -> RecommendMedicinesResponse:
    """Rekomendasi obat tertutup: hanya dari bukti korpus yang disetujui dan produk BPOM berlaku."""
    if not get_settings().MEDICINE_RECOMMENDATION_ENABLED:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Fitur rekomendasi obat belum aktif.")
    try:
        output = await use_case.execute(body.question)
    except ThirdPartyServiceError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Layanan rekomendasi sementara tidak tersedia.",
        ) from None
    return RecommendMedicinesResponse.from_output(output)
