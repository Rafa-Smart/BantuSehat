from abc import ABC, abstractmethod
from typing import List, Optional, Tuple
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.facility import HealthcareFacility, FacilityType

class BaseFacilityRepository(ABC):
    @abstractmethod
    async def find_facilities(
        self,
        lat: float,
        lon: float,
        radius_km: float,
        facility_type: Optional[FacilityType] = None
    ) -> List[HealthcareFacility]:
        """Ambil faskes dari basis data lokal Supabase dalam batas bounding box radius."""
        pass

    @abstractmethod
    async def save_facility(self, facility: HealthcareFacility) -> HealthcareFacility:
        """Simpan atau perbarui faskes di basis data lokal Supabase."""
        pass

class IncompleteFacilityCoverage(ThirdPartyServiceError):
    def __init__(self, facilities: List[HealthcareFacility]):
        super().__init__("Cakupan OpenStreetMap belum lengkap.")
        self.facilities = facilities


class BaseOverpassGateway(ABC):
    @abstractmethod
    async def search_nearby(
        self,
        lat: float,
        lon: float,
        radius_meters: int,
        facility_type: Optional[FacilityType] = None
    ) -> List[HealthcareFacility]:
        """Kirim query Overpass QL real-time ke OpenStreetMap."""
        pass

class BaseGeocodingGateway(ABC):
    @abstractmethod
    async def geocode(self, query: str) -> Optional[Tuple[float, float, str]]:
        """Ubah query teks nama kota/alamat menjadi (latitude, longitude, display_name)."""
        pass
