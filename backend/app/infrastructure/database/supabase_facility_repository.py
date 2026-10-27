import logging
from typing import List, Optional
from app.domain.entities.facility import HealthcareFacility, FacilityType
from app.domain.repositories.base_facility_repository import BaseFacilityRepository
from app.infrastructure.spatial.haversine_calculator import HaversineCalculator
from app.infrastructure.standards.healthcare_facilities_catalog import FACILITIES_MASTER_DATA


logger = logging.getLogger("healty.supabase_facility_repo")

class SupabaseFacilityRepository(BaseFacilityRepository):
    """
    Repositori Fasilitas Kesehatan Supabase dengan bounding box filtering dan in-memory resilience.
    """

    def __init__(self, supabase_client=None):
        self.supabase = supabase_client

    async def find_facilities(
        self,
        lat: float,
        lon: float,
        radius_km: float = 10.0,
        facility_type: Optional[FacilityType] = None
    ) -> List[HealthcareFacility]:
        min_lat, max_lat, min_lon, max_lon = HaversineCalculator.calculate_bounding_box(lat, lon, radius_km)
        
        # 1. Coba query Supabase PostgreSQL
        if self.supabase is not None:
            try:
                params = {
                    "latitude": f"gte.{min_lat}",
                    "longitude": f"gte.{min_lon}",
                    "limit": "50"
                }
                if facility_type:
                    params["type"] = f"eq.{facility_type.value}"
                
                rows = await self.supabase.get("healthcare_facilities", params)
                if rows and len(rows) > 0:
                    # Filter upper bounds in memory
                    filtered = [
                        r for r in rows
                        if float(r.get("latitude", 0)) <= max_lat and float(r.get("longitude", 0)) <= max_lon
                    ]
                    if filtered:
                        return [self._map_to_entity(row) for row in filtered]
            except Exception as e:
                logger.warning(f"Gagal query table healthcare_facilities di Supabase: {str(e)}. Memakai basis data terverifikasi lokal.")


        # 2. Resilient In-Memory Master Dataset (Faskes Terakreditasi Indonesia)
        results: List[HealthcareFacility] = []
        for idx, item in enumerate(FACILITIES_MASTER_DATA, 1):

            f_lat = item["latitude"]
            f_lon = item["longitude"]
            f_type = FacilityType(item["type"])

            if facility_type and f_type != facility_type:
                continue

            if min_lat <= f_lat <= max_lat and min_lon <= f_lon <= max_lon:
                results.append(
                    HealthcareFacility(
                        id=f"kemenkes-seed-{idx}",
                        name=item["name"],
                        type=f_type,
                        is_24_hours=item.get("is_24_hours", False),
                        has_emergency_room=item.get("has_emergency_room", False),
                        phone_number=item.get("phone_number"),
                        address=item["address"],
                        city=item.get("city"),
                        latitude=f_lat,
                        longitude=f_lon,
                        verified_bpom=item.get("verified_bpom", True),
                        source=item.get("source", "kemenkes_verified")
                    )
                )

        return results

    async def save_facility(self, facility: HealthcareFacility) -> HealthcareFacility:
        if self.supabase is not None:
            try:
                row = {
                    "name": facility.name,
                    "type": facility.type.value,
                    "is_24_hours": facility.is_24_hours,
                    "has_emergency_room": facility.has_emergency_room,
                    "phone_number": facility.phone_number,
                    "address": facility.address,
                    "city": facility.city,
                    "latitude": facility.latitude,
                    "longitude": facility.longitude,
                    "verified_bpom": facility.verified_bpom,
                    "source": facility.source
                }
                self.supabase.table("healthcare_facilities").upsert(row).execute()
            except Exception as e:
                logger.warning(f"Gagal upsert healthcare_facility ke Supabase: {str(e)}")
        return facility

    def _map_to_entity(self, row: dict) -> HealthcareFacility:
        return HealthcareFacility(
            id=str(row.get("id", "")),
            name=row["name"],
            type=FacilityType(row["type"]),
            is_24_hours=bool(row.get("is_24_hours", False)),
            has_emergency_room=bool(row.get("has_emergency_room", False)),
            phone_number=row.get("phone_number"),
            address=row.get("address", ""),
            city=row.get("city"),
            latitude=float(row["latitude"]),
            longitude=float(row["longitude"]),
            verified_bpom=bool(row.get("verified_bpom", True)),
            source=row.get("source", "kemenkes_verified")
        )
