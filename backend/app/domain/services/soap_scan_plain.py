"""Ringkasan awam hasil scan kulit/luka untuk catatan SOAP (disusun dari rekam tersimpan, tanpa AI)."""

from __future__ import annotations

from typing import Any, Dict, Optional

from app.domain.services.dermascan_taxonomy import DERMASCAN_TAXONOMY
from app.domain.services.scan_plain_language import skin_plain_summary, wound_plain_summary


def _norm(text: Any) -> str:
    return " ".join(str(text or "").lower().split())


def skin_code_for(label: Any) -> str:
    """Cari kode jenis temuan dari nama yang tersimpan; bila tak dikenal → 'not_assessable'."""
    wanted = _norm(label)
    for code, info in DERMASCAN_TAXONOMY.items():
        names = {code, _norm(info.get("scientific_name")), _norm(info.get("indonesian_name"))}
        if wanted in names or any(n and n in wanted for n in names if len(n) > 4):
            return code
    return "not_assessable"


def skin_plain_for_row(row: Dict[str, Any]) -> Dict[str, Any]:
    return skin_plain_summary(
        predicted_code=skin_code_for(row.get("predicted_class")),
        final_risk=str(row.get("risk_level") or ""),
        asymmetry=None, border_irregular=None, colors=[], evolving=None, profile_flags=[],
    )


def _days(row: Dict[str, Any]) -> Optional[tuple]:
    low, high = row.get("estimated_healing_min_days"), row.get("estimated_healing_max_days")
    return (low, high) if isinstance(low, int) and isinstance(high, int) else None


def wound_plain_for_row(row: Dict[str, Any]) -> Dict[str, Any]:
    return wound_plain_summary(
        wound_name=str(row.get("wound_type") or "luka"),
        emergency_level=str(row.get("emergency_level") or ""),
        infection_signs=bool(row.get("infection_signs")),
        tetanus_assessment=bool(row.get("tetanus_risk")),
        healing_days=_days(row), profile_flags=[],
    )
