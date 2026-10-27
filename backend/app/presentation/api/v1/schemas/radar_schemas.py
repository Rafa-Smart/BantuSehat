from pydantic import BaseModel, Field
from typing import List, Optional

class RadarNearbyRequest(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0, description="Koordinat Latitude GPS pengguna")
    longitude: float = Field(..., ge=-180.0, le=180.0, description="Koordinat Longitude GPS pengguna")
    radius_km: float = Field(default=5.0, ge=0.5, le=50.0, description="Radius pencarian dalam kilometer")
    facility_type: Optional[str] = Field(default=None, description="Filter: hospital, puskesmas, clinic, pharmacy")
    medicine_keywords: Optional[List[str]] = Field(default=None, description="Daftar nama obat untuk dicari link resminya")
    only_open_24h: bool = Field(default=False, description="Hanya tampilkan faskes yang buka 24 jam")
    only_emergency: bool = Field(default=False, description="Hanya tampilkan faskes dengan IGD")

class HealthcareFacilityResponse(BaseModel):
    id: str
    name: str
    type: str
    is_24_hours: bool
    has_emergency_room: bool
    phone_number: Optional[str]
    address: str
    city: Optional[str]
    latitude: float
    longitude: float
    distance_km: float
    estimated_duration_mins: int
    google_maps_url: str
    emergency_phone_url: Optional[str]
    source: str

class PharmacyProductLinkResponse(BaseModel):
    generic_name: str
    brand_names: List[str]
    drug_class: str
    can_purchase_online: bool
    is_prescription_required: bool
    regulatory_notice: str
    k24klik_url: Optional[str] = None
    goapotik_url: Optional[str] = None

class RadarNearbyResponse(BaseModel):
    user_latitude: float
    user_longitude: float
    radius_km: float
    total_found: int
    facilities: List[HealthcareFacilityResponse]
    emergency_facility: Optional[HealthcareFacilityResponse] = None
    recommended_medicines: List[PharmacyProductLinkResponse] = []

class GeocodeResponse(BaseModel):
    latitude: float
    longitude: float
    display_name: str
