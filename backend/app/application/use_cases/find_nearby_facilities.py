import asyncio
import logging
import math
import re
import urllib.parse
from typing import List, Optional, Set
from app.domain.entities.facility import HealthcareFacility, FacilityType
from app.domain.entities.medicine import Medicine
from app.domain.repositories.base_facility_repository import (
    BaseFacilityRepository, BaseOverpassGateway, IncompleteFacilityCoverage,
)
from app.domain.repositories.base_medicine_repository import BaseMedicineRepository
from app.domain.services.haversine_calculator import HaversineCalculator
from app.core.errors import ThirdPartyServiceError
from app.application.dtos.radar_dtos import (
    RadarQueryInput,
    RadarQueryOutput,
    HealthcareFacilityDTO,
    PharmacyProductLinkDTO
)
from app.application.use_cases.radar.radar_medicine_links import (
    build_medicine_link,
    match_catalog_entries,
    normalize_medicine_name,
)

logger = logging.getLogger("healty.find_nearby_facilities")

OFFICIAL_SOURCE_PREFIX = "Terverifikasi Kemenkes;"
NO_OFFICIAL_RESULTS_WARNING = (
    "Direktori resmi tidak mengembalikan fasilitas terverifikasi untuk pencarian ini. "
    "Hasil OpenStreetMap (jika ada) bersumber dari komunitas dan tidak membuktikan "
    "kelengkapan fasilitas atau status IGD/jam buka."
)


def _is_list_result(result: object) -> bool:
    return isinstance(result, list)


def _parse_facility_type(raw_type: Optional[str]) -> Optional[FacilityType]:
    if not raw_type:
        return None
    try:
        return FacilityType(raw_type.lower())
    except ValueError as exc:
        raise ValueError("Jenis fasilitas tidak dikenal.") from exc


def _validate_query(inp: RadarQueryInput) -> None:
    if (not math.isfinite(inp.latitude) or not -90 <= inp.latitude <= 90
            or not math.isfinite(inp.longitude) or not -180 <= inp.longitude <= 180):
        raise ValueError("Koordinat lokasi tidak valid.")
    if not math.isfinite(inp.radius_km) or not 0.5 <= inp.radius_km <= 50:
        raise ValueError("Radius pencarian harus 0,5–50 km.")
    if inp.name_query is not None and len(inp.name_query) > MAX_NAME_QUERY_LENGTH:
        raise ValueError("Nama fasilitas maksimal 60 karakter.")


MAX_NAME_QUERY_LENGTH = 60


def _compact(value: str) -> str:
    """Huruf/angka saja, huruf kecil: 'R.S.  Mata' dan 'rs mata' dianggap sama."""
    return re.sub(r"[\W_]+", "", value.casefold())


def _name_matches(fac: HealthcareFacility, compact_query: str) -> bool:
    return not compact_query or compact_query in _compact(fac.name)


def _raise_if_all_sources_failed(results: list) -> None:
    source_errors = [
        result if isinstance(result, Exception)
        else ValueError("Provider fasilitas mengembalikan format non-list.")
        for result in results
        if isinstance(result, Exception) or not _is_list_result(result)
    ]
    if len(source_errors) == len(results) and not any(
        isinstance(result, IncompleteFacilityCoverage) and result.facilities
        for result in results
    ):
        # Empty results are valid only when at least one provider answered.
        raise ThirdPartyServiceError(
            "Pencarian fasilitas tidak tersedia karena semua sumber data gagal."
        ) from source_errors[0]


def _build_data_warnings(local_result: object, osm_result: object) -> List[str]:
    warnings: List[str] = []
    if not _is_list_result(local_result):
        warnings.append(
            "Direktori fasilitas terverifikasi Kemenkes tidak tersedia; hasil hanya mencakup OpenStreetMap."
        )
    elif not local_result:
        warnings.append(NO_OFFICIAL_RESULTS_WARNING)
    if isinstance(osm_result, IncompleteFacilityCoverage):
        warnings.append(
            "Cakupan OpenStreetMap pada radius ini belum lengkap. "
            "Sebagian fasilitas masih ditampilkan dari pencarian terakhir di area ini."
        )
    elif not _is_list_result(osm_result):
        warnings.append(
            "OpenStreetMap tidak tersedia; hasil hanya mencakup direktori fasilitas terverifikasi."
        )
    return warnings


