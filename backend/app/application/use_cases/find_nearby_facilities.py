import asyncio
import logging
import math
import re
import urllib.parse
from typing import List, Optional, Set
from app.domain.entities.facility import HealthcareFacility, FacilityType
from app.domain.entities.medicine import DrugClass
from app.domain.repositories.base_facility_repository import BaseFacilityRepository, BaseOverpassGateway
from app.domain.repositories.base_medicine_repository import BaseMedicineRepository
from app.domain.services.haversine_calculator import HaversineCalculator
from app.core.errors import ThirdPartyServiceError
from app.application.dtos.radar_dtos import (
    RadarQueryInput,
    RadarQueryOutput,
    HealthcareFacilityDTO,
    PharmacyProductLinkDTO
)

logger = logging.getLogger("healty.find_nearby_facilities")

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
        parsed_type: Optional[FacilityType] = None
        if inp.facility_type:
            try:
                parsed_type = FacilityType(inp.facility_type.lower())
            except ValueError as exc:
                raise ValueError("Jenis fasilitas tidak dikenal.") from exc

        if (not math.isfinite(inp.latitude) or not -90 <= inp.latitude <= 90
                or not math.isfinite(inp.longitude) or not -180 <= inp.longitude <= 180):
            raise ValueError("Koordinat lokasi tidak valid.")
        if not math.isfinite(inp.radius_km) or not 0.5 <= inp.radius_km <= 50:
            raise ValueError("Radius pencarian harus 0,5–50 km.")

        radius_meters = int(inp.radius_km * 1000)

        # 1. PENCARIAN SUNGGUHAN SECARA PARALEL (Supabase DB + Live OSM Overpass)
        local_task = self.facility_repo.find_facilities(
            inp.latitude, inp.longitude, inp.radius_km, parsed_type
        )
        osm_task = self.osm_gateway.search_nearby(
            inp.latitude, inp.longitude, radius_meters, parsed_type
        )

        results = await asyncio.gather(local_task, osm_task, return_exceptions=True)

        source_errors = [
            result if isinstance(result, Exception)
            else ValueError("Provider fasilitas mengembalikan format non-list.")
            for result in results
            if isinstance(result, Exception) or not isinstance(result, list)
        ]
        if len(source_errors) == len(results):
            # Empty results are valid only when at least one provider answered.
            raise ThirdPartyServiceError(
                "Pencarian fasilitas tidak tersedia karena semua sumber data gagal."
            ) from source_errors[0]

        data_warnings = []
        if isinstance(results[0], Exception) or not isinstance(results[0], list):
            data_warnings.append(
                "Direktori fasilitas terverifikasi Kemenkes tidak tersedia; hasil hanya mencakup OpenStreetMap."
            )
        elif not results[0]:
            data_warnings.append(
                "Direktori resmi tidak mengembalikan fasilitas terverifikasi untuk pencarian ini. "
                "Hasil OpenStreetMap (jika ada) bersumber dari komunitas dan tidak membuktikan "
                "kelengkapan fasilitas atau status IGD/jam buka."
            )
        if isinstance(results[1], Exception) or not isinstance(results[1], list):
            data_warnings.append(
                "OpenStreetMap tidak tersedia; hasil hanya mencakup direktori fasilitas terverifikasi."
            )

        local_facilities: List[HealthcareFacility] = []
        if isinstance(results[0], list):
            local_facilities = results[0]
        elif isinstance(results[0], Exception):
            logger.warning("Query repositori fasilitas gagal (%s).", type(results[0]).__name__)

        osm_facilities: List[HealthcareFacility] = []
        if isinstance(results[1], list):
            osm_facilities = results[1]
        elif isinstance(results[1], Exception):
            logger.warning("Query OSM Overpass gagal (%s).", type(results[1]).__name__)

        # 2. GABUNGKAN & DEDUPLIKASI CERDAS
        merged = self._merge_and_deduplicate(local_facilities, osm_facilities)

            # 3. KALKULASI JARAK GARIS LURUS. Tanpa routing engine, waktu tempuh unknown.
        scored_facilities: List[HealthcareFacilityDTO] = []
        for fac in merged:
            dist_km = HaversineCalculator.calculate_distance(
                inp.latitude, inp.longitude, fac.latitude, fac.longitude
            )
            # Filter hanya yang berada dalam radius maksimal
            if dist_km > inp.radius_km:
                continue

            # Filter opsi tambahan
            if inp.only_open_24h and fac.is_24_hours is not True:
                continue
            if inp.only_emergency:
                if (fac.has_emergency_room is not True
                        or not fac.source.startswith("Terverifikasi Kemenkes;")):
                    continue

            dto = HealthcareFacilityDTO(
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
            scored_facilities.append(dto)

        # Urutkan berdasarkan jarak terdekat (ASC)
        scored_facilities.sort(key=lambda x: x.distance_km)

        # 4. CARI FASKES GAWAT DARURAT TERDEKAT (IGD 24 JAM)
        nearest_emergency: Optional[HealthcareFacilityDTO] = None
        for fac in scored_facilities:
            if (fac.has_emergency_room is True and fac.is_24_hours is True
                    and fac.source.startswith("Terverifikasi Kemenkes;")):
                nearest_emergency = fac
                break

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

            matches = []
            if self.medicine_repo is not None:
                try:
                    candidates = await self.medicine_repo.search_by_keyword(clean_kw, limit=10)
                    normalized_query = self._normalize_medicine_name(clean_kw)
                    matches = [
                        medicine for medicine in candidates
                        if normalized_query and normalized_query in {
                            self._normalize_medicine_name(medicine.generic_name),
                            *(self._normalize_medicine_name(brand) for brand in medicine.brand_names),
                        }
                    ]
                except Exception as exc:
                    logger.warning("Katalog obat tidak dapat diverifikasi (%s).", type(exc).__name__)

            # Ambiguous, unknown, or unavailable catalog entries never receive a buy link.
            classes = {(m.drug_class, m.is_prescription_required) for m in matches}
            medicine = matches[0] if matches and len(classes) == 1 else None
            verified = medicine is not None
            # Catalog classification alone is not enough to verify a seller or exact SKU.
            can_purchase_online = False
            is_prescription = bool(verified and medicine.is_prescription_required) or bool(
                verified and medicine.drug_class == DrugClass.KERAS
            )

            if not verified:
                name = clean_kw
                drug_class = "Belum terverifikasi"
                brand_names = []
                k24_link = None
                goapotik_link = None
                notice = (
                    "Status obat ini tidak ditemukan atau tidak dapat dipastikan dari katalog. "
                    "Jangan membeli berdasarkan saran otomatis; tanyakan kepada apoteker atau dokter."
                )
            else:
                name = medicine.generic_name
                drug_class = medicine.drug_class.value
                brand_names = medicine.brand_names
                k24_link = None
                goapotik_link = None
                notice = (
                    "Ini hanya informasi registrasi/katalog. Aplikasi tidak memvalidasi stok, "
                    "penjual, atau kecocokan resep; konfirmasikan kepada apoteker/dokter."
                )

            links.append(
                PharmacyProductLinkDTO(
                    generic_name=name,
                    brand_names=brand_names,
                    drug_class=drug_class,
                    can_purchase_online=can_purchase_online,
                    is_prescription_required=is_prescription,
                    regulatory_notice=notice,
                    k24klik_url=k24_link,
                    goapotik_url=goapotik_link,
                    bpom_registration_number=medicine.bpom_registration_number if verified else None,
                    source_url=medicine.source_url if verified else None,
                    verified_at=medicine.verified_at if verified else None,
                    registration_expires_at=(
                        medicine.registration_expires_at if verified else None
                    ),
                )
            )

        return links

    @staticmethod
    def _normalize_medicine_name(value: str) -> str:
        normalized = value.casefold().strip()
        normalized = re.sub(
            r"\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ug|g|ml|iu|meq|%)\b", " ", normalized
        )
        return re.sub(r"[^a-z0-9]+", " ", normalized).strip()
