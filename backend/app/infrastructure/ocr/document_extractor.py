import os
import shutil
import subprocess  # noqa: F401 - kept importable so tests can patch document_extractor.subprocess
from typing import List, Optional

from app.domain.entities.lab_record import LabReportedPercentage, LabTestItem
from app.domain.repositories.base_document_extractor import BaseDocumentExtractor
from app.infrastructure.ocr.bounded_subprocess import MAX_EXTRACTED_MARKDOWN_BYTES  # noqa: F401 - kept for direct callers/tests; not used by this facade
from app.infrastructure.ocr.document_conversion import convert_document_to_markdown
from app.infrastructure.ocr.image_ocr import (  # noqa: F401
    TESSERACT_LANGUAGE_DEFAULT,
    TESSERACT_TIMEOUT_SECONDS,
    preprocess_lab_image_for_ocr,
)
from app.infrastructure.ocr.lab_text_parser import parse_lab_text
from app.infrastructure.ocr.lab_unread_rows import find_unread_lab_rows
from app.infrastructure.ocr.lab_reported_percentages import parse_reported_percentages
from app.infrastructure.ocr.pdf_ocr import MAX_OCR_PDF_PAGES, MAX_RENDERED_PDF_PAGE_BYTES  # noqa: F401


class DocumentExtractor(BaseDocumentExtractor):
    """
    Ekstraktor dokumen laboratorium darah berbasis Microsoft MarkItDown dan Regex.
    Mengubah berkas PDF/DOCX/XLSX menjadi Markdown tanpa pemborosan token AI,
    serta mem-parsing baris tes darah menjadi entitas LabTestItem berstandar LOINC.

    Fasad tipis: konversi dokumen, OCR gambar/PDF, dan parsing teks lab berada di modul
    document_conversion, image_ocr, pdf_ocr, dan lab_text_parser.
    """

    def __init__(self, markitdown_path: Optional[str] = None):
        # Cari lokasi executable markitdown
        if markitdown_path and os.path.exists(markitdown_path):
            self.markitdown_bin = markitdown_path
        else:
            self.markitdown_bin = (
                shutil.which("markitdown")
                or os.path.expanduser("~/.local/bin/markitdown")
                or "markitdown"
            )

    def convert_document_to_markdown(self, file_path: str) -> str:
        return convert_document_to_markdown(self.markitdown_bin, file_path)

    @staticmethod
    # Kept for direct callers (tests); the OCR pipeline calls image_ocr.preprocess_lab_image_for_ocr itself.
    def _preprocess_lab_image_for_ocr(file_path: str, work_dir: str) -> str:
        return preprocess_lab_image_for_ocr(file_path, work_dir)

    def parse_lab_text(
        self,
        raw_text: str,
        gender: str,
        patient_age_years: Optional[int] = None,
    ) -> List[LabTestItem]:
        return parse_lab_text(raw_text, gender, patient_age_years)

    @staticmethod
    def find_unread_rows(raw_text: str, items: List[LabTestItem]) -> List[str]:
        return find_unread_lab_rows(raw_text, items)

    def parse_reported_percentages(self, raw_text: str) -> list[LabReportedPercentage]:
        return parse_reported_percentages(raw_text)
