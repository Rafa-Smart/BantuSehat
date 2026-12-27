import asyncio
from typing import List, Tuple
from app.domain.entities.lab_record import LabTestItem, LabValueStatus
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk
from app.domain.repositories.base_lab_repository import BaseLabRepository
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.domain.repositories.base_document_extractor import BaseDocumentExtractor
from app.domain.repositories.base_clinical_ai_service import BaseClinicalAIService
from app.application.dtos.lab_dtos import LabScanInput, LabScanOutput
from app.application.use_cases.lab_source_image import store_lab_source_image
from app.application.use_cases.scan_patient_summary import compose_patient_summary
from app.domain.services.scan_explanation import build_lab_explanation
from app.domain.services.scan_plain_language import lab_plain_summary

class NormalizeLabReportUseCase:
    """
    Fat Use Case (Ponytail Architecture) untuk normalisasi lembar lab darah:
    1. Memproses berkas lokal via MarkItDown tanpa pemborosan token AI.
    2. Mencocokkan baris tes darah dengan Standar Kamus LOINC Kemenkes RI.
    3. Mengevaluasi ambang batas normal, low, high, dan nilai kritis (panic value).
    4. Melakukan Semantic RAG ke Pedoman Interpretasi Data Klinik Kemenkes RI (PIDK).
    5. Merangkum temuan terukur secara deterministik dan menyertakan rujukan yang tersedia.
    6. Menyimpan hasil terstruktur ke tabel public.lab_records Supabase.
    """

    def __init__(
        self,
        extractor: BaseDocumentExtractor,
        lab_repo: BaseLabRepository,
        knowledge_repo: BaseKnowledgeRepository,
        gemini_service: BaseClinicalAIService
    ):
        self._extractor = extractor
        self._lab_repo = lab_repo
        self._knowledge_repo = knowledge_repo
        self._gemini = gemini_service

    async def execute(self, input_data: LabScanInput) -> LabScanOutput:
        if not 0 <= input_data.patient_age_years <= 120:
            raise ValueError("Umur pasien wajib berupa bilangan bulat antara 0 dan 120 tahun.")
        raw_text = await self._load_raw_text(input_data)

        # 2. Parsing dan pencocokan ke kamus LOINC Kemenkes
        items, age_note = self._parse_items(raw_text, input_data)

        total_tests = len(items)
        if total_tests == 0:
            raise ValueError(
                "Tidak ada parameter laboratorium yang dapat dibaca dengan aman. "
                "Unggah PDF asli atau foto lurus, tajam, dan menampilkan nama pemeriksaan, hasil, serta satuan."
            )
        abnormal_items = [it for it in items if it.status != LabValueStatus.NORMAL]
        reported_percentages = self._extractor.parse_reported_percentages(raw_text)
        panic_count = len([it for it in items if it.is_panic])
        has_panic_alert = (panic_count > 0)

        finder = getattr(self._extractor, "find_unread_rows", None)
        unread_rows = list(finder(raw_text, items)) if callable(finder) else []
        (clinical_summary, citations), patient_summary = await asyncio.gather(
            self._summarize_findings(abnormal_items, has_panic_alert),
            self._patient_summary(items, panic_count, input_data, unread_rows),
        )
        clinical_summary = age_note + clinical_summary

        # 4. Simpan rekam medis ke Supabase lab_records
        record_ids: List[str] = []
        if items:
            image_path = await store_lab_source_image(input_data.user_id, input_data.file_path)
            extra = {"source_image_path": image_path} if image_path else {}
            record_ids = await self._lab_repo.save_lab_records(
                user_id=input_data.user_id,
                consultation_id=input_data.consultation_id,
                records=items,
                **extra,
            )
            attach = getattr(self._lab_repo, "attach_patient_summary", None)
            if callable(attach) and record_ids and patient_summary:
                await attach(record_ids, patient_summary)

        return LabScanOutput(
            user_id=input_data.user_id,
            consultation_id=input_data.consultation_id,
            items=items,
            total_tests=total_tests,
            abnormal_count=len(abnormal_items),
            panic_count=panic_count,
            has_panic_alert=has_panic_alert,
            clinical_summary=clinical_summary,
            record_ids=record_ids,
            citations=citations,
            reported_percentages=reported_percentages,
            explanation=build_lab_explanation(
                items=items, panic_count=panic_count, citation_count=len(citations)
            ),
            patient_summary=patient_summary,
            unread_rows=unread_rows,
        )

    def _parse_items(self, raw_text: str, input_data: LabScanInput) -> Tuple[List[LabTestItem], str]:
        """Parse baris lab dengan umur dari input pengguna; bila rujukan anak tak tercetak, pakai rujukan umum + catatan."""
        age = input_data.patient_age_years
        try:
            return self._extractor.parse_lab_text(
                raw_text=raw_text, gender=input_data.gender, patient_age_years=age
            ), ""
        except ValueError:
            if age >= 18:
                raise
        items = self._extractor.parse_lab_text(raw_text=raw_text, gender=input_data.gender, patient_age_years=None)
        return items, (
            f"Umur Anda {age} tahun. Laporan tidak mencantumkan batas rujukan khusus anak, jadi batas rujukan "
            "umum dipakai; mohon konfirmasi arti hasil ini kepada dokter anak. "
        )

    async def _patient_summary(self, items, panic_count: int, input_data: LabScanInput, unread_rows=()) -> dict:
        """Penjelasan awam tiap parameter: jawaban AI dari angka nyata, atau aturan sistem bila AI tak tersedia."""
        fallback = lab_plain_summary(items=items, panic_count=panic_count)
        facts = {
            "jenis_kelamin": input_data.gender,
            "umur_tahun": input_data.patient_age_years,
            "catatan_umur": "Umur dari input pengguna (bukan dari dokumen); nilai rujukan anak mungkin tidak tercantum." if input_data.patient_age_years < 18 else "",
            "level_sistem": fallback["level"],
            "parameter": [
                {
                    "nama": it.test_name, "nilai": it.extracted_value, "satuan": it.unit,
                    "batas_normal": [it.ref_min, it.ref_max], "status": it.status.value,
                    "kritis": bool(it.is_panic), "keterangan": it.description,
                }
                for it in items[:40]
            ],
        }
        if unread_rows:
            facts["baris_lain_belum_dinilai_otomatis"] = list(unread_rows)
        return await compose_patient_summary("lab", facts, fallback, self._gemini)

    async def _load_raw_text(self, input_data: LabScanInput) -> str:
        # 1. Dapatkan teks sumber (dari file MarkItDown atau teks langsung dari OCR Edge)
        raw_text = input_data.raw_text or ""
        if input_data.file_path:
            raw_text = await asyncio.to_thread(
                self._extractor.convert_document_to_markdown,
                input_data.file_path,
            )
        if len(raw_text) > 200_000:
            raise ValueError("Teks hasil lab maksimal 200.000 karakter.")
        return raw_text

    async def _summarize_findings(
        self, abnormal_items: List[LabTestItem], has_panic_alert: bool
    ) -> Tuple[str, List[MedicalKnowledgeChunk]]:
        """Rangkum status terukur dan lampirkan pedoman yang ditemukan."""
        if not abnormal_items:
            return (
                "Parameter yang tercantum berada dalam rentang rujukan yang digunakan. "
                "Jumlah yang ditampilkan mencakup baris yang berhasil dibaca dan dievaluasi. "
                "Cocokkan nama tes, angka, satuan, dan rentang rujukan dengan dokumen asli."
            ), []

        citations = await self._retrieve_citations(abnormal_items)
        return self._safe_abnormal_summary(abnormal_items, has_panic_alert), citations

    async def _retrieve_citations(self, abnormal_items: List[LabTestItem]) -> List[MedicalKnowledgeChunk]:
        """3. Grounded Clinical RAG ke Pedoman Interpretasi Data Klinik Kemenkes RI."""
        citations: List[MedicalKnowledgeChunk] = []
        # Query vector search khusus topik interpretasi_lab_kemenkes
        query_items = [f"{it.test_name} {it.status.value}" for it in abnormal_items]
        query_text = "Pedoman interpretasi hasil laboratorium klinis Kemenkes: " + ", ".join(query_items)
        try:
            query_vec = await asyncio.to_thread(self._gemini.generate_embedding, query_text)
            citations = await self._knowledge_repo.match_guidelines(
                query_embedding=query_vec,
                match_threshold=0.65,
                match_count=3,
                filter_topic="interpretasi_lab_kemenkes"
            )
        except Exception as e:
            print(f"[NormalizeLabReportUseCase] RAG tidak tersedia ({type(e).__name__}).")
        return citations

    @staticmethod
    def _safe_abnormal_summary(abnormal_items: List[LabTestItem], has_panic: bool) -> str:
        if has_panic:
            critical_names = ", ".join(item.test_name for item in abnormal_items if item.is_panic)
            finding = f" pada {critical_names}" if critical_names else ""
            return (
                f"Terdapat nilai laboratorium kritis{finding}. "
                "Hasil ini tidak menentukan diagnosis, tetapi memerlukan penilaian tenaga kesehatan segera. "
                "Hubungi dokter atau menuju IGD sekarang; jangan menunggu gejala memburuk."
            )
        names = ", ".join(item.test_name for item in abnormal_items[:5])
        finding = f" antara lain pada {names}" if names else ""
        return (
            f"Ada hasil di luar rentang rujukan{finding}. "
            "Ringkasan ini hanya mencakup baris yang berhasil dibaca dan dievaluasi. "
            "Tinjau hasil bersama dokter, terutama bila ada keluhan atau kondisi kronis."
        )
