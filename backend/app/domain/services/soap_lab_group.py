"""Satu kartu hasil laboratorium untuk tampilan SOAP: tabel per parameter, penjelasan awam, dan foto sumber.

Dibangun saat respons disusun dari entri per-parameter yang tersimpan, sehingga catatan lama dan baru
tampil sama dan data tersimpan tidak berubah.
"""

from __future__ import annotations

import re
from types import SimpleNamespace
from typing import Any, Dict, List, Optional

from app.domain.services.scan_plain_language import lab_plain_summary

_STATUS_LABEL = {"normal": "Normal", "high": "Di atas normal", "low": "Di bawah normal", "panic": "Kritis"}
_LEVEL_OF = {"normal": "normal", "high": "perhatian", "low": "perhatian", "panic": "segera"}
_ORDER = {"segera": 0, "perhatian": 1, "normal": 2}
_RANGE = re.compile(r"(-?\d+(?:[.,]\d+)?)\s*[-–]\s*(-?\d+(?:[.,]\d+)?)")


def _metric(entry: Dict[str, Any], label: str) -> str:
    for m in entry.get("metrics") or []:
        if str(m.get("label", "")).strip().lower() == label:
            return str(m.get("value", "")).strip()
    return ""


def _to_float(text: Any) -> Optional[float]:
    try:
        return float(str(text).replace(",", "."))
    except (TypeError, ValueError):
        return None


def _row(entry: Dict[str, Any]) -> Dict[str, Any]:
    status = _metric(entry, "status").lower()
    name = _metric(entry, "test name") or str(entry.get("title", "")).replace("Hasil Lab:", "").strip() or "Parameter lab"
    return {
        "name": name, "value": _metric(entry, "value"), "unit": _metric(entry, "unit"),
        "ref": _metric(entry, "ref range"), "status": status,
        "status_label": _STATUS_LABEL.get(status, "Belum dapat dinilai"),
        "level": _LEVEL_OF.get(status, "info"),
    }


def _shim(row: Dict[str, Any]) -> SimpleNamespace:
    found = _RANGE.search(row["ref"])
    low, high = (_to_float(found.group(1)), _to_float(found.group(2))) if found else (None, None)
    status = row["status"] if row["status"] in _STATUS_LABEL else "normal"
    return SimpleNamespace(
        status=SimpleNamespace(value=status), unit=row["unit"],
        extracted_value=_to_float(row["value"]) if _to_float(row["value"]) is not None else row["value"],
        ref_min=low if low is not None else "?", ref_max=high if high is not None else "?",
        description="", test_name=row["name"],
    )


def _group(entries: List[Dict[str, Any]]) -> Dict[str, Any]:
    rows = sorted((_row(e) for e in entries), key=lambda r: _ORDER.get(r["level"], 3))
    abnormal = [r for r in rows if r["level"] in {"perhatian", "segera"}]
    level = "segera" if any(r["level"] == "segera" for r in rows) else "perhatian" if abnormal else "normal"
    group: Dict[str, Any] = {
        "title": f"Hasil laboratorium ({len(rows)} parameter)",
        "source_type": "lab",
        "captured_at": entries[0].get("captured_at"),
        "status": level,
        "lines": [f"{len(rows)} parameter diperiksa: {len(rows) - len(abnormal)} normal, {len(abnormal)} di luar batas normal."],
        "metrics": [],
        "lab_rows": rows,
        "plain": next((e["plain"] for e in entries if isinstance(e.get("plain"), dict) and e["plain"]), None)
        or lab_plain_summary(items=[_shim(r) for r in rows], panic_count=sum(r["status"] == "panic" for r in rows)),
    }
    image = next((e.get("image_path") for e in entries if e.get("image_path")), None)
    if image:
        group["image_path"] = image
    return group


def group_lab_entries(structured: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Gabungkan entri lab per-parameter menjadi satu kartu, ditaruh di posisi entri lab pertama."""
    labs = [e for e in structured if e.get("source_type") == "lab" and not e.get("lab_rows")]
    if not labs:
        return structured
    out: List[Dict[str, Any]] = []
    placed = False
    for entry in structured:
        if entry in labs:
            if not placed:
                out.append(_group(labs))
                placed = True
        else:
            out.append(entry)
    return out
