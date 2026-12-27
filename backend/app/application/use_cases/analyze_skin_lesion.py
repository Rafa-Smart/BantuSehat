import base64
import logging
import uuid
from typing import Any, Optional, Callable, List
from app.application.dtos.skin_dtos import SkinScanInput, SkinScanOutput
from app.domain.entities.skin_record import SkinScanRecord, LesionRiskLevel
from app.domain.repositories.base_skin_repository import BaseSkinRepository
from app.domain.repositories.base_skin_classifier_gateway import BaseSkinClassifierGateway
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.domain.repositories.base_medical_image_processor import BaseMedicalImageProcessor
from app.domain.repositories.base_medical_scan_storage import BaseMedicalScanStorage
from app.application.use_cases.scan_profile_loader import load_scan_profile_context
from app.application.use_cases.scan_trace_logging import emit_scan_trace
from app.application.use_cases.scan_patient_summary import compose_patient_summary
from app.domain.services.scan_explanation import build_skin_explanation
from app.domain.services.scan_plain_language import skin_plain_summary
from app.domain.services.scan_trace import build_skin_trace
from app.domain.services.scan_profile_context import merge_patient_context
from app.domain.services.dermascan_taxonomy import (
    DERMASCAN_OUT_OF_SCOPE_CODES,
    DERMASCAN_TAXONOMY,
    evaluate_abcde_risk,
)

logger = logging.getLogger(__name__)

LEGAL_MEDICAL_DISCLAIMER = (
    "PEMBERITAHUAN MEDIS RESMI (UU Kesehatan No. 17/2023): Hasil skrining DermaScan ini "
    "merupakan penapisan awal terotomasi berbasis kecerdasan buatan, BUKAN diagnosis definitif dokter. "
    "Kepastian diagnosis hanya dapat ditegakkan oleh Dokter Spesialis Dermatologi Venereologi dan Estetika (Sp.DVE) "
    "melalui pemeriksaan dermatoskopi atau biopsi histopatologi."
)

_SKIN_RAG_TOPIC_WOUND = "tatalaksana_luka_kemenkes"
_SKIN_RAG_TOPIC_INFLAMMATORY = "kulit_non_kanker_phc"
_SKIN_RAG_TOPIC_DEFAULT = "skrining_kanker_kulit"
_SENSITIVE_LESION_CODES = frozenset({"mel", "bcc", "akiec"})


def _validate_skin_input(input_dto: SkinScanInput) -> None:
    if not input_dto.image_bytes:
        raise ValueError("Berkas gambar tidak ditemukan atau kosong.")
    if input_dto.patient_notes is not None and len(input_dto.patient_notes) > 2000:
        raise ValueError("Catatan lesi maksimal 2.000 karakter.")
    if input_dto.evolving_signs is not None and type(input_dto.evolving_signs) is not bool:
        raise ValueError("Riwayat perubahan lesi harus berupa ya, tidak, atau belum diketahui.")


def _build_patient_context(input_dto: SkinScanInput) -> Optional[str]:
    notes = (input_dto.patient_notes or "").strip()
    context_parts = []
    if notes:
        context_parts.append(f"Catatan pasien: {notes}")
    if input_dto.evolving_signs is not None:
        context_parts.append(
            "Pasien melaporkan lesi berubah dari waktu ke waktu: "
            + ("ya" if input_dto.evolving_signs else "tidak")
        )
    return "\n".join(context_parts) or None


def _extract_visual_description(raw_meta: dict) -> str:
    visual_description = raw_meta.get("clinical_notes")
    if not isinstance(visual_description, str) or len(visual_description.strip()) < 20:
        raise ValueError("Deskripsi temuan visual kulit tidak cukup lengkap untuk ditampilkan dengan aman.")
    return " ".join(visual_description.strip().split())


