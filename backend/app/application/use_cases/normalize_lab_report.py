import asyncio
from typing import List, Optional, Tuple
from app.domain.entities.lab_record import LabTestItem, LabValueStatus
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk
from app.domain.repositories.base_lab_repository import BaseLabRepository
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.domain.repositories.base_document_extractor import BaseDocumentExtractor
from app.domain.repositories.base_clinical_ai_service import BaseClinicalAIService
from app.application.dtos.lab_dtos import LabScanInput, LabScanOutput

class NormalizeLabReportUseCase:
    """
    Fat Use Case (Ponytail Architecture) untuk normalisasi lembar lab darah:
    1. Memproses berkas lokal via MarkItDown tanpa pemborosan token AI.
    2. Mencocokkan baris tes darah dengan Standar Kamus LOINC Kemenkes RI.
    3. Mengevaluasi ambang batas normal, low, high, dan nilai kritis (panic value).
    4. Melakukan Semantic RAG ke Pedoman Interpretasi Data Klinik Kemenkes RI (PIDK).
    5. Menginterpretasikan temuan abnormal secara ringkas (<200 token) dengan rujukan resmi via Gemini Flash.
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
        items: List[LabTestItem] = self._extractor.parse_lab_text(
            raw_text=raw_text,
            gender=input_data.gender,
            patient_age_years=input_data.patient_age_years,
        )

        total_tests = len(items)
        if total_tests == 0:
            raise ValueError(
                "Tidak ada parameter laboratorium yang dapat dibaca dengan aman. "
                "Unggah PDF asli atau foto lurus, tajam, dan menampilkan nama pemeriksaan, hasil, serta satuan."
            )
        abnormal_items = [it for it in items if it.status != LabValueStatus.NORMAL]
        panic_count = len([it for it in items if it.is_panic])
        has_panic_alert = (panic_count > 0)

        clinical_summary, citations = await self._summarize_findings(abnormal_items, has_panic_alert)

        # 4. Simpan rekam medis ke Supabase lab_records
        record_ids: List[str] = []
        if items:
            record_ids = await self._lab_repo.save_lab_records(
                user_id=input_data.user_id,
                consultation_id=input_data.consultation_id,
                records=items
            )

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
            citations=citations
        )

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
        """Ringkasan klinis dan sitasi; degradasi ke ringkasan aman bila RAG/AI tidak tersedia."""
        if not abnormal_items:
            return (
                "Semua parameter yang berhasil dibaca berada dalam rentang rujukan yang digunakan. "
                "Kesimpulan ini hanya berlaku untuk baris yang tercantum di bawah; cocokkan kembali nama tes, "
                "angka, satuan, dan rentang rujukan dengan dokumen asli."
            ), []

        citations = await self._retrieve_citations(abnormal_items)
        if not citations:
            return self._safe_abnormal_summary(abnormal_items, has_panic_alert), citations
        try:
            summary = await asyncio.to_thread(
                self._gemini.generate_lab_interpretation,
                abnormal_items=abnormal_items,
                context_chunks=citations,
            )
        except Exception as e:
            print(f"[NormalizeLabReportUseCase] Interpretasi AI tidak tersedia ({type(e).__name__}).")
            summary = self._safe_abnormal_summary(abnormal_items, has_panic_alert)
        return summary, citations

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
    def _safe_abnormal_summary(abnormal_items, has_panic: bool) -> str:
        names = ", ".join(item.test_name for item in abnormal_items[:5])
        if has_panic:
            return (
                f"Terdapat nilai laboratorium kritis pada {names or 'salah satu pemeriksaan'}. "
                "Hasil ini tidak menentukan diagnosis, tetapi memerlukan penilaian tenaga kesehatan segera. "
                "Hubungi dokter atau menuju IGD sekarang; jangan menunggu gejala memburuk."
            )
        return (
            f"Beberapa hasil berada di luar rentang rujukan ({names or 'parameter laboratorium'}). "
            "Rentang rujukan bukan diagnosis dan hasil dapat dipengaruhi kondisi serta metode pemeriksaan. "
            "Tinjau hasil bersama dokter, terutama bila ada keluhan atau kondisi kronis."
        )
