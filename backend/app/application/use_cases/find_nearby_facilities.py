import asyncio
import logging
import urllib.parse
from typing import List, Optional, Set
from app.domain.entities.facility import HealthcareFacility, FacilityType
from app.domain.repositories.base_facility_repository import BaseFacilityRepository, BaseOverpassGateway
from app.domain.repositories.base_medicine_repository import BaseMedicineRepository
from app.infrastructure.spatial.haversine_calculator import HaversineCalculator
from app.application.dtos.radar_dtos import (
    RadarQueryInput,
    RadarQueryOutput,
    HealthcareFacilityDTO,
    PharmacyProductLinkDTO
)

logger = logging.getLogger("healty.find_nearby_facilities")

# Daftar obat keras umum yang wajib resep dan dilarang beli bebas daring
KNOWN_PRESCRIPTION_KEYWORDS = {
    "amoxicillin", "amoksisilin", "ciprofloxacin", "azithromycin", "cefixime",
    "gentamicin", "tetanus", "ats", "serum", "captopril", "amlodipine",
    "metformin", "glimepiride", "salep perak sulfadiazin", "silver sulfadiazine",
    "asam mefenamat", "tramadol", "dexamethasone", "prednisone"
}

class FindNearbyFacilitiesUseCase:
    """
    Fat Use Case:
    1. Melakukan pencarian hybrid (Local Supabase + Live OpenStreetMap Overpass).
    2. Deduplikasi berbasis nama dan kedekatan koordinat (<100m).
    3. Kalkulasi jarak presisi Haversine & estimasi waktu tempuh.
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
            except ValueError:
                parsed_type = None

        radius_meters = int(inp.radius_km * 1000)

        # 1. PENCARIAN SUNGGUHAN SECARA PARALEL (Supabase DB + Live OSM Overpass)
        local_task = self.facility_repo.find_facilities(
            inp.latitude, inp.longitude, inp.radius_km, parsed_type
        )
        osm_task = self.osm_gateway.search_nearby(
            inp.latitude, inp.longitude, radius_meters, parsed_type
        )

        results = await asyncio.gather(local_task, osm_task, return_exceptions=True)

        local_facilities: List[HealthcareFacility] = []
        if isinstance(results[0], list):
            local_facilities = results[0]
        elif isinstance(results[0], Exception):
            logger.warning(f"Error pada query repositori lokal: {results[0]}")

        osm_facilities: List[HealthcareFacility] = []
        if isinstance(results[1], list):
            osm_facilities = results[1]
        elif isinstance(results[1], Exception):
            logger.warning(f"Error pada query live OSM Overpass: {results[1]}")

        # 2. GABUNGKAN & DEDUPLIKASI CERDAS
        merged = self._merge_and_deduplicate(local_facilities, osm_facilities)

        # 3. KALKULASI HAVERSINE DISTANCE & ESTIMASI DURASI
        scored_facilities: List[HealthcareFacilityDTO] = []
        for fac in merged:
            dist_km = HaversineCalculator.calculate_distance(
                inp.latitude, inp.longitude, fac.latitude, fac.longitude
            )
            # Filter hanya yang berada dalam radius maksimal
            if dist_km > inp.radius_km:
                continue

            # Filter opsi tambahan
            if inp.only_open_24h and not fac.is_24_hours:
                continue
            if inp.only_emergency and not fac.has_emergency_room:
                continue

            duration_mins = HaversineCalculator.estimate_travel_duration(dist_km)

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
                estimated_duration_mins=duration_mins,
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
            if fac.has_emergency_room and fac.is_24_hours:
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
            recommended_medicines=recommended_medicines
        )

    def _merge_and_deduplicate(
        self,
        local_list: List[HealthcareFacility],
        osm_list: List[HealthcareFacility]
    ) -> List[HealthcareFacility]:
        """
        Menggabungkan hasil database internal dan OSM live.
        Jika nama mirip dan koordinat sangat dekat (<100 meter), gunakan data database lokal terverifikasi.
        """
        combined: List[HealthcareFacility] = list(local_list)
        for osm_fac in osm_list:
            is_duplicate = False
            for loc_fac in local_list:
                dist = HaversineCalculator.calculate_distance(
                    osm_fac.latitude, osm_fac.longitude, loc_fac.latitude, loc_fac.longitude
                )
                if dist < 0.1:  # < 100 meter
                    is_duplicate = True
                    break
                # Cek kemiripan nama faskes utama
                if osm_fac.name.lower().strip() == loc_fac.name.lower().strip():
                    is_duplicate = True
                    break
            if not is_duplicate:
                combined.append(osm_fac)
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

            # Cek apakah obat tergolong obat keras
            is_prescription = any(pk in clean_kw.lower() for pk in KNOWN_PRESCRIPTION_KEYWORDS)
            drug_class = "Keras" if is_prescription else "Bebas"
            can_purchase_online = not is_prescription

            if can_purchase_online:
                encoded = urllib.parse.quote(clean_kw)
                k24_link = f"https://www.k24klik.com/cari/{encoded}"
                goapotik_link = f"https://www.goapotik.com/cari?query={encoded}"
                notice = "Obat Bebas/Bebas Terbatas resmi berizin BPOM. Dapat dibeli langsung di apotek terdekat atau platform tele-farmasi berlisensi PSEF."
            else:
                k24_link = None
                goapotik_link = None
                notice = "⚠️ OBAT KERAS (LINGKARAN MERAH K): Wajib resep dokter! Pembelian mandiri secara bebas dilarang oleh regulasi BPOM. Silakan konsultasi ke faskes/dokter terdekat."

            links.append(
                PharmacyProductLinkDTO(
                    generic_name=clean_kw,
                    brand_names=[],
                    drug_class=drug_class,
                    can_purchase_online=can_purchase_online,
                    is_prescription_required=is_prescription,
                    regulatory_notice=notice,
                    k24klik_url=k24_link,
                    goapotik_url=goapotik_link
                )
            )

        return links
