"""Pure parsing of Overpass JSON elements into HealthcareFacility entities."""

from typing import List, Optional

from app.domain.entities.facility import FacilityType, HealthcareFacility

OSM_SOURCE = "OpenStreetMap (data komunitas; periksa ulang informasi penting)"


def _tag_text(tags: dict, *keys: str) -> Optional[str]:
    for key in keys:
        value = tags.get(key)
        if isinstance(value, str) and value.strip():
            return value.strip()
    return None


def _valid_element_id(element_id: object) -> bool:
    return not isinstance(element_id, bool) and isinstance(element_id, int) and element_id > 0


def _is_number(value: object) -> bool:
    return not isinstance(value, bool) and isinstance(value, (int, float))


def _element_coordinates(el: dict) -> Optional[tuple]:
    """Point coordinates from a node, or from the center of a way/relation."""
    center = el.get("center", {})
    if not isinstance(center, dict):
        center = {}
    raw_lat = el.get("lat")
    raw_lon = el.get("lon")
    if raw_lat is None:
        raw_lat = center.get("lat")
    if raw_lon is None:
        raw_lon = center.get("lon")
    if not _is_number(raw_lat) or not _is_number(raw_lon):
        return None
    lat, lon = float(raw_lat), float(raw_lon)
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return None
    return lat, lon


def _facility_type(tags: dict, name: str) -> Optional[FacilityType]:
    types = {"pharmacy": FacilityType.PHARMACY, "hospital": FacilityType.HOSPITAL, "clinic": FacilityType.CLINIC}
    for key in ("amenity", "healthcare"):
        facility_type = types.get((_tag_text(tags, key) or "").lower())
        if facility_type is not None:
            if facility_type == FacilityType.CLINIC and "puskesmas" in name.casefold():
                return FacilityType.PUSKESMAS
            return facility_type
    return None


def _is_24_hours(tags: dict) -> Optional[bool]:
    opening_hours = str(tags.get("opening_hours") or "").strip().lower()
    always_open_tag = str(tags.get("24_7") or "").strip().lower()
    if "24/7" in opening_hours or always_open_tag == "yes":
        return True
    if opening_hours == "off" or always_open_tag == "no":
        return False
    return None


def _has_emergency_room(tags: dict) -> Optional[bool]:
    emergency_tag = str(tags.get("emergency") or "").strip().lower()
    # Do not infer an emergency unit solely from the facility type.
    if emergency_tag in ("yes", "designated"):
        return True
    if emergency_tag == "no":
        return False
    return None


def _address(tags: dict, city: Optional[str], lat: float, lon: float) -> str:
    street = _tag_text(tags, "addr:street") or ""
    housenumber = _tag_text(tags, "addr:housenumber") or ""
    address_parts = [p for p in [street, housenumber, city] if p]
    if address_parts:
        return ", ".join(address_parts)
    return f"Dekat koordinat ({round(lat, 4)}, {round(lon, 4)})"


def _parse_element(el: object) -> Optional[HealthcareFacility]:
    if not isinstance(el, dict):
        return None
    tags = el.get("tags", {})
    if not isinstance(tags, dict):
        return None
    element_id = el.get("id")
    if not _valid_element_id(element_id):
        return None
    name = tags.get("name")
    if not isinstance(name, str) or not name.strip():
        return None
    coordinates = _element_coordinates(el)
    if coordinates is None:
        return None
    lat, lon = coordinates
    ftype = _facility_type(tags, name)
    if ftype is None:
        return None
    city = _tag_text(tags, "addr:city", "addr:subdistrict")
    return HealthcareFacility(
        id=f"osm-{element_id}",
        name=name.strip(),
        type=ftype,
        is_24_hours=_is_24_hours(tags),
        has_emergency_room=_has_emergency_room(tags),
        phone_number=_tag_text(tags, "phone", "contact:phone"),
        address=_address(tags, city, lat, lon),
        city=city,
        latitude=float(lat),
        longitude=float(lon),
        verified_bpom=False,
        source=OSM_SOURCE
    )


def parse_overpass_elements(
    elements: list, facility_type: Optional[FacilityType] = None
) -> List[HealthcareFacility]:
    facilities = [f for f in (_parse_element(el) for el in elements) if f is not None]
    if facility_type is None:
        return facilities
    return [facility for facility in facilities if facility.type == facility_type]
