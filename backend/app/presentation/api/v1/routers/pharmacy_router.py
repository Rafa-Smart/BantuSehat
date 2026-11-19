from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.application.dtos.medicine_dtos import MedicineSearchInput
from app.application.use_cases.search_medicines import SearchMedicinesUseCase
from app.presentation.api.v1.schemas.pharmacy_schemas import MedicineSearchResponse, MedicineItemResponse
from app.presentation.dependencies import get_search_medicines_use_case
from app.core.errors import ThirdPartyServiceError
from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.patient_consent_security import require_patient_consent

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
    q: str = Query(..., min_length=1, max_length=200, description="Kata kunci nama generik, merk obat, atau indikasi penyakit"),
    limit: int = Query(default=10, ge=1, le=50),
    drug_class: Optional[Literal["Bebas", "Bebas Terbatas", "Keras"]] = Query(
        default=None, description="Filter golongan resmi: Bebas, Bebas Terbatas, atau Keras"
    ),
    use_case: SearchMedicinesUseCase = Depends(get_search_medicines_use_case)
):
    """
    Thin Controller (<40 baris):
    Menerima query parameter, mendelegasikan ke UseCase, dan mengembalikan DTO respon.
    """
    inp = MedicineSearchInput(query=q, limit=limit, filter_class=drug_class)
    try:
        result = await use_case.execute(inp)
    except ThirdPartyServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Katalog obat sementara tidak tersedia. Coba lagi nanti.",
        ) from exc
    
    items = [
        MedicineItemResponse(
            id=item.id,
            generic_name=item.generic_name,
            brand_names=item.brand_names,
            drug_class=item.drug_class,
            indication=item.indication,
            standard_dosage=item.standard_dosage,
            warnings=item.warnings,
            can_purchase_online=item.can_purchase_online,
            online_search_query=item.online_search_query,
            is_prescription_required=item.is_prescription_required,
            bpom_registration_number=item.bpom_registration_number,
            source_url=item.source_url,
            verified_at=item.verified_at,
            registration_expires_at=item.registration_expires_at,
        )
        for item in result.items
    ]
    return MedicineSearchResponse(
        query=result.query,
        total_found=result.total_found,
        items=items
    )
