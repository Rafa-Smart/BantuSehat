"""Menyusun bagian S/O SOAP yang terstruktur dari bukti: tanya-jawab wawancara dan hasil pemeriksaan."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.domain.entities.soap_evidence import EvidenceBundle, EvidenceItem
from app.domain.screening.module_lookup import build_interview_qa, find_module_by_title
from app.domain.services.soap_answer_sheet import sanitize_answer_sheet
from app.domain.services.soap_interpretation import interpret_item

INTERVIEW_SOURCES = {"consultation", "screening"}
EXAM_SOURCES = {"measurement", "lab", "skin", "wound"}
OMITTED_FOR_INTERVIEW = (
    "Tidak ada hasil pemeriksaan: catatan ini berasal dari wawancara AI. "
    "Seluruh pertanyaan dan jawaban ada di bagian Keluhan."
)
_MAX_METRICS = 14
_HIDDEN_METRIC_KEYS = frozenset({"image_path", "plain"})
_MAX_QA_TEXT = 400


def classify_source_kind(bundle: EvidenceBundle) -> str:
    types = {item.source_type for item in bundle.items}
    has_interview = bool(types & INTERVIEW_SOURCES)
    has_exam = bool(types & EXAM_SOURCES)
    if has_interview and has_exam:
        return "mixed"
    if has_interview:
        return "interview"
    if has_exam:
        return "scan" if types & {"lab", "skin", "wound"} else "detection"
    return "manual"


def _clip(text: Any) -> str:
    return " ".join(str(text).split())[:_MAX_QA_TEXT]


def _chat_qa(messages: List[Dict[str, Any]]) -> List[Dict[str, str]]:
    qa: List[Dict[str, str]] = []
    question: Optional[str] = None
    for message in messages:
        content = _clip(message.get("content") or "")
        if not content:
            continue
        if str(message.get("sender")) == "pasien":
            if question is not None:
                qa.append({"question": question, "answer": content})
                question = None
        else:
            question = content
    return qa


def build_subjective_qa(bundle: EvidenceBundle) -> List[Dict[str, str]]:
    qa: List[Dict[str, str]] = []
    for item in bundle.items:
        if item.source_type == "screening":
            module = find_module_by_title(item.facts.get("module_title") or item.facts.get("title"))
            qa.extend(build_interview_qa(module, item.facts.get("answers") or {}))
        elif item.source_type == "consultation":
            qa.extend(_chat_qa(list(item.facts.get("messages") or [])))
    return qa


def _flat_metrics(facts: Dict[str, Any]) -> List[Dict[str, str]]:
    metrics = facts.get("metrics")
    source = metrics if isinstance(metrics, dict) else facts
    out: List[Dict[str, str]] = []
    for key, value in source.items():
        if key in _HIDDEN_METRIC_KEYS:
            continue
        if isinstance(value, bool) or not isinstance(value, (int, float, str)) or value == "":
            continue
        out.append({"label": str(key).replace("_", " ").capitalize(), "value": _clip(value)})
        if len(out) >= _MAX_METRICS:
            break
    return out


def _answer_sheet(facts: Dict[str, Any]) -> List[Dict[str, Any]]:
    metrics = facts.get("metrics")
    return sanitize_answer_sheet(metrics.get("answer_sheet") if isinstance(metrics, dict) else None)


def _structured_entry(item: EvidenceItem) -> Dict[str, Any]:
    interp = interpret_item(item)
    entry = {
        "title": item.title,
        "source_type": item.source_type,
        "captured_at": item.captured_at,
        "status": interp.level,
        "lines": interp.lines(),
        "metrics": _flat_metrics(item.facts),
    }
    if isinstance(item.facts.get("plain"), dict) and item.facts["plain"]:
        entry["plain"] = item.facts["plain"]
    if isinstance(item.facts.get("image_path"), str) and item.facts["image_path"]:
        entry["image_path"] = item.facts["image_path"]
    sheet = _answer_sheet(item.facts)
    if sheet:  # kunci hanya ada bila tes memang menyimpan rincian butir
        entry["answer_sheet"] = sheet
    return entry


_RISK_LABEL = {"low": "Rendah", "medium": "Sedang", "high": "Tinggi", "emergency": "Darurat"}


def _screening_entry(item: EvidenceItem) -> Dict[str, Any]:
    """Hasil wawancara sebagai hasil pemeriksaan: skor, tingkat risiko, dan penjelasan yang sama dengan halaman hasil."""
    entry = _structured_entry(item)
    facts = item.facts
    metrics = [{"label": "Modul", "value": _clip(facts.get("module_title") or facts.get("title") or "Wawancara AI")}]
    risk = _RISK_LABEL.get(str(facts.get("risk_level") or "").lower())
    if risk:
        metrics.append({"label": "Tingkat risiko", "value": risk})
    if isinstance(facts.get("score"), (int, float)) and not isinstance(facts.get("score"), bool):
        metrics.append({"label": "Skor", "value": _clip(facts["score"])})
    for rule in facts.get("triggered_rules") or []:
        text = str(rule.get("explanation") if isinstance(rule, dict) else rule).strip()
        if text:
            metrics.append({"label": "Aturan terpicu", "value": _clip(text)})
    entry["metrics"] = metrics[:_MAX_METRICS]
    return entry


def build_structured_objective(bundle: EvidenceBundle) -> List[Dict[str, Any]]:
    return [
        _screening_entry(item) if item.source_type == "screening" else _structured_entry(item)
        for item in bundle.items
        if item.source_type in EXAM_SOURCES or item.source_type == "screening"
    ]


def objective_omitted_reason(bundle: EvidenceBundle, kind: str) -> str:
    """Alasan bagian Objektif kosong: hanya untuk wawancara chat tanpa hasil skrining."""
    has_screening = any(item.source_type == "screening" for item in bundle.items)
    return OMITTED_FOR_INTERVIEW if kind == "interview" and not has_screening else ""


def screening_plan_lines(bundle: EvidenceBundle) -> List[str]:
    """Langkah tindak lanjut dari hasil skrining (penjelasan awam + langkah sistem + tanda bahaya), tanpa duplikat."""
    lines: List[str] = []
    for item in bundle.items:
        if item.source_type != "screening":
            continue
        plain = item.facts.get("plain") if isinstance(item.facts.get("plain"), dict) else {}
        steps = [*(plain.get("actions") or []), *(item.facts.get("next_steps") or [])]
        warnings = [*(plain.get("warning_signs") or []), *(item.facts.get("red_flags") or [])]
        lines.extend(str(s).strip() for s in steps if str(s).strip())
        lines.extend(f"Segera ke fasilitas kesehatan bila: {str(w).strip()}" for w in warnings if str(w).strip())
    return list(dict.fromkeys(lines))
