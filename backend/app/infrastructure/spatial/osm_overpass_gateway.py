import httpx
import logging
import math
from typing import List, Optional
from app.domain.entities.facility import HealthcareFacility, FacilityType
from app.domain.repositories.base_facility_repository import BaseOverpassGateway, IncompleteFacilityCoverage
from app.core.errors import ThirdPartyServiceError
from app.infrastructure.spatial.osm_area_cache import OsmAreaCache
from app.infrastructure.spatial.osm_element_parser import parse_overpass_elements
from app.infrastructure.spatial.overpass_mirror_breaker import OverpassMirrorBreaker

logger = logging.getLogger("healty.osm_overpass")

OVERPASS_SERVERS = [
    ("https://maps.vk.com/osm/tools/overpass/api/interpreter", "GET"),
    ("https://overpass.private.coffee/api/interpreter", "POST"),
    ("https://overpass-api.de/api/interpreter", "POST"),
    ("https://overpass.kumi.systems/api/interpreter", "POST"),
]
MINIMUM_CACHE_RADIUS_METERS = 10_000


def _search_bounds(lat: float, lon: float, radius_meters: int) -> str:
    angular = radius_meters / 6_371_000
    lat_delta = math.ceil(math.degrees(angular) * 100) / 100
    south = max(-90, lat - lat_delta)
    north = min(90, lat + lat_delta)
    if south == -90 or north == 90:
        west, east = -180, 180
    else:
        angular_lon = math.asin(math.sin(angular) / math.cos(math.radians(lat)))
        lon_delta = math.ceil(math.degrees(angular_lon) * 100) / 100
        west = (lon - lon_delta + 180) % 360 - 180
        east = (lon + lon_delta + 180) % 360 - 180
    return f"{south:.5f},{west:.5f},{north:.5f},{east:.5f}"

class OsmOverpassGateway(BaseOverpassGateway):
    """
    Gateway HTTP untuk Query Real-Time Overpass OpenStreetMap (100% Gratis & Legal).
    Mencari apotek, rumah sakit, dan klinik secara live di sekitar koordinat GPS pengguna.
    """

    def __init__(self, timeout_seconds: float = 10.0):
        self.timeout_seconds = timeout_seconds
        self._cache = OsmAreaCache()
        self._breaker = OverpassMirrorBreaker()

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
        # Keep precise GPS in our backend. A 0.01-degree grid shifts the center
        # by at most about 790 m. The use case applies the exact user radius.
        center_lat = round(float(lat), 2)
        center_lon = round(float(lon), 2)
        candidate_radius = max(radius_meters, MINIMUM_CACHE_RADIUS_METERS) + 800
        area = (center_lat, center_lon, facility_type)
        cached = self._cache.get(area)
        if cached is not None and cached.radius_meters >= candidate_radius:
            return list(cached.facilities)

        filters = self._facility_filters(facility_type)
        bounds = _search_bounds(center_lat, center_lon, candidate_radius)
        selectors = "".join(
            f"nwr[{tag_filter}]({bounds});"
            for tag_filter in filters
        )
        query_timeout = max(1, int(self.timeout_seconds) - 2)
        query = f"[out:json][timeout:{query_timeout}];({selectors});out body center qt;"

        async with httpx.AsyncClient(
            timeout=self.timeout_seconds,
            headers={"User-Agent": "HealtyApp/1.0 (Spatial Health Radar)"},
        ) as client:
            for server_url, method in self._breaker.usable(OVERPASS_SERVERS):
                elements = await self._fetch_elements(client, server_url, method, query)
                if elements is None:
                    self._breaker.record_failure(server_url)
                    continue
                self._breaker.record_success(server_url)
                facilities = self._parse_elements(elements, facility_type)
                self._cache.put(area, candidate_radius, facilities)
                return facilities

        cached = self._cache.get(area)
        if cached is not None and cached.facilities:
            if cached.radius_meters >= candidate_radius:
                return list(cached.facilities)
            raise IncompleteFacilityCoverage(list(cached.facilities))
        raise ThirdPartyServiceError("Pencarian OpenStreetMap sementara tidak tersedia.")

    @staticmethod
    async def _fetch_elements(client, server_url: str, method: str, query: str) -> Optional[list]:
        """Elemen Overpass dari satu mirror, atau None bila gagal.

        HTTP 200 berisi XML/HTML error (mis. "runtime error") atau ada `remark`
        dianggap gagal. Log hanya memuat tipe galat, tanpa koordinat pengguna.
        """
        try:
            payload = {"data": query}
            resp = await (
                client.get(server_url, params=payload)
                if method == "GET" else client.post(server_url, data=payload)
            )
            if resp.status_code != 200:
                logger.warning("OSM Overpass HTTP %s.", resp.status_code)
                return None
            data = resp.json()
        except Exception as exc:  # mirror publik gagal dengan banyak cara; jangan hentikan fallback
            logger.warning("Query OSM Overpass gagal (%s).", type(exc).__name__)
            return None
        if not isinstance(data, dict) or data.get("remark") or not isinstance(data.get("elements"), list):
            logger.warning("OSM Overpass mengembalikan hasil tidak lengkap.")
            return None
        return data["elements"]

    @staticmethod
    def _facility_filters(facility_type: Optional[FacilityType]) -> list[str]:
        if facility_type is None:
            return [f'"{key}"~"^(hospital|clinic|pharmacy)$"' for key in ("amenity", "healthcare")]
        value = "clinic" if facility_type == FacilityType.PUSKESMAS else facility_type.value
        return [f'"{key}"="{value}"' for key in ("amenity", "healthcare")]

    def _parse_elements(
        self,
        elements: list,
        facility_type: Optional[FacilityType] = None,
    ) -> List[HealthcareFacility]:
        return parse_overpass_elements(elements, facility_type)
