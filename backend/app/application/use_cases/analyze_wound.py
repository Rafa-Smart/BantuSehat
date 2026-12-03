import logging
import uuid
from typing import Optional, List, Dict, Any, Callable
from app.application.dtos.wound_dtos import WoundScanInput, WoundScanOutput
from app.domain.entities.wound_record import WoundScanRecord, WoundHealingPhase
from app.domain.repositories.base_wound_repository import BaseWoundRepository
from app.domain.repositories.base_wound_classifier_gateway import BaseWoundClassifierGateway
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.domain.repositories.base_medical_image_processor import BaseMedicalImageProcessor
from app.domain.repositories.base_medical_scan_storage import BaseMedicalScanStorage
from app.domain.services.wound_taxonomy import (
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
        knowledge_repository: Optional[BaseKnowledgeRepository] = None,
        embedding_generator: Optional[Callable[[str], List[float]]] = None,
        image_processor: Optional[BaseMedicalImageProcessor] = None,
        scan_storage: Optional[BaseMedicalScanStorage] = None,
    ):
        self._classifier = classifier_gateway
        self._wound_repo = wound_repository
        self._knowledge_repo = knowledge_repository
        self._embedding_generator = embedding_generator
        self._image_processor = image_processor
        self._scan_storage = scan_storage

    async def execute(self, input_dto: WoundScanInput) -> WoundScanOutput:
        if not input_dto.image_bytes:
            raise ValueError("Berkas foto luka tidak ditemukan atau kosong.")
        if input_dto.patient_notes is not None and len(input_dto.patient_notes) > 2000:
            raise ValueError("Catatan luka maksimal 2.000 karakter.")

        # 1. EXIF Stripping & Normalisasi Citra (UU PDP No. 27/2022)
        if self._image_processor is None:
            raise RuntimeError("Image processor tidak dikonfigurasi.")
        sanitized_bytes, base_img = self._image_processor.strip_exif_and_normalize(input_dto.image_bytes)

        # 2. Quality Gate Check
        is_quality_ok, quality_message = self._image_processor.check_image_quality(base_img)
        if not is_quality_ok:
            raise ValueError(f"Kualitas foto luka tidak memenuhi syarat klinis: {quality_message}")

        # 3. Vision Inference
        patient_context = (input_dto.patient_notes or "").strip() or None
        wound_type, healing_phase, min_days, max_days, infection_signs, tetanus_risk, raw_meta = (
            await self._classifier.classify_wound(
                sanitized_bytes, patient_context=patient_context
            )
        )

        wound_key = raw_meta.get("wound_type_key")
        if wound_key not in WOUND_TAXONOMY:
            raise ValueError("Klasifikasi tipe luka tidak dikenali; hasil scan tidak dapat diproses.")
        tax_info = WOUND_TAXONOMY[wound_key]
        emergency_level = tax_info["emergency_level"]
        # Treat the taxonomy flag as a prompt for clinician assessment. A photo
        # cannot determine vaccine history or the need for tetanus prophylaxis.
        tetanus_assessment_recommended = bool(tetanus_risk or tax_info["tetanus_risk"])

        # If the model suggests infection or a wound type needs tetanus review,
        # never downgrade its minimum care priority.
        if infection_signs or tetanus_assessment_recommended:
            if emergency_level == "green":
                emergency_level = "yellow"

        # 4. Generate Structured First Aid Steps & Anti-Myth Warnings
        first_aid_objs = generate_first_aid_steps(
            wound_key=wound_key,
            infection_signs=infection_signs,
            tetanus_risk=tetanus_assessment_recommended
        )

        # 5. RAG Kemenkes Retrieval
        citations = []
        if self._knowledge_repo:
            try:
                if self._embedding_generator is None:
                    raise RuntimeError("Embedding klinis tidak dikonfigurasi; retrieval dilewati.")
                query_text = (
                    f"Tatalaksana luka yang tampak: {wound_type}; "
                    f"indikasi penilaian kemungkinan infeksi {infection_signs}; "
                    f"perlu evaluasi pencegahan tetanus {tetanus_assessment_recommended}; "
                    f"temuan visual model {raw_meta}; "
                    f"catatan tambahan pasien {input_dto.patient_notes or 'tidak ada'}"
                )
                query_vec = self._embedding_generator(query_text)
                if not query_vec:
                    raise RuntimeError("Embedding klinis kosong; retrieval dilewati.")
                citations = await self._knowledge_repo.match_guidelines(
                    query_embedding=query_vec,
                    match_threshold=0.30,
                    match_count=2,
                    filter_topic="tatalaksana_luka_kemenkes"
                )
            except Exception as e:
                logger.warning("Gagal mengambil sitasi RAG luka (%s).", type(e).__name__)

        # 6. Susun Clinical Summary
        visual_description = raw_meta.get("clinical_description")
        if not isinstance(visual_description, str) or len(visual_description.strip()) < 20:
            raise ValueError("Deskripsi temuan visual luka tidak cukup lengkap untuk ditampilkan dengan aman.")
        visual_description = " ".join(visual_description.strip().split())
        summary = (
            f"Temuan yang tampak pada foto: {visual_description} "
            f"Pola visual paling menyerupai: {wound_type}. "
            "Fase penyembuhan dan lama pemulihan belum dapat ditentukan dari satu foto. "
        )
        if patient_context:
            summary += "Catatan pasien ikut dipertimbangkan sebagai riwayat, bukan sebagai temuan visual. "
        if infection_signs:
            summary += "Model melihat tanda yang dapat sesuai infeksi; foto tidak dapat memastikan diagnosis. Minta penilaian tenaga kesehatan. "
        if tetanus_assessment_recommended:
            summary += (
                "Jenis luka ini perlu dinilai untuk pencegahan tetanus. Tenaga kesehatan menentukan kebutuhan "
                "vaksin atau imunoglobulin berdasarkan kondisi luka dan riwayat imunisasi. "
            )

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

        image_path = None
        if self._scan_storage is not None:
            image_path, _ = await self._scan_storage.store_scan(
                user_id=input_dto.user_id,
                scan_id=str(uuid.uuid4()),
                scan_kind="wound",
                original_image=sanitized_bytes,
            )

        record = WoundScanRecord(
            user_id=input_dto.user_id,
            consultation_id=input_dto.consultation_id,
            wound_type=wound_type,
            healing_phase=healing_phase,
            estimated_healing_min_days=min_days,
            estimated_healing_max_days=max_days,
            infection_signs=infection_signs,
            first_aid_steps=first_aid_dicts,
            image_path=image_path,
            tetanus_risk=tetanus_assessment_recommended,
            emergency_level=emergency_level,
            clinical_summary=summary.strip(),
        )
        try:
            saved_id = await self._wound_repo.save_wound_record(record)
        except Exception:
            if self._scan_storage is not None and image_path:
                try:
                    await self._scan_storage.delete_objects((image_path,))
                except Exception as cleanup_error:
                    logger.error(
                        "Gagal membersihkan artefak WoundScan setelah metadata gagal (%s).",
                        type(cleanup_error).__name__,
                    )
            raise

        return WoundScanOutput(
            record_id=saved_id,
            user_id=input_dto.user_id,
            wound_type=wound_type,
            healing_phase=healing_phase,
            estimated_healing_min_days=min_days,
            estimated_healing_max_days=max_days,
            infection_signs=infection_signs,
            tetanus_risk=tetanus_assessment_recommended,
            emergency_level=emergency_level,
            clinical_summary=summary.strip(),
            first_aid_steps=first_aid_objs,
            anti_myth_warnings=ANTI_MYTH_WARNINGS,
            medical_disclaimer=LEGAL_MEDICAL_DISCLAIMER,
            citations=citations
        )
