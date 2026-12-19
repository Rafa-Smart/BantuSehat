from pydantic import BaseModel, Field
from typing import List, Optional, Literal

class RadarNearbyRequest(BaseModel):
    latitude: float = Field(..., ge=-90.0, le=90.0, description="Koordinat Latitude GPS pengguna")
    longitude: float = Field(..., ge=-180.0, le=180.0, description="Koordinat Longitude GPS pengguna")
    radius_km: float = Field(default=5.0, ge=0.5, le=50.0, description="Radius pencarian dalam kilometer")
    facility_type: Optional[Literal["hospital", "puskesmas", "clinic", "pharmacy"]] = Field(default=None, description="Filter fasilitas")
    medicine_keywords: Optional[List[str]] = Field(default=None, max_length=20, description="Daftar nama obat untuk dicari link resminya (maks 20)")
    only_open_24h: bool = Field(default=False, description="Hanya tampilkan faskes yang buka 24 jam")
    only_emergency: bool = Field(default=False, description="Hanya tampilkan faskes dengan IGD")
    name_query: Optional[str] = Field(default=None, max_length=60, description="Cari berdasarkan nama fasilitas")

class HealthcareFacilityResponse(BaseModel):
    id: str
    name: str
    type: str
    is_24_hours: Optional[bool] = Field(
        description="Status 24 jam; null berarti belum diketahui"
    )
    has_emergency_room: Optional[bool] = Field(
        description="Status IGD; null berarti belum diketahui"
    )
    phone_number: Optional[str]
    address: str
    city: Optional[str]
    latitude: float
    longitude: float
    distance_km: float
    estimated_duration_mins: Optional[int] = Field(
        default=None,
        description="Waktu tempuh jalan; null sampai tersedia hasil routing jalan.",
    )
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
    bpom_registration_number: Optional[str] = None
    source_url: Optional[str] = None
    verified_at: Optional[str] = None
    registration_expires_at: Optional[str] = None

class RadarNearbyResponse(BaseModel):
    user_latitude: float
    user_longitude: float
    radius_km: float
    total_found: int
    facilities: List[HealthcareFacilityResponse]
    emergency_facility: Optional[HealthcareFacilityResponse] = None
    recommended_medicines: List[PharmacyProductLinkResponse] = []
    data_warnings: List[str] = Field(
        default_factory=list,
        description="Sumber yang gagal; hasil bersifat parsial bila daftar ini tidak kosong.",
    )

class GeocodeResponse(BaseModel):
    latitude: float
    longitude: float
    display_name: str