def _usable_facilities(result: object, failure_message: str) -> List[HealthcareFacility]:
    if _is_list_result(result):
        return result
    if isinstance(result, IncompleteFacilityCoverage):
        return result.facilities
    if isinstance(result, Exception):
        logger.warning(failure_message, type(result).__name__)
    return []


def _passes_filters(fac: HealthcareFacility, dist_km: float, inp: RadarQueryInput) -> bool:
    if dist_km > inp.radius_km:
        return False
    if inp.only_open_24h and fac.is_24_hours is not True:
        return False
    if inp.only_emergency and (
            fac.has_emergency_room is not True or not fac.source.startswith(OFFICIAL_SOURCE_PREFIX)):
        return False
    return True


def _to_dto(fac: HealthcareFacility, dist_km: float) -> HealthcareFacilityDTO:
    return HealthcareFacilityDTO(
        id=fac.id,
        name=fac.name,
        type=fac.type.value,
        is_24_hours=fac.is_24_hours,
        has_emergency_room=fac.has_emergency_room,
        phone_number=fac.phone_number,
        address=fac.address,
        city=fac.city,
        latitude=fac.latitude,
        longitude=fac.longitude,
        distance_km=dist_km,
        estimated_duration_mins=None,
        google_maps_url=fac.google_maps_directions_url,
        emergency_phone_url=fac.emergency_phone_url,
        source=fac.source
    )


def _score_facilities(
    merged: List[HealthcareFacility], inp: RadarQueryInput
) -> List[HealthcareFacilityDTO]:
    """Jarak garis lurus Haversine, filter radius/opsi, urut jarak ASC (stabil untuk jarak sama)."""
    scored: List[HealthcareFacilityDTO] = []
    compact_query = _compact(inp.name_query or "")
    for fac in merged:
        if not _name_matches(fac, compact_query):
            continue
        dist_km = HaversineCalculator.calculate_distance(
            inp.latitude, inp.longitude, fac.latitude, fac.longitude
        )
        if _passes_filters(fac, dist_km, inp):
            scored.append(_to_dto(fac, dist_km))
    scored.sort(key=lambda x: x.distance_km)
    return scored


def _nearest_emergency(scored: List[HealthcareFacilityDTO]) -> Optional[HealthcareFacilityDTO]:
    for fac in scored:
        if (fac.has_emergency_room is True and fac.is_24_hours is True
                and fac.source.startswith(OFFICIAL_SOURCE_PREFIX)):
            return fac
    return None