def _apply_abcde_guard(raw_meta: dict, initial_risk: LesionRiskLevel, evolving_signs: Optional[bool]):
    """ABCDE only applies after the image has passed the lesion-scope gate.

    Returns (predicted_code, final_risk, abcde_eval).
    """
    predicted_code = str(raw_meta.get("predicted_class_code", "")).lower()
    asym = raw_meta["asymmetry_detected"]
    border = raw_meta["border_irregular"]
    colors = raw_meta["detected_colors"]

    if predicted_code in DERMASCAN_OUT_OF_SCOPE_CODES:
        _, abcde_eval = evaluate_abcde_risk(
            asymmetry_detected=False,
            border_irregular=False,
            color_count=0,
            detected_colors=[],
            diameter_mm=None,
            evolving_signs=None,
            clinical_notes="Kriteria ABCDE digunakan untuk lesi berpigmen yang terlihat cukup jelas.",
        )
        return predicted_code, LesionRiskLevel.UNKNOWN, abcde_eval

    abcde_risk, abcde_eval = evaluate_abcde_risk(
        asymmetry_detected=asym,
        border_irregular=border,
        color_count=len(colors),
        detected_colors=colors,
        diameter_mm=None,
        evolving_signs=evolving_signs,
    )
    final_risk = abcde_risk
    if initial_risk == LesionRiskLevel.HIGH and abcde_risk != LesionRiskLevel.HIGH:
        # A model class alone cannot produce a high-risk verdict. Keep the
        # recommendation to have a clinician inspect this finding in person.
        final_risk = LesionRiskLevel.MODERATE
    return predicted_code, final_risk, abcde_eval


def _patient_facing_finding(predicted_code: str, model_label: str, raw_meta: dict) -> tuple[str, str]:
    if predicted_code in DERMASCAN_OUT_OF_SCOPE_CODES:
        finding = DERMASCAN_TAXONOMY[predicted_code]
        return finding["indonesian_name"], finding["pathology"]
    if predicted_code in _SENSITIVE_LESION_CODES:
        return (
            "Temuan kulit yang perlu diperiksa langsung",
            "Foto menunjukkan area kulit yang perlu dinilai langsung. "
            "Bentuk, tepi, warna, dan riwayat perubahan membantu dokter menentukan pemeriksaan lanjutan.",
        )
    return model_label, _extract_visual_description(raw_meta)


def _skin_rag_topic(predicted_code: str) -> str:
    if predicted_code == "wound":
        return _SKIN_RAG_TOPIC_WOUND
    if predicted_code == "inflammatory":
        return _SKIN_RAG_TOPIC_INFLAMMATORY
    return _SKIN_RAG_TOPIC_DEFAULT


def _skin_citation_query(pred_class: str, abcde_eval, raw_meta: dict, patient_notes: Optional[str]) -> str:
    return (
        f"Penilaian foto kulit: kelas {pred_class}. "
        f"Temuan ABCDE: {abcde_eval}. "
        f"Catatan visual model: {raw_meta.get('clinical_notes', '')}. "
        f"Catatan tambahan pasien: {patient_notes or 'tidak ada'}"
    )


