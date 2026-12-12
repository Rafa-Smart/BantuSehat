"""Fail-closed validation of the skin-lesion JSON returned by the Gemini and Groq gateways.

Both providers share this validation verbatim; only the "incomplete response" message and the
transport-level JSON extraction differ and stay in each gateway.
"""

import math
from typing import Any, Dict, Tuple

from app.domain.entities.skin_record import LesionRiskLevel
from app.domain.services.dermascan_taxonomy import (
    DERMASCAN_OUT_OF_SCOPE_CODES,
    DERMASCAN_TAXONOMY,
    evaluate_abcde_risk,
)

REQUIRED_SKIN_FIELDS = {
    "predicted_class_code", "confidence", "focal_box", "asymmetry_detected",
    "border_irregular", "detected_colors", "clinical_notes",
}


def _validate_class_code(parsed: Dict[str, Any]) -> str:
    code = str(parsed["predicted_class_code"]).lower()
    if code not in DERMASCAN_TAXONOMY:
        raise ValueError("Kode kelas lesi tidak dikenal.")
    return code


def _validate_confidence(parsed: Dict[str, Any]) -> float:
    raw_confidence = parsed["confidence"]
    if isinstance(raw_confidence, bool) or not isinstance(raw_confidence, (int, float)):
        raise ValueError("Confidence vision bukan angka.")
    confidence = float(raw_confidence)
    if not math.isfinite(confidence) or not 0.0 <= confidence <= 1.0:
        raise ValueError("Confidence vision berada di luar rentang 0..1.")
    return confidence


def _validate_focal_box(parsed: Dict[str, Any]) -> Tuple[int, int, int, int]:
    focal_box_raw = parsed["focal_box"]
    if (not isinstance(focal_box_raw, list) or len(focal_box_raw) != 4
            or any(type(v) is not int for v in focal_box_raw)):
        raise ValueError("Kotak fokus vision tidak valid.")
    ymin, xmin, ymax, xmax = focal_box_raw
    if (ymax > 224 or xmax > 224) and 0 <= ymin < ymax <= 1000 and 0 <= xmin < xmax <= 1000:
        ymin = int(ymin * 224 / 1000)
        xmin = int(xmin * 224 / 1000)
        ymax = max(ymin + 1, min(224, int(ymax * 224 / 1000)))
        xmax = max(xmin + 1, min(224, int(xmax * 224 / 1000)))
    if not (0 <= ymin < ymax <= 224 and 0 <= xmin < xmax <= 224):
        raise ValueError("Koordinat kotak fokus vision berada di luar gambar.")
    return (ymin, xmin, ymax, xmax)


def _validate_visual_findings(parsed: Dict[str, Any]) -> None:
    raw_asymmetry = parsed["asymmetry_detected"]
    raw_border = parsed["border_irregular"]
    colors = parsed["detected_colors"]
    clinical_notes = parsed["clinical_notes"]
    if type(raw_asymmetry) is not bool or type(raw_border) is not bool:
        raise ValueError("Temuan visual asimetri atau tepi tidak valid.")
    if (not isinstance(colors, list) or len(colors) > 8
            or any(not isinstance(color, str) or not color.strip() for color in colors)):
        raise ValueError("Daftar warna lesi tidak valid.")
    if not isinstance(clinical_notes, str) or not 20 <= len(clinical_notes.strip()) <= 2000:
        raise ValueError("Catatan klinis vision tidak valid.")


_FULL_FRAME = (0, 0, 224, 224)
_OUT_OF_SCOPE_REQUIRED_FIELDS = {"predicted_class_code", "confidence"}


def missing_skin_fields(parsed: Dict[str, Any]) -> set:
    """Fields missing from a skin response. Out-of-scope answers need only the class and confidence."""
    code = str(parsed.get("predicted_class_code", "")).lower() if isinstance(parsed, dict) else ""
    required = (
        _OUT_OF_SCOPE_REQUIRED_FIELDS if code in DERMASCAN_OUT_OF_SCOPE_CODES else REQUIRED_SKIN_FIELDS
    )
    return set(required).difference(parsed)


def _out_of_scope_focal_box(parsed: Dict[str, Any]) -> Tuple[int, int, int, int]:
    """Out-of-scope answers often carry an empty box such as [0, 0, 0, 0]; treat that as no lesion box."""
    if "focal_box" not in parsed:
        return _FULL_FRAME
    try:
        return _validate_focal_box(parsed)
    except ValueError:
        return _FULL_FRAME


def validate_skin_vision_parsed(parsed: Dict[str, Any]) -> Tuple[str, float, Tuple[int, int, int, int]]:
    """Validate a skin response; return (class code, confidence, focal box in 0..224).

    Out-of-scope answers (not a lesion, wound, inflammation) are valid without a lesion
    box or ABCDE findings, so a correct refusal is not reported as a vision failure.
    """
    code = _validate_class_code(parsed)
    confidence = _validate_confidence(parsed)
    if code in DERMASCAN_OUT_OF_SCOPE_CODES:
        return code, confidence, _out_of_scope_focal_box(parsed)
    focal_box = _validate_focal_box(parsed)
    _validate_visual_findings(parsed)
    return code, confidence, focal_box


def derive_skin_risk_level(code: str, parsed: Dict[str, Any]) -> LesionRiskLevel:
    """ABCDE risk, never below the taxonomy's minimum for the predicted class."""
    tax_info = DERMASCAN_TAXONOMY[code]
    if code in DERMASCAN_OUT_OF_SCOPE_CODES:
        return LesionRiskLevel.UNKNOWN
    risk_level, _ = evaluate_abcde_risk(
        asymmetry_detected=parsed["asymmetry_detected"],
        border_irregular=parsed["border_irregular"],
        color_count=len(parsed["detected_colors"]),
        detected_colors=parsed["detected_colors"],
        diameter_mm=None,
        evolving_signs=None,
        clinical_notes=parsed["clinical_notes"],
    )
    if tax_info["risk_level"] == LesionRiskLevel.HIGH:
        risk_level = LesionRiskLevel.HIGH
    elif tax_info["risk_level"] == LesionRiskLevel.MODERATE:
        risk_level = LesionRiskLevel.MODERATE
    return risk_level
