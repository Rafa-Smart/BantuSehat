"""Radar composition: nearby facilities (Supabase + OpenStreetMap) and geocoding."""

from functools import lru_cache

from app.application.use_cases.find_nearby_facilities import FindNearbyFacilitiesUseCase
from app.application.use_cases.geocode_address import GeocodeAddressUseCase
from app.composition.clinical import get_medicine_repository
from app.composition.core import get_supabase_client
from app.infrastructure.database.supabase_facility_repository import SupabaseFacilityRepository
from app.infrastructure.spatial.nominatim_geocoding_gateway import NominatimGeocodingGateway
from app.infrastructure.spatial.osm_overpass_gateway import OsmOverpassGateway


def get_facility_repository() -> SupabaseFacilityRepository:
    client = get_supabase_client()
    return SupabaseFacilityRepository(client)


@lru_cache()
def get_osm_gateway() -> OsmOverpassGateway:
    return OsmOverpassGateway()


@lru_cache()
def get_geocoding_gateway() -> NominatimGeocodingGateway:
    return NominatimGeocodingGateway()


async def get_find_nearby_facilities_use_case() -> FindNearbyFacilitiesUseCase:
    fac_repo = get_facility_repository()
    osm_gw = get_osm_gateway()
    med_repo = get_medicine_repository()
    return FindNearbyFacilitiesUseCase(
        facility_repo=fac_repo,
        osm_gateway=osm_gw,
        medicine_repo=med_repo
    )


async def get_geocode_address_use_case() -> GeocodeAddressUseCase:
    geo_gw = get_geocoding_gateway()
    return GeocodeAddressUseCase(geocoding_gateway=geo_gw)
