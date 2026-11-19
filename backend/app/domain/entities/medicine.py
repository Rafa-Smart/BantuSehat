from dataclasses import dataclass, field
from enum import Enum
from typing import List, Optional

class DrugClass(str, Enum):
    BEBAS = "Bebas"
    BEBAS_TERBATAS = "Bebas Terbatas"
    KERAS = "Keras"
    HERBAL = "Herbal"

@dataclass(frozen=True)
class Medicine:
    id: Optional[int]
    generic_name: str
    brand_names: List[str]
    drug_class: DrugClass
    indication: str
    standard_dosage: str
    contraindications: Optional[str]
    warnings: Optional[str]
    online_search_query: Optional[str]
    is_prescription_required: bool
    bpom_registration_number: Optional[str] = None
    source_url: Optional[str] = None
    verified_at: Optional[str] = None
    registration_expires_at: Optional[str] = None

    def can_purchase_online(self) -> bool:
        """Sesuai regulasi BPOM: Obat Keras dilarang keras dibeli bebas tanpa resep."""
        return not self.is_prescription_required and self.drug_class != DrugClass.KERAS
