import httpx
import logging
from typing import List, Optional
from app.domain.entities.facility import HealthcareFacility, FacilityType
from app.domain.repositories.base_facility_repository import BaseOverpassGateway

logger = logging.getLogger("healty.osm_overpass")

OVERPASS_SERVERS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter"
]

class OsmOverpassGateway(BaseOverpassGateway):
    """
    Gateway HTTP untuk Query Real-Time Overpass OpenStreetMap (100% Gratis & Legal).
    Mencari apotek, rumah sakit, dan klinik secara live di sekitar koordinat GPS pengguna.
    """

    def __init__(self, timeout_seconds: float = 12.0):
        self.timeout_seconds = timeout_seconds

    async def search_nearby(
        self,
        lat: float,
        lon: float,
        radius_meters: int = 5000,
        facility_type: Optional[FacilityType] = None
    ) -> List[HealthcareFacility]:
        amenity_filter = self._build_amenity_filter(facility_type)
        query = f"""
        [out:json][timeout:10];
        (
          node[{amenity_filter}](around:{radius_meters},{lat},{lon});
          way[{amenity_filter}](around:{radius_meters},{lat},{lon});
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
                        facilities = self._parse_elements(data.get("elements", []))
                        logger.info(f"OSM Overpass ({server_url}) menemukan {len(facilities)} fasilitas sekitar ({lat}, {lon})")
                        return facilities
            except Exception as e:
                logger.warning(f"Gagal query Overpass server {server_url}: {str(e)}. Mencoba server cadangan...")

        return []

    def _build_amenity_filter(self, facility_type: Optional[FacilityType]) -> str:
        if facility_type == FacilityType.PHARMACY:
            return '"amenity"="pharmacy"'
        elif facility_type == FacilityType.HOSPITAL:
            return '"amenity"="hospital"'
        elif facility_type == FacilityType.CLINIC or facility_type == FacilityType.PUSKESMAS:
            return '"amenity"="clinic"'
        return '"amenity"~"pharmacy|hospital|clinic"'

    def _parse_elements(self, elements: list) -> List[HealthcareFacility]:
        facilities: List[HealthcareFacility] = []
        for el in elements:
            tags = el.get("tags", {})
            name = tags.get("name")
            if not name:
                continue

            # Ambil koordinat titik (bisa dari node langsung atau center dari way)
            lat = el.get("lat") or el.get("center", {}).get("lat")
            lon = el.get("lon") or el.get("center", {}).get("lon")
            if lat is None or lon is None:
                continue

            amenity = tags.get("amenity", "")
            ftype = FacilityType.CLINIC
            if amenity == "pharmacy":
                ftype = FacilityType.PHARMACY
            elif amenity == "hospital":
                ftype = FacilityType.HOSPITAL
            elif "puskesmas" in name.lower():
                ftype = FacilityType.PUSKESMAS

            opening_hours = tags.get("opening_hours", "").lower()
            is_24_hours = "24/7" in opening_hours or tags.get("24_7") == "yes"

            emergency_tag = tags.get("emergency", "").lower()
            has_emergency_room = emergency_tag in ("yes", "designated") or ftype == FacilityType.HOSPITAL

            phone = tags.get("phone") or tags.get("contact:phone")
            street = tags.get("addr:street", "")
            housenumber = tags.get("addr:housenumber", "")
            city = tags.get("addr:city") or tags.get("addr:subdistrict")
            address_parts = [p for p in [street, housenumber, city] if p]
            address = ", ".join(address_parts) if address_parts else f"Dekat koordinat ({round(lat, 4)}, {round(lon, 4)})"

            facility = HealthcareFacility(
                id=f"osm-{el.get('id')}",
                name=name,
                type=ftype,
                is_24_hours=is_24_hours,
                has_emergency_room=has_emergency_room,
                phone_number=phone,
                address=address,
                city=city,
                latitude=float(lat),
                longitude=float(lon),
                verified_bpom=(ftype == FacilityType.PHARMACY),
                source="openstreetmap_live"
            )
            facilities.append(facility)

        return facilities
