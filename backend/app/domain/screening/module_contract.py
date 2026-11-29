"""Minimum catalog contract required before a module can be evaluated."""

from typing import Any


RISK_LEVELS = ("low", "medium", "high", "emergency")


def validate_screening_module(module: dict[str, Any]) -> None:
    if not module.get("id") or not module.get("version") or not module.get("questions"):
        raise ValueError("Identitas, versi, atau pertanyaan modul skrining tidak lengkap.")
    thresholds = module.get("scoring", {}).get("thresholds", {})
    outcomes = module.get("outcomes", {})
    if not all(level in thresholds for level in RISK_LEVELS[:3]):
        raise ValueError("Ambang risiko modul skrining tidak lengkap.")
    if not all(level in outcomes for level in RISK_LEVELS):
        raise ValueError("Hasil risiko modul skrining tidak lengkap.")
    for level in RISK_LEVELS[:3]:
        bounds = thresholds[level]
        if not isinstance(bounds, list) or len(bounds) != 2 or not all(
            type(value) in (int, float) for value in bounds
        ) or bounds[0] > bounds[1]:
            raise ValueError(f"Ambang risiko {level} tidak valid.")
    low, medium, high = (thresholds[level] for level in RISK_LEVELS[:3])
    if low[0] != 0 or medium[0] != low[1] + 1 or high[0] != medium[1] + 1:
        raise ValueError("Ambang risiko tidak berurutan atau memiliki celah.")
    ids = [question.get("id") for question in module["questions"]]
    if None in ids or len(ids) != len(set(ids)):
        raise ValueError("ID pertanyaan modul skrining tidak valid.")
    for question in module["questions"]:
        qtype = question.get("type", "single")
        options = question.get("options", [])
        if qtype not in ("single", "multi", "number") or not isinstance(options, list):
            raise ValueError("Tipe atau opsi pertanyaan tidak valid.")
        values = [option.get("value") for option in options if isinstance(option, dict)]
        if qtype != "number" and (not values or len(values) != len(options)
                                  or None in values or len(values) != len(set(values))):
            raise ValueError("Opsi pertanyaan tidak lengkap atau duplikat.")
    if any(rule.get("risk_level") not in (*RISK_LEVELS, None) for rule in module.get("rules", [])):
        raise ValueError("Tingkat risiko aturan tidak valid.")
