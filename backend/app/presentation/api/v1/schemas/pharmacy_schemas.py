from typing import Any, List, Optional
from pydantic import BaseModel

class MedicineItemResponse(BaseModel):
    id: Optional[int]
    generic_name: str
    brand_names: List[str]
    drug_class: str
    indication: str
    standard_dosage: str
    warnings: Optional[str]
    can_purchase_online: bool
    online_search_query: Optional[str]
    is_prescription_required: bool
    bpom_registration_number: Optional[str] = None
    source_url: Optional[str] = None
    verified_at: Optional[str] = None
    registration_expires_at: Optional[str] = None

    @classmethod
    def from_entity(cls, item: Any) -> "MedicineItemResponse":
        return cls(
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


class MedicineSearchResponse(BaseModel):
    query: str
    total_found: int
    items: List[MedicineItemResponse]

    @classmethod
    def from_result(cls, result: Any) -> "MedicineSearchResponse":
        return cls(
            query=result.query,
            total_found=result.total_found,
            items=[MedicineItemResponse.from_entity(item) for item in result.items],
        )
