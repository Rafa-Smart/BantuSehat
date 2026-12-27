"""Normalisasi foto lembar lab menjadi JPEG bersih (tanpa metadata EXIF) sebelum disimpan privat."""

import io
from typing import Optional

from PIL import Image

_MAX_SIDE = 2000


def to_clean_jpeg(file_path: str) -> Optional[bytes]:
    """JPEG hasil normalisasi; None bila berkas bukan gambar (mis. PDF/DOCX/XLSX)."""
    try:
        with Image.open(file_path) as img:
            img.load()
            rgb = img.convert("RGB")
            rgb.thumbnail((_MAX_SIDE, _MAX_SIDE))
            out = io.BytesIO()
            rgb.save(out, format="JPEG", quality=85)
            return out.getvalue()
    except Exception:
        return None
