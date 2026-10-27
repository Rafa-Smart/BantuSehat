from typing import Optional
from fastapi import APIRouter, Depends, Query, status
from app.application.dtos.medicine_dtos import MedicineSearchInput
from app.application.use_cases.search_medicines import SearchMedicinesUseCase
from app.presentation.api.v1.schemas.pharmacy_schemas import MedicineSearchResponse, MedicineItemResponse
from app.presentation.dependencies import get_search_medicines_use_case

router = APIRouter(prefix="/pharmacy", tags=["Pharmacy Directory"])

@router.get("/search", response_model=MedicineSearchResponse, status_code=status.HTTP_200_OK)
async def search_medicines(
    q: str = Query(..., min_length=1, description="Kata kunci nama generik, merk obat, atau indikasi penyakit"),
    limit: int = Query(default=10, ge=1, le=50),
    drug_class: Optional[str] = Query(default=None, description="Filter golongan: Bebas, Bebas Terbatas, Keras"),
    use_case: SearchMedicinesUseCase = Depends(get_search_medicines_use_case)
):
    """
    Thin Controller (<40 baris):
    Menerima query parameter, mendelegasikan ke UseCase, dan mengembalikan DTO respon.
    """
    inp = MedicineSearchInput(query=q, limit=limit, filter_class=drug_class)
    result = await use_case.execute(inp)
    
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
            is_prescription_required=item.is_prescription_required
        )
        for item in result.items
    ]
    return MedicineSearchResponse(
        query=result.query,
        total_found=result.total_found,
        items=items
    )
