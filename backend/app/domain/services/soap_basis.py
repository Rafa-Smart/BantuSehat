"""Rangkuman dan "dasar penyusunan" SOAP: menjelaskan dari sumber mana tiap isi catatan berasal.

Seluruhnya disusun deterministik dari fakta bukti yang tersimpan (bukan AI). Hanya angka dan
status yang ada di data yang ditulis; yang tidak ada dinyatakan "belum tercatat".
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from app.domain.entities.soap_evidence import EvidenceBundle, EvidenceItem
from app.domain.services.soap_interpretation import interpret_item

SOURCE_LABELS = {
    "consultation": "Chat AI",
    "screening": "Wawancara AI (skrining)",
    "measurement": "Deteksi dini (pengukuran)",
    "lab": "Hasil lab",
    "skin": "Scan kulit",
    "wound": "Scan luka",
    "manual_note": "Catatan Anda",
}
SECTION_BY_SOURCE = {
    "consultation": "Keluhan (S)",
    "screening": "Keluhan (S)",
    "manual_note": "Keluhan (S)",
    "measurement": "Pemeriksaan (O)",
    "lab": "Pemeriksaan (O)",
    "skin": "Pemeriksaan (O)",
    "wound": "Pemeriksaan (O)",
}
_RISK = {"emergency": "darurat", "high": "tinggi", "medium": "sedang", "moderate": "sedang", "low": "rendah"}
_URGENCY = {"green": "hijau (pantau mandiri)", "yellow": "kuning (perlu dinilai tenaga kesehatan)", "red": "merah (darurat)"}
_LAB_STATUS = {"high": "di atas rentang normal", "low": "di bawah rentang normal", "normal": "dalam rentang normal", "panic": "pada nilai kritis"}
_MAX_TEXT = 300


def _clean(text: Any) -> str:
    return " ".join(str(text).split())[:_MAX_TEXT]


def _risk(value: Any) -> str:
    return _RISK.get(str(value or "").lower(), "belum diketahui")


def _consultation_lines(f: Dict[str, Any]) -> List[str]:
    lines = [f"Keluhan utama: {_clean(f.get('chief_complaint') or 'belum tercatat')}."]
    if f.get("duration_days") is not None:
        lines.append(f"Sudah berlangsung {f['duration_days']} hari.")
    if f.get("pain_scale") is not None:
        lines.append(f"Skala nyeri yang Anda laporkan: {f['pain_scale']} dari 10.")
    urgency = _URGENCY.get(str(f.get("urgency") or ""))
    if urgency:
        lines.append(f"Tingkat urgensi dari chat: {urgency}.")
    messages = f.get("messages") or []
    if messages:
        lines.append(f"Berasal dari {len(messages)} pesan percakapan.")
    return lines


def _screening_lines(f: Dict[str, Any]) -> List[str]:
    lines = [f"Modul wawancara: {_clean(f.get('module_title') or f.get('title') or 'belum tercatat')}."]
    score = f.get("score")
    lines.append(f"Tingkat risiko hasil wawancara: {_risk(f.get('risk_level'))}" + (f" (skor {score})." if score is not None else "."))
    if f.get("summary"):
        lines.append(f"Ringkasan hasil: {_clean(f['summary'])}")
    flags = [str(x) for x in (f.get("red_flags") or []) if str(x).strip()]
    lines.append("Tanda bahaya: " + "; ".join(_clean(x) for x in flags) + "." if flags else "Tidak ada tanda bahaya yang tercatat.")
    answers = f.get("answers") or {}
    if answers:
        lines.append(f"Berdasarkan {len(answers)} jawaban Anda.")
    return lines


def _measurement_lines(item: EvidenceItem) -> List[str]:
    lines = [interpret_item(item).result]
    if str(item.facts.get("quality_status") or "unknown") not in {"unknown", "good", "ok"}:
        lines.append(f"Kualitas pengukuran: {_clean(item.facts['quality_status'])}; hasil perlu diulang bila meragukan.")
    return lines


def _lab_lines(f: Dict[str, Any]) -> List[str]:
    status = _LAB_STATUS.get(str(f.get("status") or "").lower(), "belum dapat dinilai")
    ref = f"Rentang acuan {f['ref_range']}. " if f.get("ref_range") else ""
    return [f"{_clean(f.get('test_name') or 'Tes lab')}: {f.get('value')} {f.get('unit') or ''}".strip() + f", {status}. {ref}".rstrip()]


def _skin_lines(f: Dict[str, Any]) -> List[str]:
    conf = f.get("confidence")
    pct = f" (keyakinan model {round(conf * 100)}%)" if isinstance(conf, (int, float)) and not isinstance(conf, bool) else ""
    lines = [f"Kelas terdekat menurut model: {_clean(f.get('predicted_class') or 'belum tercatat')}{pct}.",
             f"Tingkat risiko: {_risk(f.get('risk_level'))}."]
    if f.get("abcde_score"):
        lines.append(f"Skor kriteria ABCDE: {_clean(f['abcde_score'])}.")
    return lines


def _yes_no(value: Any, yes: str, no: str, unknown: str) -> str:
    return yes if value is True else no if value is False else unknown


def _wound_lines(f: Dict[str, Any]) -> List[str]:
    lines = [f"Jenis luka menurut model: {_clean(f.get('wound_type') or 'belum tercatat')}."]
    lines.append(_yes_no(f.get("infection_signs"), "Ada indikasi infeksi.", "Tidak ada indikasi infeksi yang terbaca.", "Indikasi infeksi belum diketahui."))
    if f.get("tetanus_risk") is True:
        lines.append("Perlu penilaian pencegahan tetanus oleh tenaga kesehatan.")
    level = _URGENCY.get(str(f.get("emergency_level") or ""))
    if level:
        lines.append(f"Tingkat darurat: {level}.")
    return lines


def describe_item(item: EvidenceItem) -> List[str]:
    """Kalimat awam tentang apa yang diambil dari satu sumber."""
    f = item.facts
    if item.source_type == "consultation":
        return _consultation_lines(f)
    if item.source_type == "screening":
        return _screening_lines(f)
    if item.source_type == "measurement":
        return _measurement_lines(item)
    if item.source_type == "lab":
        return _lab_lines(f)
    if item.source_type == "skin":
        return _skin_lines(f)
    if item.source_type == "wound":
        return _wound_lines(f)
    return [f"Catatan Anda: {_clean(f.get('note') or 'kosong')}"]


def _meaning_lines(item: EvidenceItem) -> List[str]:
    """Arti dan langkah berikutnya, ditaruh setelah fakta mentah agar pembaca langsung paham."""
    return interpret_item(item).lines()[1:]


def _urgency_source_id(bundle: EvidenceBundle) -> Optional[str]:
    for wanted in ("consultation", "screening"):
        for item in bundle.items:
            if item.source_type == wanted:
                return item.source_id
    return None


def build_basis(bundle: EvidenceBundle) -> List[Dict[str, Any]]:
    """Per sumber: alasan muncul, apa yang diambil, bagian mana yang dipengaruhi, dan keterbatasannya."""
    urgency_id = _urgency_source_id(bundle)
    basis: List[Dict[str, Any]] = []
    for item in bundle.items:
        label = SOURCE_LABELS.get(item.source_type, item.source_type)
        affects = [SECTION_BY_SOURCE.get(item.source_type, "Keluhan (S)")]
        if item.source_id == urgency_id:
            affects.append("Penilaian (A): tingkat urgensi")
        basis.append({
            "source_type": item.source_type,
            "source_id": item.source_id,
            "label": label,
            "title": _clean(item.title),
            "captured_at": item.captured_at,
            "reason": f"Dimasukkan karena Anda memilih menyimpan {label.lower()} tanggal {str(item.captured_at)[:10]}.",
            "taken": describe_item(item) + _meaning_lines(item),
            "affects": affects,
            "limits": [f"{_clean(m)} belum tercatat." for m in item.missing],
        })
    return basis


def build_plain_summary(bundle: EvidenceBundle) -> str:
    """Rangkuman singkat berbahasa awam, satu butir per sumber, plus hal yang belum diketahui."""
    if not bundle.items:
        return ""
    lines = [f"Catatan ini disusun dari {len(bundle.items)} sumber yang Anda simpan:"]
    for item in bundle.items:
        label = SOURCE_LABELS.get(item.source_type, item.source_type)
        meaning = interpret_item(item).meaning
        lines.append(f"- {label}: {describe_item(item)[0]}" + (f" {meaning}" if meaning else ""))
    if bundle.completeness:
        lines.append("Belum lengkap: " + "; ".join(_clean(c) for c in bundle.completeness[:5]) + ".")
    lines.append("Ini rangkuman data yang tersimpan, bukan diagnosis. Diagnosis hanya ditetapkan dokter.")
    return "\n".join(lines)
