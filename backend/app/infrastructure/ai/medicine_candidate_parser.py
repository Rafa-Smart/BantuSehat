"""Parser keluaran model menjadi kandidat. Format apa pun yang tidak valid menghasilkan daftar kosong."""

import json
import re
from typing import List

from app.domain.entities.medicine_recommendation import MedicineCandidate

MAX_FIELD_CHARS = 400
_FENCE_RE = re.compile(r"^```(?:json)?\s*|\s*```$", re.MULTILINE)


def parse_candidate_json(text: str) -> List[MedicineCandidate]:
    try:
        data = json.loads(_FENCE_RE.sub("", text).strip())
    except (TypeError, ValueError):
        return []
    raw = data.get("candidates") if isinstance(data, dict) else None
    if not isinstance(raw, list):
        return []
    result: List[MedicineCandidate] = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        fields = [item.get(key) for key in ("ingredient", "chunk_id", "quote", "rationale")]
        if not all(isinstance(value, str) for value in fields):
            continue
        ingredient, chunk_id, quote, rationale = (value.strip()[:MAX_FIELD_CHARS] for value in fields)
        if ingredient and chunk_id and quote:
            result.append(MedicineCandidate(ingredient=ingredient, chunk_id=chunk_id, quote=quote, rationale=rationale))
    return result
