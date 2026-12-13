"""Convert uploaded documents (PDF/DOCX/XLSX/images) to text via MarkItDown, with OCR fallbacks."""

import os
import subprocess

from app.core.errors import ThirdPartyServiceError
from app.infrastructure.ocr.bounded_subprocess import build_child_env, run_bounded_capture
from app.infrastructure.ocr.image_ocr import IMAGE_EXTENSIONS, extract_image_text
from app.infrastructure.ocr.lab_text_parser import lab_signal_score
from app.infrastructure.ocr.pdf_ocr import extract_scanned_pdf_text, has_pdf_signature

MARKITDOWN_TIMEOUT_SECONDS = 30
MIN_USABLE_PDF_TEXT_LENGTH = 120


def _is_scanned_pdf_candidate(file_path: str, extracted: str) -> bool:
    return (
        os.path.splitext(file_path)[1].lower() == ".pdf"
        and (len(extracted) < MIN_USABLE_PDF_TEXT_LENGTH or lab_signal_score(extracted) == 0)
        and has_pdf_signature(file_path)
    )


def convert_document_to_markdown(markitdown_bin: str, file_path: str) -> str:
    """
    Mengeksekusi CLI Microsoft MarkItDown secara lokal untuk mengonversi
    file dokumen (PDF, Word, Excel) ke teks Markdown terstruktur.
    """
    if not os.path.exists(file_path):
        raise ValueError("Berkas dokumen tidak dapat dibaca.")

    if os.path.splitext(file_path)[1].lower() in IMAGE_EXTENSIONS:
        return extract_image_text(file_path)

    child_env = build_child_env()
    try:
        capture = run_bounded_capture(
            [markitdown_bin, file_path],
            child_env,
            chunk_size=64 * 1024,
            timeout=MARKITDOWN_TIMEOUT_SECONDS,
            timeout_message="Pemrosesan dokumen melewati batas waktu.",
            missing_stdout_message="Output ekstraksi dokumen tidak tersedia.",
        )
        if capture.too_large:
            raise ValueError("Teks hasil ekstraksi dokumen terlalu besar untuk dianalisis.")
        if capture.return_code != 0:
            if os.path.splitext(file_path)[1].lower() == ".pdf" and has_pdf_signature(file_path):
                return extract_scanned_pdf_text(file_path, "", child_env)
            raise ValueError("Isi dokumen tidak dapat diekstrak. Periksa file atau unggah salinan yang jelas.")
        extracted = capture.output.decode("utf-8", errors="replace").strip()
        if _is_scanned_pdf_candidate(file_path, extracted):
            return extract_scanned_pdf_text(file_path, extracted, child_env)
        return extracted
    except subprocess.TimeoutExpired as exc:
        raise ThirdPartyServiceError("Pemrosesan dokumen melewati batas waktu.") from exc
    except OSError:
        raise ThirdPartyServiceError("Layanan ekstraksi dokumen belum tersedia di server.") from None
