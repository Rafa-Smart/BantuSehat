import logging
from typing import Optional, List, Dict, Any
from app.application.dtos.wound_dtos import WoundScanInput, WoundScanOutput
from app.domain.entities.wound_record import WoundScanRecord, WoundHealingPhase
from app.domain.repositories.base_wound_repository import BaseWoundRepository
from app.domain.repositories.base_wound_classifier_gateway import BaseWoundClassifierGateway
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.infrastructure.vision.heatmap_generator import HeatmapGenerator
from app.infrastructure.standards.wound_taxonomy import (
    WOUND_TAXONOMY,
    ANTI_MYTH_WARNINGS,
    generate_first_aid_steps
)

logger = logging.getLogger(__name__)

LEGAL_MEDICAL_DISCLAIMER = (
    "PEMBERITAHUAN MEDIS RESMI (UU Kesehatan No. 17/2023): Hasil evaluasi WoundScan ini "
    "merupakan panduan pertolongan pertama terotomasi berbasis kecerdasan buatan, BUKAN pengganti "
    "tindakan bedah atau diagnosis dokter. Untuk luka bakar luas, luka tembus dalam, perdarahan hebat, "
    "atau luka bernanah, segera datangi IGD atau fasilitas kesehatan terdekat."
)

class AnalyzeWoundUseCase:
    """
    Fat Use Case untuk analisis komprehensif luka dan pertolongan pertama (WoundScan):
    1. EXIF Stripping & Quality Gate (UU PDP No. 27/2022).
    2. Inferensi Vision Klasifikasi Luka & Tanda Infeksi.
    3. Penyusunan Langkah Pertolongan Pertama (First Aid) & Anti-Mitos Kemenkes.
    4. Pengambilan Sitasi Ilmiah RAG Kemenkes RI.
    5. Persistensi ke database Supabase public.wound_records.
    """

    def __init__(
        self,
        classifier_gateway: BaseWoundClassifierGateway,
        wound_repository: BaseWoundRepository,
        knowledge_repository: Optional[BaseKnowledgeRepository] = None
    ):
        self._classifier = classifier_gateway
        self._wound_repo = wound_repository
        self._knowledge_repo = knowledge_repository

    async def execute(self, input_dto: WoundScanInput) -> WoundScanOutput:
        if not input_dto.image_bytes:
            raise ValueError("Berkas foto luka tidak ditemukan atau kosong.")

        # 1. EXIF Stripping & Normalisasi Citra (UU PDP No. 27/2022)
        sanitized_bytes, base_img = HeatmapGenerator.strip_exif_and_normalize(input_dto.image_bytes)

        # 2. Quality Gate Check
        is_quality_ok, quality_message = HeatmapGenerator.check_image_quality(base_img)
        if not is_quality_ok:
            raise ValueError(f"Kualitas foto luka tidak memenuhi syarat klinis: {quality_message}")

        # 3. Vision Inference
        wound_type, healing_phase, min_days, max_days, infection_signs, tetanus_risk, raw_meta = (
            await self._classifier.classify_wound(sanitized_bytes)
        )

        wound_key = raw_meta.get("wound_type_key", "cut_superficial")
        tax_info = WOUND_TAXONOMY.get(wound_key, WOUND_TAXONOMY["cut_superficial"])
        emergency_level = tax_info["emergency_level"]

        # Jika ada komplikasi infeksi atau tetanus, naikkan tingkat kedaruratan minimum ke yellow
        if infection_signs or tetanus_risk:
            if emergency_level == "green":
                emergency_level = "yellow"

        # 4. Generate Structured First Aid Steps & Anti-Myth Warnings
        first_aid_objs = generate_first_aid_steps(
            wound_key=wound_key,
            infection_signs=infection_signs,
            tetanus_risk=tetanus_risk
        )

        # 5. RAG Kemenkes Retrieval
        citations = []
        if self._knowledge_repo:
            try:
                query_vec = [0.0] * 768
                citations = await self._knowledge_repo.match_guidelines(
                    query_embedding=query_vec,
                    match_threshold=0.30,
                    match_count=2,
                    filter_topic="tatalaksana_luka_kemenkes"
                )
            except Exception as e:
                logger.warning(f"Gagal mengambil sitasi RAG luka: {e}")

        # 6. Susun Clinical Summary
        summary = (
            f"Teridentifikasi: {wound_type}. Berada dalam {healing_phase.value.capitalize()} Phase "
            f"dengan estimasi waktu pemulihan {min_days}–{max_days} hari. "
        )
        if infection_signs:
            summary += "⚠️ Terdapat tanda-tanda infeksi bakteri aktif (pus/nanah). Segera konsultasikan ke dokter. "
        if tetanus_risk:
            summary += "🚨 PERINGATAN RISIKO TETANUS: Wajib evaluasi suntik ATS/TT ke faskes dalam <24 jam. "

        # 7. Persistensi ke Supabase public.wound_records
        first_aid_dicts: List[Dict[str, Any]] = [
            {
                "step_number": s.step_number,
                "title": s.title,
                "instruction": s.instruction,
                "warning": s.warning,
                "is_do_not": s.is_do_not
            }
            for s in first_aid_objs
        ]

        record = WoundScanRecord(
            user_id=input_dto.user_id,
            consultation_id=input_dto.consultation_id,
            wound_type=wound_type,
            healing_phase=healing_phase,
            estimated_healing_min_days=min_days,
            estimated_healing_max_days=max_days,
            infection_signs=infection_signs,
            first_aid_steps=first_aid_dicts,
            image_path=f"wounds/{input_dto.user_id}/original.jpg"
        )
        saved_id = await self._wound_repo.save_wound_record(record)

        return WoundScanOutput(
            record_id=saved_id,
            user_id=input_dto.user_id,
            wound_type=wound_type,
            healing_phase=healing_phase,
            estimated_healing_min_days=min_days,
            estimated_healing_max_days=max_days,
            infection_signs=infection_signs,
            tetanus_risk=tetanus_risk,
            emergency_level=emergency_level,
            clinical_summary=summary.strip(),
            first_aid_steps=first_aid_objs,
            anti_myth_warnings=ANTI_MYTH_WARNINGS,
            medical_disclaimer=LEGAL_MEDICAL_DISCLAIMER,
            citations=citations
        )
