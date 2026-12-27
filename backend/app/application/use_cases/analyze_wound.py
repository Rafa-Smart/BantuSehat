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
from app.application.use_cases.scan_profile_loader import load_scan_profile_context
from app.application.use_cases.scan_trace_logging import emit_scan_trace
from app.application.use_cases.scan_patient_summary import compose_patient_summary
from app.domain.services.scan_explanation import build_wound_explanation
from app.domain.services.scan_plain_language import wound_plain_summary
from app.domain.services.scan_trace import build_wound_trace
from app.domain.services.scan_profile_context import merge_patient_context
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

def _validate_wound_input(input_dto: WoundScanInput) -> None:
    if not input_dto.image_bytes:
        raise ValueError("Berkas foto luka tidak ditemukan atau kosong.")
    if input_dto.patient_notes is not None and len(input_dto.patient_notes) > 2000:
        raise ValueError("Catatan luka maksimal 2.000 karakter.")


def _resolve_emergency_level(tax_info: Dict[str, Any], infection_signs: bool, tetanus_assessment_recommended: bool) -> str:
    """If the model suggests infection or a wound type needs tetanus review,
    never downgrade its minimum care priority."""
    emergency_level = tax_info["emergency_level"]
    if infection_signs or tetanus_assessment_recommended:
        if emergency_level == "green":
            emergency_level = "yellow"
    return emergency_level


def _wound_citation_query(wound_type, infection_signs, tetanus_assessment_recommended, raw_meta, patient_notes) -> str:
    return (
        f"Tatalaksana luka yang tampak: {wound_type}; "
        f"indikasi penilaian kemungkinan infeksi {infection_signs}; "
        f"perlu evaluasi pencegahan tetanus {tetanus_assessment_recommended}; "
        f"temuan visual model {raw_meta}; "
        f"catatan tambahan pasien {patient_notes or 'tidak ada'}"
    )


def _extract_wound_description(raw_meta: Dict[str, Any]) -> str:
    visual_description = raw_meta.get("clinical_description")
    if not isinstance(visual_description, str) or len(visual_description.strip()) < 20:
        raise ValueError("Deskripsi temuan visual luka tidak cukup lengkap untuk ditampilkan dengan aman.")
    return " ".join(visual_description.strip().split())


def _build_clinical_summary(
    visual_description, wound_type, patient_context, infection_signs, tetanus_assessment_recommended,
    profile_risk_flags=(),
) -> str:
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
    if profile_risk_flags:
        summary += "Faktor profil yang dipertimbangkan: " + " ".join(profile_risk_flags)
    return summary


def _first_aid_to_dicts(first_aid_objs) -> List[Dict[str, Any]]:
    return [
        {
            "step_number": s.step_number,
            "title": s.title,
            "instruction": s.instruction,
            "warning": s.warning,
            "is_do_not": s.is_do_not
        }
        for s in first_aid_objs
    ]