def _triage_guideline(predicted_code: str, final_risk: LesionRiskLevel) -> str:
    """Formulasi Panduan Triase Rujukan Kemenkes."""
    if predicted_code in DERMASCAN_OUT_OF_SCOPE_CODES:
        return DERMASCAN_TAXONOMY[predicted_code]["kemenkes_triage"]
    if final_risk == LesionRiskLevel.HIGH:
        return (
            "🔴 PRIORITAS PEMERIKSAAN: Ada kombinasi temuan atau riwayat perubahan yang perlu dinilai langsung. "
            "Segera minta penilaian langsung dari tenaga kesehatan/dokter kulit; urgensi dan pemeriksaan "
            "lanjut ditentukan klinisi setelah memeriksa lesi secara langsung. "
            "Jangan menggaruk, memencet, atau mengobati lesi secara mandiri."
        )
    if final_risk == LesionRiskLevel.MODERATE:
        return (
            "🟡 PERLU PENILAIAN: Ada temuan visual yang layak diperiksa langsung. "
            "Skrining ini bukan diagnosis dan tidak menentukan jadwal terapi; konsultasikan kepada tenaga kesehatan."
        )
    if final_risk == LesionRiskLevel.LOW:
        return (
            "🟢 TEMUAN VISUAL MODEL RENDAH: Ini tidak menyingkirkan kanker atau penyakit kulit. "
            "Periksakan lesi bila berubah, berdarah, nyeri, atau membuat Anda khawatir."
        )
    return (
        "⚪ RISIKO BELUM DAPAT DINILAI: foto tidak dapat mengukur diameter tanpa skala "
        "atau memastikan perubahan dari waktu ke waktu. Hasil skrining ini tidak menyingkirkan "
        "penyakit; mintalah penilaian tenaga kesehatan, terutama bila lesi berubah, berdarah, "
        "nyeri, atau bertambah besar."
    )


def _explain(pred_class, conf, final_risk, initial_risk, abcde_eval, visual_description, predicted_code,
             profile_risk_flags, citations) -> dict:
    """Penjelasan hasil dari data yang sudah dihitung; lihat domain.services.scan_explanation."""
    return build_skin_explanation(
        predicted_class=pred_class, confidence=conf, final_risk=final_risk.value,
        initial_high=initial_risk == LesionRiskLevel.HIGH, abcde=abcde_eval,
        visual_description=visual_description,
        scope_passed=predicted_code not in DERMASCAN_OUT_OF_SCOPE_CODES,
        profile_flags=profile_risk_flags, citation_count=len(citations),
    )


