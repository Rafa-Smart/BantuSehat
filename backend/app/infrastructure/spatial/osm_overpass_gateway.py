import httpx
import logging
import math
from typing import List, Optional
from app.domain.entities.facility import HealthcareFacility, FacilityType
from app.domain.repositories.base_facility_repository import BaseOverpassGateway
from app.core.errors import ThirdPartyServiceError
from app.infrastructure.spatial.osm_element_parser import parse_overpass_elements

logger = logging.getLogger("healty.osm_overpass")

OVERPASS_SERVERS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]

class OsmOverpassGateway(BaseOverpassGateway):
    """
    Gateway HTTP untuk Query Real-Time Overpass OpenStreetMap (100% Gratis & Legal).
    Mencari apotek, rumah sakit, dan klinik secara live di sekitar koordinat GPS pengguna.
    """

    def __init__(self, timeout_seconds: float = 4.0):
        self.timeout_seconds = timeout_seconds

    async def search_nearby(
        self,
        lat: float,
        lon: float,
        radius_meters: int = 5000,
        facility_type: Optional[FacilityType] = None
    ) -> List[HealthcareFacility]:
        if (isinstance(lat, bool) or not isinstance(lat, (int, float))
                or not math.isfinite(float(lat)) or not -90 <= lat <= 90
                or isinstance(lon, bool) or not isinstance(lon, (int, float))
                or not math.isfinite(float(lon)) or not -180 <= lon <= 180):
            raise ValueError("Koordinat Radar harus berupa latitude/longitude yang valid.")
        if (isinstance(radius_meters, bool) or not isinstance(radius_meters, int)
                or not 100 <= radius_meters <= 50_000):
            raise ValueError("Radius Overpass harus berada pada rentang 100–50000 meter.")
        if facility_type is not None and not isinstance(facility_type, FacilityType):
            raise ValueError("Jenis fasilitas Overpass tidak valid.")
        lat, lon = float(lat), float(lon)
        amenity_filter = self._build_amenity_filter(facility_type)
        query = f"""
        [out:json][timeout:10];
        (
          node[{amenity_filter}](around:{radius_meters},{lat},{lon});
          way[{amenity_filter}](around:{radius_meters},{lat},{lon});
          relation[{amenity_filter}](around:{radius_meters},{lat},{lon});
        );
        out center body;
        """

        for server_url in OVERPASS_SERVERS:
            try:
                async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                    resp = await client.post(
                        server_url,
                        data={"data": query},
                        headers={"User-Agent": "HealtyApp/1.0 (Spatial Health Radar)"}
                    )
                    if resp.status_code == 200:
                        data = resp.json()
                        facilities = self._parse_elements(
                            data.get("elements", []), facility_type
                        )
                        logger.info("Pencarian OSM Overpass berhasil.")
                        return facilities
            except Exception as e:
                logger.warning("Query OSM Overpass gagal (%s); mencoba server cadangan.", type(e).__name__)

        raise ThirdPartyServiceError("Pencarian OpenStreetMap sementara tidak tersedia.")

    def _build_amenity_filter(self, facility_type: Optional[FacilityType]) -> str:
        if facility_type == FacilityType.PHARMACY:
            return '"amenity"="pharmacy"'
        elif facility_type == FacilityType.HOSPITAL:
            return '"amenity"="hospital"'
        elif facility_type == FacilityType.CLINIC or facility_type == FacilityType.PUSKESMAS:
            return '"amenity"="clinic"'
        return '"amenity"~"pharmacy|hospital|clinic"'

    def _parse_elements(
        self,
        elements: list,
        facility_type: Optional[FacilityType] = None,
    ) -> List[HealthcareFacility]:
        return parse_overpass_elements(elements, facility_type)
