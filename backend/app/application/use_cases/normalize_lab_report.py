from typing import Optional, List
from app.domain.entities.lab_record import LabTestItem, LabValueStatus
from app.domain.repositories.base_lab_repository import BaseLabRepository
from app.infrastructure.ocr.document_extractor import DocumentExtractor
from app.infrastructure.ai.gemini_clinical_service import GeminiClinicalService
from app.application.dtos.lab_dtos import LabScanInput, LabScanOutput

class NormalizeLabReportUseCase:
    """
    Fat Use Case (Ponytail Architecture) untuk normalisasi lembar lab darah:
    1. Memproses berkas lokal via MarkItDown tanpa pemborosan token AI.
    2. Mencocokkan baris tes darah dengan Standar Kamus LOINC Kemenkes RI.
    3. Mengevaluasi ambang batas normal, low, high, dan nilai kritis (panic value).
    4. Menginterpretasikan temuan abnormal secara ringkas (<200 token) via Gemini Flash.
    5. Menyimpan hasil terstruktur ke tabel public.lab_records Supabase.
    """

    def __init__(
        self,
        extractor: DocumentExtractor,
        lab_repo: BaseLabRepository,
        gemini_service: GeminiClinicalService
    ):
        self._extractor = extractor
        self._lab_repo = lab_repo
        self._gemini = gemini_service

    async def execute(self, input_data: LabScanInput) -> LabScanOutput:
        # 1. Dapatkan teks sumber (dari file MarkItDown atau teks langsung dari OCR Edge)
        raw_text = input_data.raw_text or ""
        if input_data.file_path:
            raw_text = self._extractor.convert_document_to_markdown(input_data.file_path)

        # 2. Parsing dan pencocokan ke kamus LOINC Kemenkes
        items: List[LabTestItem] = self._extractor.parse_lab_text(
            raw_text=raw_text,
            gender=input_data.gender
        )

        total_tests = len(items)
        abnormal_items = [it for it in items if it.status != LabValueStatus.NORMAL]
        abnormal_count = len(abnormal_items)
        panic_items = [it for it in items if it.is_panic]
        panic_count = len(panic_items)
        has_panic_alert = (panic_count > 0)

        # 3. Hasil interpretasi klinis
        if total_tests == 0:
            clinical_summary = (
                "Tidak terdeteksi parameter tes laboratorium darah yang sesuai dengan kamus LOINC Kemenkes RI. "
                "Pastikan gambar atau dokumen memuat nama pemeriksaan dan angka hasil yang terbaca jelas."
            )
        elif abnormal_count == 0:
            clinical_summary = (
                "Seluruh parameter tes laboratorium darah yang terdeteksi berada dalam batas rentang rujukan normal. "
                "Pertahankan pola makan bergizi seimbang dan gaya hidup sehat."
            )
        else:
            clinical_summary = self._gemini.generate_lab_interpretation(abnormal_items)

        # 4. Simpan rekam medis ke Supabase lab_records
        record_ids: List[str] = []
        if items:
            try:
                record_ids = await self._lab_repo.save_lab_records(
                    user_id=input_data.user_id,
                    consultation_id=input_data.consultation_id,
                    records=items
                )
            except Exception as e:
                print(f"[NormalizeLabReportUseCase] Error persistensi lab: {e}")

        return LabScanOutput(
            user_id=input_data.user_id,
            consultation_id=input_data.consultation_id,
            items=items,
            total_tests=total_tests,
            abnormal_count=abnormal_count,
            panic_count=panic_count,
            has_panic_alert=has_panic_alert,
            clinical_summary=clinical_summary,
            record_ids=record_ids
        )
