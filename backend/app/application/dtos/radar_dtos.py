from dataclasses import dataclass, field
from typing import List, Optional

@dataclass(frozen=True)
class RadarQueryInput:
    latitude: float
    longitude: float
    radius_km: float = 5.0
    facility_type: Optional[str] = None
    medicine_keywords: Optional[List[str]] = None
    only_open_24h: bool = False
    only_emergency: bool = False
    name_query: Optional[str] = None

@dataclass(frozen=True)
class HealthcareFacilityDTO:
    id: str
    name: str
    type: str
    is_24_hours: Optional[bool]
    has_emergency_room: Optional[bool]
    phone_number: Optional[str]
    address: str
    city: Optional[str]
    latitude: float
    longitude: float
    distance_km: float
    estimated_duration_mins: Optional[int]
    google_maps_url: str
    emergency_phone_url: Optional[str]
    source: str

@dataclass(frozen=True)
class PharmacyProductLinkDTO:
    generic_name: str
    brand_names: List[str]
    drug_class: str
    can_purchase_online: bool
    is_prescription_required: bool
    regulatory_notice: str
    k24klik_url: Optional[str] = None
    goapotik_url: Optional[str] = None
    bpom_registration_number: Optional[str] = None
    source_url: Optional[str] = None
    verified_at: Optional[str] = None
    registration_expires_at: Optional[str] = None

@dataclass(frozen=True)
class RadarQueryOutput:
    user_latitude: float
    user_longitude: float
    radius_km: float
    total_found: int
    facilities: List[HealthcareFacilityDTO]
    emergency_facility: Optional[HealthcareFacilityDTO]
    recommended_medicines: List[PharmacyProductLinkDTO] = field(default_factory=list)
    data_warnings: List[str] = field(default_factory=list)

@dataclass(frozen=True)
class GeocodeInput:
    query: str

@dataclass(frozen=True)
class GeocodeOutput:
    latitude: float
    longitude: float
    display_name: str
