from dataclasses import dataclass, field
from enum import Enum
from typing import List, Optional, Dict

class FacilityType(str, Enum):
    HOSPITAL = "hospital"
    CLINIC = "clinic"
    PUSKESMAS = "puskesmas"
    PHARMACY = "pharmacy"

@dataclass(frozen=True)
class HealthcareFacility:
    id: str
    name: str
    type: FacilityType
    is_24_hours: bool
    has_emergency_room: bool
    phone_number: Optional[str]
    address: str
    latitude: float
    longitude: float
    city: Optional[str] = None
    verified_bpom: bool = True
    source: str = "kemenkes_verified"
    distance_km: Optional[float] = None
    estimated_duration_mins: Optional[int] = None

    @property
    def google_maps_directions_url(self) -> str:
        return f"https://www.google.com/maps/dir/?api=1&destination={self.latitude},{self.longitude}"

    @property
    def emergency_phone_url(self) -> Optional[str]:
        if self.phone_number:
            clean_num = "".join(c for c in self.phone_number if c.isdigit() or c == "+")
            return f"tel:{clean_num}"
        return None

@dataclass(frozen=True)
class PharmacyProductLink:
    generic_name: str
    brand_names: List[str]
    drug_class: str
    can_purchase_online: bool
    is_prescription_required: bool
    regulatory_notice: str
    k24klik_url: Optional[str] = None
    goapotik_url: Optional[str] = None

@dataclass(frozen=True)
class RadarQueryResult:
    user_latitude: float
    user_longitude: float
    radius_km: float
    total_found: int
    facilities: List[HealthcareFacility]
    emergency_facility: Optional[HealthcareFacility]
    recommended_medicines: List[PharmacyProductLink] = field(default_factory=list)