def _explain(raw_meta, tax_info, outcome, profile_risk_flags, citations, first_aid_objs) -> dict:
    """Penjelasan hasil dari data yang sudah dihitung; lihat domain.services.scan_explanation."""
    wound_type, level, infection_signs, tetanus_flag, min_days, max_days, healing_phase = outcome
    return build_wound_explanation(
        wound_type=wound_type, description=_extract_wound_description(raw_meta),
        base_level=tax_info["emergency_level"], final_level=level,
        infection_signs=infection_signs, tetanus_flag=tetanus_flag,
        min_days=min_days, max_days=max_days, healing_phase=healing_phase,
        profile_flags=profile_risk_flags, citation_count=len(citations), first_aid_count=len(first_aid_objs),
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
        profile_repository: Optional[Any] = None,
    ):
        self._classifier = classifier_gateway
        self._wound_repo = wound_repository
        self._profile_repo = profile_repository
        self._knowledge_repo = knowledge_repository
        self._embedding_generator = embedding_generator
        self._image_processor = image_processor
        self._scan_storage = scan_storage

    async def _resolve_patient_context(self, input_dto: WoundScanInput):
        """Gabungkan catatan pasien dengan profil medis bila pengguna memilih menyertakannya."""
        profile_context = await load_scan_profile_context(
            self._profile_repo, input_dto.user_id, input_dto.include_profile
        )
        notes_context = (input_dto.patient_notes or "").strip() or None
        patient_context = merge_patient_context(notes_context, profile_context.text if profile_context else None)
        profile_risk_flags = list(profile_context.risk_flags) if profile_context else []
        return patient_context, profile_risk_flags, profile_context is not None

    def _finish_trace(self, input_dto, profile_loaded, profile_risk_flags, first_aid_objs, citations, emergency_level, saved_id):
        """Bentuk jejak langkah dari hasil nyata pipeline, catat nama dan status ke log, lalu kembalikan."""
        trace = build_wound_trace(
            include_profile=input_dto.include_profile,
            profile_loaded=profile_loaded,
            profile_factor_count=len(profile_risk_flags),
            first_aid_count=len(first_aid_objs),
            citation_count=len(citations),
            emergency_level=emergency_level,
            saved=bool(saved_id),
        )
        emit_scan_trace(logger, trace, saved_id)
        return trace.as_dicts()

    async def execute(self, input_dto: WoundScanInput) -> WoundScanOutput:
        _validate_wound_input(input_dto)
        sanitized_bytes = self._sanitize_and_check_quality(input_dto.image_bytes)
        patient_context, profile_risk_flags, profile_loaded = await self._resolve_patient_context(input_dto)
        wound_type, healing_phase, min_days, max_days, infection_signs, tetanus_risk, raw_meta = (
            await self._classifier.classify_wound(
                sanitized_bytes, patient_context=patient_context
            )
        )

        wound_key = raw_meta.get("wound_type_key")
        if wound_key not in WOUND_TAXONOMY:
            raise ValueError("Klasifikasi tipe luka tidak dikenali; hasil scan tidak dapat diproses.")
        tax_info = WOUND_TAXONOMY[wound_key]
        # Treat the taxonomy flag as a prompt for clinician assessment. A photo
        # cannot determine vaccine history or the need for tetanus prophylaxis.
        tetanus_assessment_recommended = bool(tetanus_risk or tax_info["tetanus_risk"])
        emergency_level = _resolve_emergency_level(tax_info, infection_signs, tetanus_assessment_recommended)

        first_aid_objs = generate_first_aid_steps(wound_key, infection_signs, tetanus_assessment_recommended)
        citations = await self._retrieve_citations(
            wound_type, infection_signs, tetanus_assessment_recommended, raw_meta, input_dto.patient_notes
        )
        summary = _build_clinical_summary(
            _extract_wound_description(raw_meta), wound_type, patient_context,
            infection_signs, tetanus_assessment_recommended, profile_risk_flags,
        )

        saved_id = await self._persist(
            input_dto=input_dto, sanitized_bytes=sanitized_bytes, wound_type=wound_type,
            healing_phase=healing_phase, min_days=min_days, max_days=max_days,
            infection_signs=infection_signs, first_aid_dicts=_first_aid_to_dicts(first_aid_objs),
            tetanus_risk=tetanus_assessment_recommended, emergency_level=emergency_level,
            summary=summary,
        )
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
            citations=citations,
            profile_risk_flags=profile_risk_flags,
            analysis_trace=self._finish_trace(input_dto, profile_loaded, profile_risk_flags, first_aid_objs, citations, emergency_level, saved_id),
            explanation=_explain(raw_meta, tax_info, (wound_type, emergency_level, infection_signs, tetanus_assessment_recommended, min_days, max_days, healing_phase), profile_risk_flags, citations, first_aid_objs),
            patient_summary=await self._saved_patient_summary(
                saved_id, wound_type, emergency_level, infection_signs, tetanus_assessment_recommended,
                (min_days, max_days), raw_meta, input_dto, profile_risk_flags,
            ),
        )

    async def _saved_patient_summary(self, saved_id, *summary_args) -> dict:
        """Susun penjelasan awam lalu simpan pada rekaman agar catatan SOAP memuat teks yang sama."""
        summary = await self._patient_summary(*summary_args)
        attach = getattr(self._wound_repo, "attach_patient_summary", None)
        if callable(attach) and saved_id:
            await attach(saved_id, summary)
        return summary

    async def _patient_summary(self, wound_type, level, infection_signs, tetanus, days, raw_meta, input_dto, profile_risk_flags) -> dict:
        """Penjelasan awam: jawaban AI dari temuan nyata, atau aturan sistem bila AI tak tersedia."""
        min_days, max_days = days
        healing = (min_days, max_days) if min_days is not None and max_days is not None else None
        fallback = wound_plain_summary(
            wound_name=wound_type, emergency_level=level, infection_signs=infection_signs,
            tetanus_assessment=tetanus, healing_days=healing, profile_flags=profile_risk_flags,
        )
        facts = {
            "jenis_luka": wound_type,
            "deskripsi_foto": raw_meta.get("clinical_description"),
            "ada_tanda_infeksi": infection_signs,
            "perlu_penilaian_tetanus": tetanus,
            "perkiraan_sembuh_hari": list(healing) if healing else None,
            "penyebab_menurut_pasien": input_dto.patient_notes,
            "riwayat_profil": list(profile_risk_flags),
            "level_sistem": fallback["level"],
        }
        return await compose_patient_summary("wound", facts, fallback)

    def _sanitize_and_check_quality(self, image_bytes: bytes) -> bytes:
        """EXIF stripping + normalisasi (UU PDP No. 27/2022), lalu quality gate."""
        if self._image_processor is None:
            raise RuntimeError("Image processor tidak dikonfigurasi.")
        sanitized_bytes, base_img = self._image_processor.strip_exif_and_normalize(image_bytes)
        is_quality_ok, quality_message = self._image_processor.check_image_quality(base_img)
        if not is_quality_ok:
            raise ValueError(f"Kualitas foto luka tidak memenuhi syarat klinis: {quality_message}")
        return sanitized_bytes

    async def _retrieve_citations(self, wound_type, infection_signs, tetanus_assessment_recommended, raw_meta, patient_notes):
        """RAG Kemenkes Retrieval."""
        citations = []
        if self._knowledge_repo:
            try:
                if self._embedding_generator is None:
                    raise RuntimeError("Embedding klinis tidak dikonfigurasi; retrieval dilewati.")
                query_vec = self._embedding_generator(_wound_citation_query(
                    wound_type, infection_signs, tetanus_assessment_recommended, raw_meta, patient_notes
                ))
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
        return citations

    async def _persist(
        self,
        *,
        input_dto: WoundScanInput,
        sanitized_bytes: bytes,
        wound_type: str,
        healing_phase: Optional[WoundHealingPhase],
        min_days: Optional[int],
        max_days: Optional[int],
        infection_signs: bool,
        first_aid_dicts: List[Dict[str, Any]],
        tetanus_risk: bool,
        emergency_level: str,
        summary: str,
    ) -> str:
        """Simpan gambar ke storage lalu metadata ke public.wound_records; bersihkan bila metadata gagal."""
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
            tetanus_risk=tetanus_risk,
            emergency_level=emergency_level,
            clinical_summary=summary.strip(),
        )
        try:
            return await self._wound_repo.save_wound_record(record)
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
