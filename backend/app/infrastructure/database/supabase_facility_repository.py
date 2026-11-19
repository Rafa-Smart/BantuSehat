import logging
import math
from datetime import datetime, timezone
from typing import List, Optional
from urllib.parse import urlparse
from app.domain.entities.facility import HealthcareFacility, FacilityType
from app.domain.repositories.base_facility_repository import BaseFacilityRepository
from app.core.errors import ThirdPartyServiceError


logger = logging.getLogger("healty.supabase_facility_repo")

class SupabaseFacilityRepository(BaseFacilityRepository):
    """
    Repositori fasilitas yang hanya menampilkan entri resmi dan baru diverifikasi.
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
        # 1. Coba query Supabase PostgreSQL
        if self.supabase is not None and getattr(self.supabase, "is_configured", True):
            try:
                payload = {
                    "user_latitude": lat,
                    "user_longitude": lon,
                    "radius_km": radius_km,
                    "requested_type": facility_type.value if facility_type else None,
                }
                rows = await self.supabase.rpc("find_nearby_healthcare_facilities", payload)
                if isinstance(rows, list):
                    if any(not isinstance(row, dict) for row in rows):
                        raise ThirdPartyServiceError("Respons direktori fasilitas tidak valid.")
                    mapped = [self._map_to_entity(row) for row in rows]
                    if any(facility is None for facility in mapped):
                        raise ThirdPartyServiceError(
                            "Data direktori fasilitas tidak lolos validasi provenance."
                        )
                    return mapped
                raise ThirdPartyServiceError("Respons direktori fasilitas tidak valid.")
            except Exception as e:
                logger.warning("Pencarian fasilitas bersumber gagal (%s).", type(e).__name__)
                raise ThirdPartyServiceError("Direktori fasilitas sementara tidak tersedia.") from e
        raise ThirdPartyServiceError("Direktori fasilitas resmi belum dikonfigurasi.")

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
                    "source": facility.source,
                    "is_verified": False
                }
                self.supabase.table("healthcare_facilities").upsert(row).execute()
            except Exception as e:
                logger.warning("Upsert fasilitas Supabase gagal (%s).", type(e).__name__)
        return facility

    def _map_to_entity(self, row: dict) -> Optional[HealthcareFacility]:
        source_url = str(row.get("source_url") or "").strip()
        try:
            parsed_source = urlparse(source_url)
            host = (parsed_source.hostname or "").lower()
            source_port = parsed_source.port
        except ValueError:
            return None
        official = host == "kemkes.go.id" or host.endswith(".kemkes.go.id")
        try:
            verified = datetime.fromisoformat(str(row.get("verified_at", "")).replace("Z", "+00:00"))
            if verified.tzinfo is None:
                verified = verified.replace(tzinfo=timezone.utc)
            age_days = (datetime.now(timezone.utc) - verified.astimezone(timezone.utc)).days
        except (TypeError, ValueError):
            return None
        if (row.get("is_verified") is not True or parsed_source.scheme != "https"
                or parsed_source.username is not None or parsed_source.password is not None
                or source_port not in (None, 443) or not parsed_source.path.strip("/")
                or not official or not (0 <= age_days <= 180)):
            return None
        try:
            raw_latitude, raw_longitude = row["latitude"], row["longitude"]
            if (isinstance(raw_latitude, bool) or not isinstance(raw_latitude, (int, float))
                    or isinstance(raw_longitude, bool) or not isinstance(raw_longitude, (int, float))):
                return None
            latitude, longitude = float(raw_latitude), float(raw_longitude)
            raw_name, raw_address = row.get("name"), row.get("address")
            raw_city, phone = row.get("city"), row.get("phone_number")
            facility_id = row.get("id")
            if (not isinstance(raw_name, str) or not isinstance(raw_address, str)
                    or (raw_city is not None and not isinstance(raw_city, str))
                    or (phone is not None and not isinstance(phone, str))
                    or not isinstance(facility_id, str) or not facility_id.strip()):
                return None
            name, address = raw_name.strip(), raw_address.strip()
            facility_type = FacilityType(row["type"])
            is_24_hours = row.get("is_24_hours")
            has_emergency_room = row.get("has_emergency_room")
            if (not name or not address or not math.isfinite(latitude) or not math.isfinite(longitude)
                    or not -90 <= latitude <= 90 or not -180 <= longitude <= 180
                    or (is_24_hours is not None and not isinstance(is_24_hours, bool))
                    or (has_emergency_room is not None and not isinstance(has_emergency_room, bool))):
                return None
            return HealthcareFacility(
                id=facility_id,
                name=name,
                type=facility_type,
                is_24_hours=is_24_hours,
                has_emergency_room=has_emergency_room,
                phone_number=phone,
                address=address,
                city=raw_city,
                latitude=latitude,
                longitude=longitude,
                verified_bpom=False,
                source=f"Terverifikasi Kemenkes; {source_url}; diperiksa {verified.date().isoformat()}"
            )
        except (KeyError, TypeError, ValueError, OverflowError):
            return None
