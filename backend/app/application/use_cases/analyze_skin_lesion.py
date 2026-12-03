import base64
import logging
import uuid
from typing import Optional, Callable, List
from app.application.dtos.skin_dtos import SkinScanInput, SkinScanOutput
from app.domain.entities.skin_record import SkinScanRecord, LesionRiskLevel
from app.domain.repositories.base_skin_repository import BaseSkinRepository
from app.domain.repositories.base_skin_classifier_gateway import BaseSkinClassifierGateway
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.domain.repositories.base_medical_image_processor import BaseMedicalImageProcessor
from app.domain.repositories.base_medical_scan_storage import BaseMedicalScanStorage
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
    ):
        self._classifier = classifier_gateway
        self._skin_repo = skin_repository
        self._knowledge_repo = knowledge_repository
        self._embedding_generator = embedding_generator
        self._image_processor = image_processor
        self._scan_storage = scan_storage

    async def execute(self, input_dto: SkinScanInput) -> SkinScanOutput:
        if not input_dto.image_bytes:
            raise ValueError("Berkas gambar tidak ditemukan atau kosong.")
        if input_dto.patient_notes is not None and len(input_dto.patient_notes) > 2000:
            raise ValueError("Catatan lesi maksimal 2.000 karakter.")
        if input_dto.evolving_signs is not None and type(input_dto.evolving_signs) is not bool:
            raise ValueError("Riwayat perubahan lesi harus berupa ya, tidak, atau belum diketahui.")

        # 1. EXIF Stripping & Normalisasi Citra (UU PDP No. 27/2022)
        if self._image_processor is None:
            raise RuntimeError("Image processor tidak dikonfigurasi.")
        sanitized_bytes, base_img = self._image_processor.strip_exif_and_normalize(input_dto.image_bytes)

        # 2. Quality Gate Check (Cek pencahayaan & ketajaman)
        is_quality_ok, quality_message = self._image_processor.check_image_quality(base_img)
        if not is_quality_ok:
            raise ValueError(f"Kualitas foto tidak memenuhi syarat klinis: {quality_message}")

        # 3. Vision Inference & Focal Box Extraction
        notes = (input_dto.patient_notes or "").strip()
        context_parts = []
        if notes:
            context_parts.append(f"Catatan pasien: {notes}")
        if input_dto.evolving_signs is not None:
            context_parts.append(
                "Pasien melaporkan lesi berubah dari waktu ke waktu: "
                + ("ya" if input_dto.evolving_signs else "tidak")
            )
        patient_context = "\n".join(context_parts) or None
        pred_class, conf, initial_risk, focal_box, raw_meta = await self._classifier.classify_and_locate(
            sanitized_bytes, patient_context=patient_context
        )
        visual_description = raw_meta.get("clinical_notes")
        if not isinstance(visual_description, str) or len(visual_description.strip()) < 20:
            raise ValueError("Deskripsi temuan visual kulit tidak cukup lengkap untuk ditampilkan dengan aman.")
        visual_description = " ".join(visual_description.strip().split())

        # 4. ABCDE only applies after the image has passed the lesion-scope gate.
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
                clinical_notes=(
                    "Kriteria ABCDE tidak diterapkan karena gambar tidak lolos gerbang cakupan lesi berpigmen. "
                    + (raw_meta.get("clinical_notes", "") or "")
                ).strip(),
            )
            final_risk = LesionRiskLevel.UNKNOWN
        else:
            abcde_risk, abcde_eval = evaluate_abcde_risk(
                asymmetry_detected=asym,
                border_irregular=border,
                color_count=len(colors),
                detected_colors=colors,
                diameter_mm=None,
                evolving_signs=input_dto.evolving_signs,
                clinical_notes=(
                    (raw_meta.get("clinical_notes", "") or "")
                    + (" Riwayat perubahan dilaporkan pasien: "
                       + ("ya." if input_dto.evolving_signs else "tidak." if input_dto.evolving_signs is False else "belum dijawab."))
                ).strip()
            )
            final_risk = abcde_risk
            # Jika kelas awal adalah Melanoma atau BCC, pastikan status akhir tetap HIGH
            if initial_risk == LesionRiskLevel.HIGH:
                final_risk = LesionRiskLevel.HIGH

        # 5. Render model focus-box annotation; do not present it as an explanation.
        focus_overlay_png = self._image_processor.generate_focus_overlay(base_img, focal_box)
        focus_overlay_base64 = base64.b64encode(focus_overlay_png).decode("utf-8")

        # 6. RAG Kemenkes Knowledge Lookup (Jika knowledge repository terpasang)
        citations = []
        if self._knowledge_repo and predicted_code != "not_assessable":
            try:
                if self._embedding_generator is None:
                    raise RuntimeError("Embedding klinis tidak dikonfigurasi; retrieval dilewati.")
                query_text = (
                    f"Penilaian foto kulit: kelas {pred_class}. "
                    f"Temuan ABCDE: {abcde_eval}. "
                    f"Catatan visual model: {raw_meta.get('clinical_notes', '')}. "
                    f"Catatan tambahan pasien: {input_dto.patient_notes or 'tidak ada'}"
                )
                query_vec = self._embedding_generator(query_text)
                if not query_vec:
                    raise RuntimeError("Embedding klinis kosong; retrieval dilewati.")
                filter_topic = (
                    "tatalaksana_luka_kemenkes" if predicted_code == "wound"
                    else "kulit_non_kanker_phc" if predicted_code == "inflammatory"
                    else "skrining_kanker_kulit"
                )
                citations = await self._knowledge_repo.match_guidelines(
                    query_embedding=query_vec,
                    match_threshold=0.30,
                    match_count=2,
                    filter_topic=filter_topic
                )
            except Exception as e:
                logger.warning("Gagal mengambil sitasi RAG (%s).", type(e).__name__)

        # 7. Formulasi Panduan Triase Rujukan Kemenkes
        if predicted_code in DERMASCAN_OUT_OF_SCOPE_CODES:
            triage_guideline = DERMASCAN_TAXONOMY[predicted_code]["kemenkes_triage"]
        elif final_risk == LesionRiskLevel.HIGH:
            triage_guideline = (
                "🔴 TRISE RISIKO TINGGI: Ditemukan karakteristik atipikal yang mencurigakan keganasan. "
                "Segera minta penilaian langsung dari tenaga kesehatan/dokter kulit; urgensi dan pemeriksaan "
                "lanjut ditentukan klinisi setelah memeriksa lesi secara langsung. "
                "Jangan menggaruk, memencet, atau mengobati lesi secara mandiri."
            )
        elif final_risk == LesionRiskLevel.MODERATE:
            triage_guideline = (
                "🟡 PERLU PENILAIAN: Ada temuan visual yang layak diperiksa langsung. "
                "Skrining ini bukan diagnosis dan tidak menentukan jadwal terapi; konsultasikan kepada tenaga kesehatan."
            )
        elif final_risk == LesionRiskLevel.LOW:
            triage_guideline = (
                "🟢 TEMUAN VISUAL MODEL RENDAH: Ini tidak menyingkirkan kanker atau penyakit kulit. "
                "Periksakan lesi bila berubah, berdarah, nyeri, atau membuat Anda khawatir."
            )
        else:
            triage_guideline = (
                "⚪ RISIKO BELUM DAPAT DINILAI: foto tidak dapat mengukur diameter tanpa skala "
                "atau memastikan perubahan dari waktu ke waktu. Hasil skrining ini tidak menyingkirkan "
                "penyakit; mintalah penilaian tenaga kesehatan, terutama bila lesi berubah, berdarah, "
                "nyeri, atau bertambah besar."
            )

        # 8. Simpan ke database Supabase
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
            saved_id = await self._skin_repo.save_skin_record(record)
        except Exception:
            if self._scan_storage is not None:
                paths = tuple(path for path in (image_path, focus_overlay_path) if path)
                if paths:
                    try:
                        await self._scan_storage.delete_objects(paths)
                    except Exception as cleanup_error:
                        logger.error(
                            "Gagal membersihkan artefak DermaScan setelah metadata gagal (%s).",
                            type(cleanup_error).__name__,
                        )
            raise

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
            citations=citations
        )
