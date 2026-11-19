from dataclasses import dataclass
from typing import List, Optional

@dataclass
class MedicineSearchInput:
    query: str
    limit: int = 10
    filter_class: Optional[str] = None

@dataclass
class MedicineItemDTO:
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

@dataclass
class MedicineSearchOutput:
    query: str
    total_found: int
    items: List[MedicineItemDTO]
