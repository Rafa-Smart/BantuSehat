"""Normalisasi lembar lab (foto atau PDF) menjadi JPEG bersih tanpa metadata sebelum disimpan privat."""

import io
import os
import subprocess
import tempfile
from typing import List, Optional

from PIL import Image

_MAX_SIDE = 2000
_PDF_PAGES = 3
_PDF_PAGE_EDGE = 1400


def _is_pdf(file_path: str) -> bool:
    try:
        with open(file_path, "rb") as source:
            return source.read(5) == b"%PDF-"
    except OSError:
        return False


def _render_pdf_pages(file_path: str, work_dir: str) -> List[Image.Image]:
    """Render sampai 3 halaman pertama PDF (halaman lain tetap terbaca sebagai teks)."""
    prefix = os.path.join(work_dir, "page")
    subprocess.run(
        ["pdftoppm", "-f", "1", "-l", str(_PDF_PAGES), "-scale-to", str(_PDF_PAGE_EDGE), "-jpeg", file_path, prefix],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30, check=False,
    )
    pages = []
    for name in sorted(os.listdir(work_dir)):
        if name.startswith("page") and name.endswith(".jpg"):
            with Image.open(os.path.join(work_dir, name)) as page:
                pages.append(page.convert("RGB"))
    return pages


def _stack(pages: List[Image.Image]) -> Image.Image:
    width = max(p.width for p in pages)
    canvas = Image.new("RGB", (width, sum(p.height for p in pages)), "white")
    top = 0
    for page in pages:
        canvas.paste(page, (0, top))
        top += page.height
    return canvas


def to_clean_jpeg(file_path: str) -> Optional[bytes]:
    """JPEG hasil normalisasi; None bila berkas bukan gambar/PDF (mis. DOCX/XLSX)."""
    try:
        if _is_pdf(file_path):
            with tempfile.TemporaryDirectory(prefix="healty-lab-view-") as work_dir:
                pages = _render_pdf_pages(file_path, work_dir)
                if not pages:
                    return None
                rgb = _stack(pages)
        else:
            with Image.open(file_path) as img:
                img.load()
                rgb = img.convert("RGB")
        rgb.thumbnail((_MAX_SIDE, _MAX_SIDE * _PDF_PAGES))
        out = io.BytesIO()
        rgb.save(out, format="JPEG", quality=85)
        return out.getvalue()
    except Exception:
        return None
