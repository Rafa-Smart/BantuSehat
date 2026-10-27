from typing import List, Optional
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

class MedicineSearchResponse(BaseModel):
    query: str
    total_found: int
    items: List[MedicineItemResponse]
