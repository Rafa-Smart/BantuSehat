"""Aturan deterministik rekomendasi obat: kutipan harus benar-benar ada di bukti, batas jumlah, tanpa duplikat."""

import re
from typing import Dict, Iterable, List

from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk
from app.domain.entities.medicine_recommendation import MedicineCandidate

MAX_RECOMMENDATIONS = 3
MIN_QUOTE_CHARS = 25
_SPACE_RE = re.compile(r"\s+")


def normalize_text(text: str) -> str:
    return _SPACE_RE.sub(" ", text).strip().lower()


def quote_in_chunk(quote: str, chunk: MedicalKnowledgeChunk) -> bool:
    """Kutipan lolos bila (setelah normalisasi spasi dan huruf) merupakan bagian dari isi chunk."""
    needle = normalize_text(quote)
    return len(needle) >= MIN_QUOTE_CHARS and needle in normalize_text(chunk.content_chunk)


def select_grounded(
    candidates: Iterable[MedicineCandidate],
    chunks_by_id: Dict[str, MedicalKnowledgeChunk],
) -> List[MedicineCandidate]:
    """Buang kandidat tanpa bukti yang sah; satu zat aktif hanya sekali; maksimal MAX_RECOMMENDATIONS."""
    kept: List[MedicineCandidate] = []
    seen: set[str] = set()
    for candidate in candidates:
        chunk = chunks_by_id.get(candidate.chunk_id)
        if chunk is None or not quote_in_chunk(candidate.quote, chunk):
            continue
        key = normalize_text(candidate.ingredient)
        if not key or key in seen:
            continue
        seen.add(key)
        kept.append(candidate)
        if len(kept) == MAX_RECOMMENDATIONS:
            break
    return kept
