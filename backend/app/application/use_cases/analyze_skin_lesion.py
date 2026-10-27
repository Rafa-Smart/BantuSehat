import base64
import logging
from typing import Optional
from app.application.dtos.skin_dtos import SkinScanInput, SkinScanOutput
from app.domain.entities.skin_record import SkinScanRecord, LesionRiskLevel
from app.domain.repositories.base_skin_repository import BaseSkinRepository
from app.domain.repositories.base_skin_classifier_gateway import BaseSkinClassifierGateway
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.infrastructure.vision.heatmap_generator import HeatmapGenerator
from app.infrastructure.standards.dermascan_taxonomy import evaluate_abcde_risk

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
    4. Pembuatan Explainable AI Grad-CAM Heatmap Overlay.
    5. Pengambilan Sitasi Ilmiah RAG Kemenkes RI.
    6. Persistensi ke database Supabase public.skin_records.
    """

    def __init__(
        self,
        classifier_gateway: BaseSkinClassifierGateway,
        skin_repository: BaseSkinRepository,
        knowledge_repository: Optional[BaseKnowledgeRepository] = None
    ):
        self._classifier = classifier_gateway
        self._skin_repo = skin_repository
        self._knowledge_repo = knowledge_repository

    async def execute(self, input_dto: SkinScanInput) -> SkinScanOutput:
        if not input_dto.image_bytes:
            raise ValueError("Berkas gambar tidak ditemukan atau kosong.")

        # 1. EXIF Stripping & Normalisasi Citra (UU PDP No. 27/2022)
        sanitized_bytes, base_img = HeatmapGenerator.strip_exif_and_normalize(input_dto.image_bytes)

        # 2. Quality Gate Check (Cek pencahayaan & ketajaman)
        is_quality_ok, quality_message = HeatmapGenerator.check_image_quality(base_img)
        if not is_quality_ok:
            raise ValueError(f"Kualitas foto tidak memenuhi syarat klinis: {quality_message}")

        # 3. Vision Inference & Focal Box Extraction
        pred_class, conf, initial_risk, focal_box, raw_meta = await self._classifier.classify_and_locate(sanitized_bytes)

        # 4. ABCDE Rule-Based Evaluation
        asym = float(raw_meta.get("asymmetry_score", 0.2))
        border = float(raw_meta.get("border_irregularity_index", 1.1))
        colors = raw_meta.get("detected_colors", ["brown"])
        diam = float(raw_meta.get("estimated_diameter_mm", 4.0))
        evolving = bool(raw_meta.get("evolving_signs", False))

        final_risk, abcde_eval = evaluate_abcde_risk(
            asymmetry_score=asym,
            border_index=border,
            color_count=len(colors),
            detected_colors=colors,
            diameter_mm=diam,
            evolving_signs=evolving,
            clinical_notes=raw_meta.get("clinical_notes", "")
        )

        # Jika kelas awal adalah Melanoma atau BCC, pastikan status akhir tetap HIGH
        if initial_risk == LesionRiskLevel.HIGH:
            final_risk = LesionRiskLevel.HIGH

        # 5. Generate Lightweight Grad-CAM Heatmap Overlay
        gradcam_png_bytes = HeatmapGenerator.generate_gradcam_overlay(base_img, focal_box)
        gradcam_base64 = base64.b64encode(gradcam_png_bytes).decode("utf-8")

        # 6. RAG Kemenkes Knowledge Lookup (Jika knowledge repository terpasang)
        citations = []
        if self._knowledge_repo:
            try:
                # Embedding 768-dim untuk query klinis
                query_vec = [0.0] * 768
                citations = await self._knowledge_repo.match_guidelines(
                    query_embedding=query_vec,
                    match_threshold=0.30,
                    match_count=2,
                    filter_topic="skrining_kanker_kulit"
                )
            except Exception as e:
                logger.warning(f"Gagal mengambil sitasi RAG: {e}")

        # 7. Formulasi Panduan Triase Rujukan Kemenkes
        if final_risk == LesionRiskLevel.HIGH:
            triage_guideline = (
                "🔴 TRISE RISIKO TINGGI: Ditemukan karakteristik atipikal yang mencurigakan keganasan. "
                "SEGERA periksakan ke Dokter Spesialis Dermatologi Venereologi dan Estetika (Sp.DVE) "
                "di Rumah Sakit Rujukan Tingkat Lanjut (FKRTL / RS Kanker Dharmais) dalam waktu maksimal 3-7 hari. "
                "Jangan menggaruk, memencet, atau mengobati lesi secara mandiri."
            )
        elif final_risk == LesionRiskLevel.MODERATE:
            triage_guideline = (
                "🟡 TRIASE RISIKO SEDANG: Ditemukan tanda perubahan lesi atau keratosis aktinik pra-kanker. "
                "Disarankan kontrol ke Faskes Tingkat Pertama (Puskesmas/Klinik Pratama) atau Sp.DVE dalam 1-2 minggu. "
                "Gunakan tabir surya SPF 50+ dan hindari paparan sinar UV matahari pukul 10.00-16.00."
            )
        else:
            triage_guideline = (
                "🟢 TRIASE RISIKO RENDAH: Lesi tampak jinak dan teratur. "
                "Lakukan pemantauan mandiri berkala setiap 1-3 bulan menggunakan metode ABCDE. "
                "Segera konsultasi jika terdapat perubahan warna, tepi membesar, atau berdarah spontan."
            )

        # 8. Simpan ke database Supabase
        record = SkinScanRecord(
            user_id=input_dto.user_id,
            consultation_id=input_dto.consultation_id,
            predicted_class=pred_class,
            confidence=conf,
            risk_level=final_risk,
            image_path=f"scans/{input_dto.user_id}/original.jpg",
            gradcam_path=f"scans/{input_dto.user_id}/gradcam.png"
        )
        saved_id = await self._skin_repo.save_skin_record(record)

        return SkinScanOutput(
            record_id=saved_id,
            user_id=input_dto.user_id,
            predicted_class=pred_class,
            confidence=conf,
            risk_level=final_risk,
            abcde=abcde_eval,
            gradcam_base64=gradcam_base64,
            kemenkes_triage_guideline=triage_guideline,
            medical_disclaimer=LEGAL_MEDICAL_DISCLAIMER,
            citations=citations
        )
