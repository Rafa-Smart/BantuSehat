"""Extract and validate text/vectors from Gemini REST responses (Infrastructure Layer)."""

import math
import re
from typing import List, Optional


def parse_embedding_values(res_json: dict, dimensions: int) -> List[float]:
    values = res_json.get("embedding", {}).get("values", [])
    if len(values) != dimensions or any(not math.isfinite(float(value)) for value in values):
        raise ValueError("Gemini mengembalikan embedding dengan dimensi/nilai yang tidak valid.")
    return values


def extract_clinical_reply(res_json: dict) -> str:
    """Gabungan semua bagian teks non-'thought' kandidat pertama; string kosong bila tidak ada."""
    candidates = res_json.get("candidates", [])
    if candidates and "content" in candidates[0]:
        parts = candidates[0]["content"].get("parts", [])
        text_parts = [
            str(p.get("text", ""))
            for p in parts
            if isinstance(p, dict) and p.get("text") and not p.get("thought")
        ]
        return "\n".join(tp.strip() for tp in text_parts if tp.strip()).strip()
    return ""


def first_text_part(res_json: dict) -> Optional[dict]:
    """Bagian pertama kandidat pertama bila memuat kunci 'text'; None bila tidak ada."""
    candidates = res_json.get("candidates", [])
    if candidates and "content" in candidates[0]:
        parts = candidates[0]["content"].get("parts", [])
        if parts and "text" in parts[0]:
            return parts[0]
    return None


def sanitize_lab_reply(text: str) -> str:
    """Hapus tautan Markdown/URL dari interpretasi lab agar tidak ada sumber karangan."""
    reply = text.strip()
    reply = re.sub(r"\[([^\]]+)\]\(https?://[^)]+\)", r"\1", reply)
    return re.sub(r"https?://\S+", "", reply).strip()
