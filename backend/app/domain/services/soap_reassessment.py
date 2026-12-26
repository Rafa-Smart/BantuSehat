"""Menyusun ulang kesimpulan (A) langsung dari isi catatan yang sudah diedit, tanpa AI (instan).

Tiap hasil pemeriksaan membawa tingkat penilaiannya sendiri (`status`), jadi kesimpulan cukup
mengelompokkannya, lalu menambahkan keluhan, jawaban wawancara, dan catatan pemeriksaan pemilik.
"""

from __future__ import annotations

from typing import Any, Dict, List

from app.domain.entities.soap_record import ObjectiveData, SubjectiveData

from .soap_interpretation.types import NORMAL, URGENT, WATCH

_MAX_ANSWERS = 6


def _headline(entry: Dict[str, Any]) -> str:
    lines = [str(x).strip() for x in (entry.get("lines") or []) if str(x).strip()]
    result = next((x for x in lines if not x.startswith(("Artinya:", "Langkah:"))), "")
    meaning = next((x[len("Artinya:"):].strip() for x in lines if x.startswith("Artinya:")), "")
    title = str(entry.get("title") or "Pemeriksaan").strip()
    detail = meaning or result
    return f"{title}: {detail}" if detail else title


def _group(structured: List[Dict[str, Any]], level: str) -> List[str]:
    return [_headline(e) for e in structured if str(e.get("status") or "") == level]


def _block(title: str, items: List[str]) -> str:
    return f"{title}\n" + "\n".join(f"- {i}" for i in items) if items else ""


def _answers(subjective: SubjectiveData) -> List[str]:
    return [
        f"{q['question']} {q['answer']}".strip()
        for q in subjective.qa[:_MAX_ANSWERS]
        if str(q.get("answer", "")).strip()
    ]


def build_reassessment(subjective: SubjectiveData, objective: ObjectiveData) -> str:
    structured = list(objective.structured)
    parts: List[str] = []
    if subjective.chief_complaint.strip():
        parts.append(f"Keluhan utama: {subjective.chief_complaint.strip()}")
    if subjective.history_of_present_illness.strip():
        parts.append(f"Riwayat keluhan: {subjective.history_of_present_illness.strip()}")
    answers = _answers(subjective)
    if answers:
        parts.append(_block("Jawaban wawancara yang tercatat:", answers))
    parts += [
        _block("Perlu ditangani segera:", _group(structured, URGENT)),
        _block("Perlu diperhatikan dan sebaiknya dibahas dengan dokter:", _group(structured, WATCH)),
        _block("Tampak dalam batas normal:", _group(structured, NORMAL)),
    ]
    others = [e for e in structured if str(e.get("status") or "") not in {URGENT, WATCH, NORMAL}]
    if others:
        parts.append(_block("Hasil lain yang tercatat:", [_headline(e) for e in others]))
    if objective.notes.strip():
        parts.append(f"Catatan pemeriksaan dari Anda:\n{objective.notes.strip()}")
    parts.append("Ini rangkuman otomatis dari isi catatan terbaru, bukan diagnosis. Dokter yang menetapkan arti akhirnya.")
    return "\n\n".join(p for p in parts if p)
