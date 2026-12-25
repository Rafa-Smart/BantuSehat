"""Penafsiran hasil untuk SOAP: aturan deterministik (bukan AI) yang menjelaskan arti tiap temuan."""

from __future__ import annotations

from typing import Any, Dict, Optional

from app.domain.entities.soap_evidence import EvidenceItem

from . import brain_motor, senses, sources, vitals
from .titles import INSTRUMENT_TITLES
from .types import INFO, NORMAL, URGENT, WATCH, Interpretation


def interpret_measurement(instrument: str, metrics: Dict[str, Any], quality: str, title: str) -> Interpretation:
    """Penafsiran satu hasil deteksi dini (juga dipakai layar ringkasan pengukuran)."""
    found: Optional[Interpretation] = (
        vitals.interpret(instrument, metrics, quality)
        or senses.interpret(instrument, metrics)
        or brain_motor.interpret(instrument, metrics)
    )
    if found is not None:
        return found
    shown = ", ".join(f"{k}: {v}" for k, v in list(metrics.items())[:4])
    return Interpretation(
        f"{title}: {shown}." if shown else f"{title}: tidak ada nilai tercatat.",
        "Hasil ini perkiraan awal dari alat skrining mandiri, bukan diagnosis.",
        "Bawa riwayat ini saat konsultasi dengan dokter.",
        INFO,
    )


def measurement_title(instrument: str) -> str:
    return INSTRUMENT_TITLES.get(instrument, f"Deteksi Dini ({instrument or 'Alat'})")


def _measurement(item: EvidenceItem) -> Interpretation:
    f = item.facts
    metrics = f.get("metrics") if isinstance(f.get("metrics"), dict) else {}
    return interpret_measurement(str(f.get("instrument") or ""), metrics, str(f.get("quality_status") or "unknown"), item.title)


_DISPATCH = {
    "consultation": sources.consultation, "screening": sources.screening, "lab": sources.lab,
    "skin": sources.skin, "wound": sources.wound, "manual_note": sources.manual_note,
}


def interpret_item(item: EvidenceItem) -> Interpretation:
    """Hasil, arti, dan langkah berikutnya untuk satu sumber bukti."""
    handler = _DISPATCH.get(item.source_type)
    if handler is not None:
        return handler(item.facts)
    return _measurement(item)


def interpretation_payload(item: EvidenceItem) -> Dict[str, Any]:
    return interpret_item(item).as_dict()


__all__ = ["Interpretation", "interpret_item", "interpret_measurement", "measurement_title", "interpretation_payload", "INFO", "NORMAL", "URGENT", "WATCH"]
