"""Offline Tesseract OCR for lab report images."""

import os
import re
import subprocess
import tempfile

from app.core.errors import ThirdPartyServiceError
from app.infrastructure.ocr.bounded_subprocess import build_child_env, run_bounded_capture
from app.infrastructure.ocr.lab_text_parser import lab_signal_score

TESSERACT_TIMEOUT_SECONDS = 30
TESSERACT_LANGUAGE_DEFAULT = "ind+eng"
IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg"}


def preprocess_lab_image_for_ocr(file_path: str, work_dir: str) -> str:
    """Normalize EXIF orientation, upscale small lab photos, and boost contrast for Tesseract."""
    try:
        from PIL import Image, ImageOps, UnidentifiedImageError
    except ImportError:
        return file_path

    out_path = os.path.join(work_dir, "ocr_preprocessed.png")
    try:
        with Image.open(file_path) as img:
            img = ImageOps.exif_transpose(img).convert("L")
            if img.width < 1600:
                scale = max(2, (1600 + img.width - 1) // img.width)
                img = img.resize((img.width * scale, img.height * scale), Image.Resampling.LANCZOS)
            img = ImageOps.autocontrast(img, cutoff=1)
            img.save(out_path, format="PNG")
        return out_path
    except (UnidentifiedImageError, OSError, ValueError):
        return file_path


def run_tesseract_candidate(
    input_path: str,
    language: str,
    page_segmentation_mode: int,
    child_env: dict,
) -> str:
    capture = run_bounded_capture(
        [
            "tesseract", input_path, "stdout", "-l", language,
            "--psm", str(page_segmentation_mode),
            "-c", "preserve_interword_spaces=1",
        ],
        child_env,
        chunk_size=16 * 1024,
        timeout=TESSERACT_TIMEOUT_SECONDS,
        timeout_message="Pembacaan gambar melewati batas waktu.",
        missing_stdout_message="Output OCR tidak tersedia.",
    )
    if capture.too_large:
        raise ValueError("Teks hasil OCR terlalu besar untuk dianalisis.")
    if capture.return_code != 0:
        raise ThirdPartyServiceError("Layanan OCR belum berhasil membaca gambar.")
    return capture.output.decode("utf-8", errors="replace").strip()


def extract_image_text(file_path: str) -> str:
    """Run bounded offline OCR for image reports accepted by the upload API."""
    child_env = build_child_env()
    language = os.environ.get("TESSERACT_LANGUAGES", TESSERACT_LANGUAGE_DEFAULT)
    if not re.fullmatch(r"[a-zA-Z0-9_+.-]{2,32}", language):
        raise ThirdPartyServiceError("Konfigurasi bahasa OCR tidak valid.")
    try:
        with tempfile.TemporaryDirectory(prefix="healty_ocr_") as work_dir:
            ocr_input_path = preprocess_lab_image_for_ocr(file_path, work_dir)
            candidates = [
                run_tesseract_candidate(ocr_input_path, language, psm, child_env)
                for psm in (6, 11)
            ]
        extracted = max(
            candidates,
            key=lambda candidate: (lab_signal_score(candidate), len(candidate)),
        ).strip()
        if not extracted:
            raise ValueError("Tidak ada teks yang terbaca pada gambar. Unggah foto yang lebih jelas.")
        return extracted
    except subprocess.TimeoutExpired as exc:
        raise ThirdPartyServiceError("Pembacaan gambar melewati batas waktu.") from exc
    except OSError:
        raise ThirdPartyServiceError("Layanan OCR belum tersedia di server.") from None
