"""Pencarian modul wawancara dari berkas lokal untuk menerjemahkan jawaban tersimpan menjadi tanya-jawab."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

_MODULES_DIR = Path(__file__).resolve().parent / "modules"


@lru_cache(maxsize=1)
def _modules_by_title() -> Dict[str, Dict[str, Any]]:
    found: Dict[str, Dict[str, Any]] = {}
    for path in sorted(_MODULES_DIR.glob("*.json")):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        title = str(data.get("title") or "").strip().lower()
        if title and isinstance(data.get("questions"), list):
            found[title] = data
    return found


def find_module_by_title(title: Any) -> Optional[Dict[str, Any]]:
    return _modules_by_title().get(str(title or "").strip().lower())


def _option_label(question: Dict[str, Any], value: Any) -> str:
    for option in question.get("options") or []:
        if isinstance(option, dict) and option.get("value") == value:
            return str(option.get("label") or value)
    return str(value)


def _answer_text(question: Dict[str, Any], raw: Any) -> str:
    if isinstance(raw, list):
        return "; ".join(_option_label(question, v) for v in raw) or "Tidak ada yang dipilih"
    return _option_label(question, raw)


def build_interview_qa(module: Optional[Dict[str, Any]], answers: Dict[str, Any]) -> List[Dict[str, str]]:
    """Pasangan pertanyaan-jawaban dalam urutan modul; hanya yang benar-benar dijawab pasien."""
    if not module or not isinstance(answers, dict):
        return []
    qa: List[Dict[str, str]] = []
    for question in module.get("questions") or []:
        qid = question.get("id")
        if qid not in answers or answers[qid] is None:
            continue
        text = str(question.get("text_plain") or question.get("text_doctor_style") or qid).strip()
        qa.append({"question": text, "answer": _answer_text(question, answers[qid])})
    return qa