class AnalyzeSkinLesionUseCase:
    """
    Fat Use Case untuk skrining lesi kulit terpadu DermaScan:
    1. EXIF Stripping & Quality Gate (UU PDP No. 27/2022).
    2. Inferensi Vision Standar HAM10000 7-Kelas.
    3. Evaluasi Kriteria ABCDE PERDOSKI & Kemenkes RI.
    4. Pembuatan anotasi kotak perkiraan fokus model (bukan Grad-CAM).
    5. Pengambilan Sitasi Ilmiah RAG Kemenkes RI.
    6. Persistensi ke database Supabase public.skin_records.
    """

    def __init__(
        self,
        classifier_gateway: BaseSkinClassifierGateway,
        skin_repository: BaseSkinRepository,
        knowledge_repository: Optional[BaseKnowledgeRepository] = None,
        embedding_generator: Optional[Callable[[str], List[float]]] = None,
        image_processor: Optional[BaseMedicalImageProcessor] = None,
        scan_storage: Optional[BaseMedicalScanStorage] = None,
        profile_repository: Optional[Any] = None,
    ):
        self._classifier = classifier_gateway
        self._skin_repo = skin_repository
        self._profile_repo = profile_repository
        self._knowledge_repo = knowledge_repository
        self._embedding_generator = embedding_generator
        self._image_processor = image_processor
        self._scan_storage = scan_storage

    def _finish_trace(self, input_dto, profile_loaded, profile_risk_flags, final_risk, citations, predicted_code, pred_class, saved_id):
        """Bentuk jejak langkah dari hasil nyata pipeline, catat nama dan status ke log, lalu kembalikan."""
        trace = build_skin_trace(
            include_profile=input_dto.include_profile,
            profile_loaded=profile_loaded,
            profile_factor_count=len(profile_risk_flags),
            risk_level=final_risk.value,
            citation_count=len(citations),
            saved=bool(saved_id),
            scope_passed=predicted_code not in DERMASCAN_OUT_OF_SCOPE_CODES,
        )
        emit_scan_trace(logger, trace, saved_id)
        return trace.as_dicts()

    async def execute(self, input_dto: SkinScanInput) -> SkinScanOutput:
        _validate_skin_input(input_dto)
        sanitized_bytes, base_img = self._sanitize_and_check_quality(input_dto.image_bytes)

        profile_context = await load_scan_profile_context(
            self._profile_repo, input_dto.user_id, input_dto.include_profile
        )
        patient_context = merge_patient_context(
            _build_patient_context(input_dto), profile_context.text if profile_context else None
        )
        profile_risk_flags = list(profile_context.risk_flags) if profile_context else []
        pred_class, conf, initial_risk, focal_box, raw_meta = await self._classifier.classify_and_locate(
            sanitized_bytes, patient_context=patient_context
        )
        predicted_code, final_risk, abcde_eval = _apply_abcde_guard(
            raw_meta, initial_risk, input_dto.evolving_signs
        )
        pred_class, visual_description = _patient_facing_finding(predicted_code, pred_class, raw_meta)

        focus_overlay_png = self._image_processor.generate_focus_overlay(base_img, focal_box)
        focus_overlay_base64 = base64.b64encode(focus_overlay_png).decode("utf-8")

        citations = await self._retrieve_citations(
            predicted_code, pred_class, abcde_eval, raw_meta, input_dto.patient_notes
        )
        triage_guideline = _triage_guideline(predicted_code, final_risk)

        saved_id = await self._persist(
            input_dto=input_dto,
            sanitized_bytes=sanitized_bytes,
            focus_overlay_png=focus_overlay_png,
            pred_class=pred_class,
            conf=conf,
            final_risk=final_risk,
        )
        analysis_trace = self._finish_trace(
            input_dto, profile_context is not None, profile_risk_flags, final_risk, citations, predicted_code,
            pred_class, saved_id,
        )
        return SkinScanOutput(
            record_id=saved_id,
            user_id=input_dto.user_id,
            predicted_class=pred_class,
            confidence=conf,
            risk_level=final_risk,
            abcde=abcde_eval,
            visual_description=visual_description,
            focus_overlay_base64=focus_overlay_base64,
            kemenkes_triage_guideline=triage_guideline,
            medical_disclaimer=LEGAL_MEDICAL_DISCLAIMER,
            citations=citations,
            profile_risk_flags=profile_risk_flags,
            analysis_trace=analysis_trace,
            explanation=_explain(pred_class, conf, final_risk, initial_risk, abcde_eval, visual_description,
                                 predicted_code, profile_risk_flags, citations),
            patient_summary=await self._saved_patient_summary(
                saved_id, predicted_code, final_risk, abcde_eval, raw_meta, input_dto, profile_risk_flags
            ),
        )

    async def _saved_patient_summary(self, saved_id, *summary_args) -> dict:
        """Susun penjelasan awam lalu simpan pada rekaman agar catatan SOAP memuat teks yang sama."""
        summary = await self._patient_summary(*summary_args)
        attach = getattr(self._skin_repo, "attach_patient_summary", None)
        if callable(attach) and saved_id:
            await attach(saved_id, summary)
        return summary

    async def _patient_summary(self, predicted_code, final_risk, abcde_eval, raw_meta, input_dto, profile_risk_flags) -> dict:
        """Penjelasan awam: jawaban AI dari temuan nyata, atau aturan sistem bila AI tak tersedia."""
        fallback = skin_plain_summary(
            predicted_code=predicted_code, final_risk=final_risk.value,
            asymmetry=abcde_eval.asymmetry_detected, border_irregular=abcde_eval.border_irregular,
            colors=abcde_eval.detected_colors, evolving=input_dto.evolving_signs,
            profile_flags=profile_risk_flags,
        )
        facts = {
            "kode_temuan": predicted_code,
            "nama_temuan": DERMASCAN_TAXONOMY.get(predicted_code, {}).get("indonesian_name"),
            "penjelasan_temuan": DERMASCAN_TAXONOMY.get(predicted_code, {}).get("pathology"),
            "langkah_rujukan": DERMASCAN_TAXONOMY.get(predicted_code, {}).get("kemenkes_triage"),
            "deskripsi_foto": raw_meta.get("clinical_notes"),
            "bentuk_tidak_simetris": abcde_eval.asymmetry_detected,
            "tepi_tidak_rata": abcde_eval.border_irregular,
            "warna_terbaca": list(abcde_eval.detected_colors),
            "pasien_menyebut_berubah": input_dto.evolving_signs,
            "catatan_pasien": input_dto.patient_notes,
            "riwayat_profil": list(profile_risk_flags),
            "level_sistem": fallback["level"],
        }
        return await compose_patient_summary("skin", facts, fallback)

    def _sanitize_and_check_quality(self, image_bytes: bytes):
        """EXIF stripping + normalisasi (UU PDP No. 27/2022), lalu quality gate."""
        if self._image_processor is None:
            raise RuntimeError("Image processor tidak dikonfigurasi.")
        sanitized_bytes, base_img = self._image_processor.strip_exif_and_normalize(image_bytes)
        is_quality_ok, quality_message = self._image_processor.check_image_quality(base_img)
        if not is_quality_ok:
            raise ValueError(f"Kualitas foto tidak memenuhi syarat klinis: {quality_message}")
        return sanitized_bytes, base_img

    async def _retrieve_citations(self, predicted_code, pred_class, abcde_eval, raw_meta, patient_notes):
        """RAG Kemenkes Knowledge Lookup (jika knowledge repository terpasang)."""
        citations = []
        if self._knowledge_repo and predicted_code != "not_assessable":
            try:
                if self._embedding_generator is None:
                    raise RuntimeError("Embedding klinis tidak dikonfigurasi; retrieval dilewati.")
                query_vec = self._embedding_generator(
                    _skin_citation_query(pred_class, abcde_eval, raw_meta, patient_notes)
                )
                if not query_vec:
                    raise RuntimeError("Embedding klinis kosong; retrieval dilewati.")
                citations = await self._knowledge_repo.match_guidelines(
                    query_embedding=query_vec,
                    match_threshold=0.30,
                    match_count=2,
                    filter_topic=_skin_rag_topic(predicted_code)
                )
            except Exception as e:
                logger.warning("Gagal mengambil sitasi RAG (%s).", type(e).__name__)
        return citations

    async def _persist(
        self,
        *,
        input_dto: SkinScanInput,
        sanitized_bytes: bytes,
        focus_overlay_png: bytes,
        pred_class: str,
        conf: float,
        final_risk: LesionRiskLevel,
    ) -> str:
        """Simpan artefak ke storage lalu metadata ke database; bersihkan artefak bila metadata gagal."""
        scan_id = str(uuid.uuid4())
        image_path = None
        focus_overlay_path = None
        if self._scan_storage is not None:
            image_path, focus_overlay_path = await self._scan_storage.store_scan(
                user_id=input_dto.user_id,
                scan_id=scan_id,
                scan_kind="derma",
                original_image=sanitized_bytes,
                focus_overlay=focus_overlay_png,
            )

        record = SkinScanRecord(
            user_id=input_dto.user_id,
            consultation_id=input_dto.consultation_id,
            predicted_class=pred_class,
            confidence=conf,
            risk_level=final_risk,
            image_path=image_path,
            focus_overlay_path=focus_overlay_path,
        )
        try:
            return await self._skin_repo.save_skin_record(record)
        except Exception:
            await self._cleanup_artifacts(image_path, focus_overlay_path)
            raise

    async def _cleanup_artifacts(self, image_path, focus_overlay_path) -> None:
        if self._scan_storage is None:
            return
        paths = tuple(path for path in (image_path, focus_overlay_path) if path)
        if paths:
            try:
                await self._scan_storage.delete_objects(paths)
            except Exception as cleanup_error:
                logger.error(
                    "Gagal membersihkan artefak DermaScan setelah metadata gagal (%s).",
                    type(cleanup_error).__name__,
                )