class FindNearbyFacilitiesUseCase:
    """
    Fat Use Case:
    1. Melakukan pencarian hybrid (Local Supabase + Live OpenStreetMap Overpass).
    2. Deduplikasi berbasis nama dan kedekatan koordinat (<100m).
    3. Kalkulasi jarak garis lurus presisi Haversine; waktu tempuh jalan tetap unknown tanpa routing engine.
    4. Menyaring faskes IGD 24 Jam terdekat.
    5. Menjalankan BPOM Drug Guard untuk mengamankan link pembelian obat.
    """

    def __init__(
        self,
        facility_repo: BaseFacilityRepository,
        osm_gateway: BaseOverpassGateway,
        medicine_repo: Optional[BaseMedicineRepository] = None
    ):
        self.facility_repo = facility_repo
        self.osm_gateway = osm_gateway
        self.medicine_repo = medicine_repo

    async def execute(self, inp: RadarQueryInput) -> RadarQueryOutput:
        parsed_type = _parse_facility_type(inp.facility_type)
        _validate_query(inp)
        radius_meters = int(inp.radius_km * 1000)

        # 1. PENCARIAN SUNGGUHAN SECARA PARALEL (Supabase DB + Live OSM Overpass)
        local_task = self.facility_repo.find_facilities(
            inp.latitude, inp.longitude, inp.radius_km, parsed_type
        )
        osm_task = self.osm_gateway.search_nearby(
            inp.latitude, inp.longitude, radius_meters, parsed_type
        )
        results = await asyncio.gather(local_task, osm_task, return_exceptions=True)
        _raise_if_all_sources_failed(results)

        data_warnings = _build_data_warnings(results[0], results[1])
        local_facilities = _usable_facilities(
            results[0], "Query repositori fasilitas gagal (%s)."
        )
        osm_facilities = _usable_facilities(results[1], "Query OSM Overpass gagal (%s).")

        # 2. GABUNGKAN & DEDUPLIKASI CERDAS
        merged = self._merge_and_deduplicate(local_facilities, osm_facilities)

        # 3. KALKULASI JARAK GARIS LURUS. Tanpa routing engine, waktu tempuh unknown.
        scored_facilities = _score_facilities(merged, inp)

        # 4. CARI FASKES GAWAT DARURAT TERDEKAT (IGD 24 JAM)
        nearest_emergency = _nearest_emergency(scored_facilities)

        # 5. BPOM DRUG GUARD & E-PHARMACY LINK GENERATION
        recommended_medicines: List[PharmacyProductLinkDTO] = []
        if inp.medicine_keywords:
            recommended_medicines = await self._generate_bpom_medicine_links(inp.medicine_keywords)

        return RadarQueryOutput(
            user_latitude=inp.latitude,
            user_longitude=inp.longitude,
            radius_km=inp.radius_km,
            total_found=len(scored_facilities),
            facilities=scored_facilities,
            emergency_facility=nearest_emergency,
            recommended_medicines=recommended_medicines,
            data_warnings=data_warnings,
        )

    def _merge_and_deduplicate(
        self,
        local_list: List[HealthcareFacility],
        osm_list: List[HealthcareFacility]
    ) -> List[HealthcareFacility]:
        """
        Menggabungkan hasil database internal dan OSM live.
        Hanya gabungkan fasilitas yang namanya sama dan koordinatnya sangat dekat
        (<100 meter); lokasi berbeda atau nama berbeda tetap ditampilkan.
        """
        def normalize_name(value: str) -> str:
            return re.sub(r"\s+", " ", re.sub(r"[^\w]+", " ", value.casefold())).strip()

        combined: List[HealthcareFacility] = list(local_list)
        for candidate in osm_list:
            candidate_name = normalize_name(candidate.name)
            duplicate = any(
                candidate_name == normalize_name(existing.name)
                and HaversineCalculator.calculate_distance(
                    candidate.latitude, candidate.longitude,
                    existing.latitude, existing.longitude,
                ) < 0.1
                for existing in combined
            )
            if not duplicate:
                combined.append(candidate)
        return combined

    async def _generate_bpom_medicine_links(
        self,
        keywords: List[str]
    ) -> List[PharmacyProductLinkDTO]:
        links: List[PharmacyProductLinkDTO] = []
        seen_names: Set[str] = set()

        for kw in keywords:
            clean_kw = kw.strip()
            if not clean_kw or clean_kw.lower() in seen_names:
                continue
            seen_names.add(clean_kw.lower())
            matches = await self._lookup_catalog_matches(clean_kw)
            links.append(build_medicine_link(clean_kw, matches))

        return links

    async def _lookup_catalog_matches(self, clean_kw: str) -> List[Medicine]:
        if self.medicine_repo is None:
            return []
        try:
            candidates = await self.medicine_repo.search_by_keyword(clean_kw, limit=10)
            return match_catalog_entries(clean_kw, candidates)
        except Exception as exc:
            logger.warning("Katalog obat tidak dapat diverifikasi (%s).", type(exc).__name__)
            return []

    @staticmethod
    def _normalize_medicine_name(value: str) -> str:
        return normalize_medicine_name(value)
