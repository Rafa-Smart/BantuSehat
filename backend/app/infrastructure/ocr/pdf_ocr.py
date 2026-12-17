"""OCR of scanned PDFs: page count (pdfinfo), page rendering (pdftoppm) and per-page text."""

import os
import re
import subprocess
import tempfile
from typing import List, Optional, Tuple

from app.core.errors import ThirdPartyServiceError
from app.infrastructure.ocr.bounded_subprocess import MAX_EXTRACTED_MARKDOWN_BYTES
from app.infrastructure.ocr.image_ocr import extract_image_text

MAX_OCR_PDF_PAGES = 10
MAX_RENDERED_PDF_PAGE_BYTES = 20 * 1024 * 1024
OCR_PDF_MAX_EDGE_PIXELS = 3300


def has_pdf_signature(file_path: str) -> bool:
    try:
        with open(file_path, "rb") as source:
            return source.read(5) == b"%PDF-"
    except OSError:
        return False


def _read_pdf_page_count(file_path: str, child_env: dict) -> Tuple[Optional[int], Optional[str]]:
    """Return (page_count, None) or (None, failure message) when pdfinfo cannot report pages."""
    try:
        info = subprocess.run(
            ["pdfinfo", file_path],
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            env=child_env,
            timeout=10,
            check=False,
        )
    except subprocess.TimeoutExpired as exc:
        raise ThirdPartyServiceError("Pemeriksaan PDF melewati batas waktu.") from exc
    except OSError:
        raise ThirdPartyServiceError("Layanan OCR PDF belum tersedia di server.") from None
    if info.returncode != 0:
        return None, "Isi PDF tidak dapat dibaca. Unggah ulang salinan dokumen yang valid."
    info_text = info.stdout.decode("utf-8", errors="replace")
    page_match = re.search(r"(?m)^Pages:\s+(\d+)\s*$", info_text)
    if not page_match:
        return None, "Jumlah halaman PDF tidak dapat dibaca."
    page_count = int(page_match.group(1))
    if page_count < 1:
        return None, "PDF tidak memiliki halaman yang dapat dibaca."
    return page_count, None


def _render_pdf_page(file_path: str, page_number: int, work_dir: str, child_env: dict) -> Optional[str]:
    """Render one page to PNG; return its path, or None when pdftoppm exits non-zero."""
    output_prefix = os.path.join(work_dir, f"page-{page_number}")
    try:
        rendered = subprocess.run(
            [
                "pdftoppm", "-f", str(page_number), "-l", str(page_number),
                "-scale-to", str(OCR_PDF_MAX_EDGE_PIXELS), "-singlefile", "-png", file_path,
                output_prefix,
            ],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            env=child_env,
            timeout=15,
            check=False,
        )
    except subprocess.TimeoutExpired as exc:
        raise ThirdPartyServiceError("Perenderan halaman PDF melewati batas waktu.") from exc
    if rendered.returncode != 0:
        return None
    return f"{output_prefix}.png"


def _check_rendered_page_size(image_path: str) -> None:
    try:
        image_size = os.path.getsize(image_path)
    except OSError:
        raise ValueError("Halaman PDF tidak menghasilkan gambar yang valid.") from None
    if image_size <= 0 or image_size > MAX_RENDERED_PDF_PAGE_BYTES:
        raise ValueError("Resolusi halaman PDF terlalu besar untuk diproses dengan aman.")


def _recognize_pdf_pages(
    file_path: str,
    page_count: int,
    work_dir: str,
    existing_text: str,
    child_env: dict,
) -> Optional[List[str]]:
    """OCR every page; None means rendering failed before any page was read and existing text wins."""
    recognized_pages: List[str] = []
    for page_number in range(1, page_count + 1):
        image_path = _render_pdf_page(file_path, page_number, work_dir, child_env)
        if image_path is None:
            if existing_text and not recognized_pages:
                return None
            raise ValueError("Halaman PDF tidak dapat dirender untuk dibaca.")
        _check_rendered_page_size(image_path)
        try:
            recognized_pages.append(extract_image_text(image_path))
        except ValueError as exc:
            if "Tidak ada teks yang terbaca" not in str(exc):
                raise
    return recognized_pages


def _combine_ocr_text(existing_text: str, recognized_pages: List[str]) -> str:
    recognized = "\n".join(text for text in recognized_pages if text).strip()
    if len(existing_text) + len(recognized) > MAX_EXTRACTED_MARKDOWN_BYTES:
        raise ValueError("Teks hasil OCR terlalu besar untuk dianalisis.")
    combined = "\n".join(part for part in (existing_text, recognized) if part).strip()
    if not combined:
        raise ValueError("Tidak ada teks hasil laboratorium yang terbaca pada PDF.")
    return combined


def extract_scanned_pdf_text(file_path: str, existing_text: str, child_env: dict) -> str:
    """OCR short/scanned PDFs page by page with explicit CPU, page, and disk bounds."""
    page_count, failure = _read_pdf_page_count(file_path, child_env)
    if failure:
        if existing_text:
            return existing_text
        raise ValueError(failure)
    if page_count > MAX_OCR_PDF_PAGES:
        raise ValueError(
            f"PDF hasil scan maksimal {MAX_OCR_PDF_PAGES} halaman untuk OCR yang aman."
        )
    try:
        with tempfile.TemporaryDirectory(prefix="healty-lab-ocr-") as work_dir:
            recognized_pages = _recognize_pdf_pages(file_path, page_count, work_dir, existing_text, child_env)
            if recognized_pages is None:
                return existing_text
            return _combine_ocr_text(existing_text, recognized_pages)
    except OSError:
        raise ThirdPartyServiceError("Layanan OCR PDF belum tersedia di server.") from None
