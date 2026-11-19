from dataclasses import dataclass, field
from enum import Enum
from typing import List, Optional, Dict
import re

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
    is_24_hours: Optional[bool]
    has_emergency_room: Optional[bool]
    phone_number: Optional[str]
    address: str
    latitude: float
    longitude: float
    city: Optional[str] = None
    verified_bpom: bool = False
    source: str = "unknown"
    distance_km: Optional[float] = None
    estimated_duration_mins: Optional[int] = None

    @property
    def google_maps_directions_url(self) -> str:
        return f"https://www.google.com/maps/dir/?api=1&destination={self.latitude},{self.longitude}"

    @property
    def emergency_phone_url(self) -> Optional[str]:
        if not isinstance(self.phone_number, str):
            return None
        value = self.phone_number.strip()
        if not value or not re.fullmatch(r"\+?[0-9][0-9\s().-]*", value):
            return None
        clean_num = re.sub(r"[\s().-]", "", value)
        digits = clean_num[1:] if clean_num.startswith("+") else clean_num
        if not 3 <= len(digits) <= 15:
            return None
        return f"tel:{clean_num}"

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
