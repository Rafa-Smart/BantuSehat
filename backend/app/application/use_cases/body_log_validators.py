"""Validator catatan tubuh sederhana: suhu, saturasi oksigen (SpO2), dan tidur."""

import math
from typing import Any



def _error(message: str) -> Exception:
    from app.application.use_cases.manage_measurements import MeasurementValidationError

    return MeasurementValidationError(message)


def _is_int(value: Any, low: int, high: int) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and low <= value <= high


def _is_num(value: Any, low: float, high: float) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value) and low <= value <= high


def _validate_body_temperature(source_type: str, result: dict[str, Any]) -> None:
    if not _is_num(result.get("temperature_c"), 30.0, 45.0):
        raise _error("Suhu tubuh harus 30–45 °C.")
    if source_type != "manual":
        raise _error("Sumber catatan suhu tubuh tidak sesuai.")


def _validate_spo2_log(source_type: str, result: dict[str, Any]) -> None:
    if not _is_num(result.get("spo2_pct"), 50.0, 100.0):
        raise _error("Saturasi oksigen harus 50–100%.")
    if "pulse_bpm" in result and result["pulse_bpm"] is not None and not _is_int(result["pulse_bpm"], 30, 220):
        raise _error("Nilai nadi tidak valid.")
    if source_type != "manual":
        raise _error("Sumber catatan saturasi oksigen tidak sesuai.")


def _validate_sleep_log(source_type: str, result: dict[str, Any]) -> None:
    if not _is_num(result.get("sleep_hours"), 0.0, 24.0):
        raise _error("Lama tidur harus 0–24 jam.")
    quality = result.get("quality")
    if quality is not None and not _is_int(quality, 1, 5):
        raise _error("Kualitas tidur harus 1–5.")
    if source_type != "manual":
        raise _error("Sumber catatan tidur tidak sesuai.")


BODY_LOG_VALIDATORS = {
    "body_temperature": _validate_body_temperature,
    "spo2_log": _validate_spo2_log,
    "sleep_log": _validate_sleep_log,
}
