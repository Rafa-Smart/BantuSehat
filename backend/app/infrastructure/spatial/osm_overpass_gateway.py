import httpx
import logging
import math
from typing import List, Optional
from app.domain.entities.facility import HealthcareFacility, FacilityType
from app.domain.repositories.base_facility_repository import BaseOverpassGateway
from app.core.errors import ThirdPartyServiceError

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
        facilities: List[HealthcareFacility] = []
        for el in elements:
            if not isinstance(el, dict):
                continue
            tags = el.get("tags", {})
            if not isinstance(tags, dict):
                continue
            element_id = el.get("id")
            if isinstance(element_id, bool) or not isinstance(element_id, int) or element_id <= 0:
                continue
            name = tags.get("name")
            if not isinstance(name, str) or not name.strip():
                continue

            def tag_text(*keys: str) -> Optional[str]:
                for key in keys:
                    value = tags.get(key)
                    if isinstance(value, str) and value.strip():
                        return value.strip()
                return None

            # Ambil koordinat titik (bisa dari node langsung atau center dari way)
            center = el.get("center", {})
            if not isinstance(center, dict):
                center = {}
            raw_lat = el.get("lat")
            raw_lon = el.get("lon")
            if raw_lat is None:
                raw_lat = center.get("lat")
            if raw_lon is None:
                raw_lon = center.get("lon")
            if (isinstance(raw_lat, bool) or not isinstance(raw_lat, (int, float))
                    or isinstance(raw_lon, bool) or not isinstance(raw_lon, (int, float))):
                continue
            lat, lon = float(raw_lat), float(raw_lon)
            if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                continue

            amenity = tags.get("amenity")
            if not isinstance(amenity, str):
                continue
            amenity = amenity.strip().lower()
            if amenity == "pharmacy":
                ftype = FacilityType.PHARMACY
            elif amenity == "hospital":
                ftype = FacilityType.HOSPITAL
            elif amenity == "clinic":
                ftype = (
                    FacilityType.PUSKESMAS
                    if "puskesmas" in name.casefold()
                    else FacilityType.CLINIC
                )
            else:
                continue

            opening_hours = str(tags.get("opening_hours") or "").strip().lower()
            always_open_tag = str(tags.get("24_7") or "").strip().lower()
            if "24/7" in opening_hours or always_open_tag == "yes":
                is_24_hours: Optional[bool] = True
            elif opening_hours == "off" or always_open_tag == "no":
                is_24_hours = False
            else:
                is_24_hours = None

            emergency_tag = str(tags.get("emergency") or "").strip().lower()
            # Do not infer an emergency unit solely from the facility type.
            if emergency_tag in ("yes", "designated"):
                has_emergency_room: Optional[bool] = True
            elif emergency_tag == "no":
                has_emergency_room = False
            else:
                has_emergency_room = None

            phone = tag_text("phone", "contact:phone")
            street = tag_text("addr:street") or ""
            housenumber = tag_text("addr:housenumber") or ""
            city = tag_text("addr:city", "addr:subdistrict")
            address_parts = [p for p in [street, housenumber, city] if p]
            address = ", ".join(address_parts) if address_parts else f"Dekat koordinat ({round(lat, 4)}, {round(lon, 4)})"

            facility = HealthcareFacility(
                id=f"osm-{element_id}",
                name=name.strip(),
                type=ftype,
                is_24_hours=is_24_hours,
                has_emergency_room=has_emergency_room,
                phone_number=phone,
                address=address,
                city=city,
                latitude=float(lat),
                longitude=float(lon),
                verified_bpom=False,
                source="OpenStreetMap (data komunitas; periksa ulang informasi penting)"
            )
            facilities.append(facility)

        if facility_type is None:
            return facilities
        return [facility for facility in facilities if facility.type == facility_type]
