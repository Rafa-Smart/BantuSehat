"""Fat use case for validating, persisting, listing, and deleting device measurements."""

import math
from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

from app.application.use_cases.body_log_validators import BODY_LOG_VALIDATORS
from app.domain.repositories.base_measurement_repository import BaseMeasurementRepository


class MeasurementValidationError(ValueError):
    """Raised when a typed measurement payload fails domain validation."""


def validate_instrument_result(
    instrument_id: str,
    source_type: str,
    result: dict[str, Any],
) -> None:
    """Dispatch to the instrument's validator; unknown instruments are accepted unchanged."""
    validator = _INSTRUMENT_VALIDATORS.get(instrument_id)
    if validator is not None:
        validator(source_type, result)


def _is_int(value: Any, low: int, high: int) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and low <= value <= high


def _validate_color_vision(source_type: str, result: dict[str, Any]) -> None:
    total, correct = result.get("plates_total"), result.get("plates_correct")
    if not _is_int(total, 4, 24) or not _is_int(correct, 0, 24) or correct > total:
        raise MeasurementValidationError("Ringkasan jawaban skrining warna tidak valid.")
    if not isinstance(result.get("control_passed"), bool):
        raise MeasurementValidationError("Status plat kontrol skrining warna tidak valid.")
    if source_type != "color_plate_response":
        raise MeasurementValidationError("Sumber skrining warna tidak sesuai.")


_HEARING_FREQUENCIES = {250, 500, 1000, 2000, 4000, 6000, 8000}


def _is_num(value: Any, low: float, high: float) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
        and low <= value <= high
    )


def _validate_hearing(source_type: str, result: dict[str, Any]) -> None:
    for ear in ("right", "left"):
        heard = result.get(f"{ear}_heard_hz")
        if not isinstance(heard, list) or len(heard) > len(_HEARING_FREQUENCIES):
            raise MeasurementValidationError("Daftar nada terdengar tidak valid.")
        if any(not _is_int(hz, 1, 20000) or hz not in _HEARING_FREQUENCIES for hz in heard):
            raise MeasurementValidationError("Frekuensi skrining pendengaran tidak didukung.")
    if result.get("calibrated") is not False:
        raise MeasurementValidationError("Skrining pendengaran ini tidak terkalibrasi (calibrated harus false).")
    if "false_positive_rate" in result and not _is_num(result.get("false_positive_rate"), 0.0, 1.0):
        raise MeasurementValidationError("Rasio false positive pendengaran tidak valid.")
    if source_type != "pure_tone_response":
        raise MeasurementValidationError("Sumber skrining pendengaran tidak sesuai.")


def _validate_digits_in_noise(source_type: str, result: dict[str, Any]) -> None:
    trials = result.get("trials")
    correct = result.get("correct_triplets")
    if (
        not _is_num(result.get("srt_rel_db"), -20.0, 20.0)
        or not _is_int(trials, 6, 30)
        or not _is_int(correct, 0, 30)
        or correct > trials
    ):
        raise MeasurementValidationError("Ringkasan skrining Digits-in-Noise tidak valid.")
    if result.get("calibrated") is not False:
        raise MeasurementValidationError("Skrining Digits-in-Noise ini tidak terkalibrasi (calibrated harus false).")
    if source_type != "digits_in_noise_response":
        raise MeasurementValidationError("Sumber skrining Digits-in-Noise tidak sesuai.")


def _validate_cognitive(source_type: str, result: dict[str, Any]) -> None:
    task = result.get("task")
    if task == "reaction":
        valid = _is_int(result.get("median_ms"), 100, 3000) and _is_int(result.get("lapses"), 0, 50) and _is_int(result.get("trials"), 3, 50)
    elif task == "recall":
        valid = _is_int(result.get("words_total"), 1, 15) and _is_int(result.get("words_recalled"), 0, 15) and result["words_recalled"] <= result["words_total"]
    elif task in {"trail", "tmt_b"}:
        valid = _is_int(result.get("completion_ms"), 1000, 600000) and _is_int(result.get("errors"), 0, 100)
    elif task == "stroop":
        valid = _is_int(result.get("congruent_median_ms"), 0, 5000) and _is_int(result.get("incongruent_median_ms"), 0, 5000) and _is_int(result.get("accuracy_pct"), 0, 100)
    elif task == "digit_span":
        valid = _is_int(result.get("max_forward"), 0, 12) and _is_int(result.get("max_backward"), 0, 12)
    elif task == "sdmt":
        valid = _is_int(result.get("correct_count"), 0, 200) and _is_int(result.get("attempts"), 0, 200) and result["correct_count"] <= result["attempts"]
    elif task == "clock_drawing":
        valid = _is_int(result.get("stroke_count"), 1, 500) and _is_int(result.get("completion_ms"), 1000, 600000)
        if valid and "rubric_score" in result:
            valid = _is_int(result.get("rubric_score"), 0, 5)
    else:
        valid = False
    if not valid:
        raise MeasurementValidationError("Ringkasan tugas kognitif tidak valid.")
    if source_type != "cognitive_task_response":
        raise MeasurementValidationError("Sumber tugas kognitif tidak sesuai.")


def _validate_contrast_sensitivity(source_type: str, result: dict[str, Any]) -> None:
    if not _is_num(result.get("right_log_cs"), 0.0, 2.5) or not _is_num(result.get("left_log_cs"), 0.0, 2.5):
        raise MeasurementValidationError("Skor logCS sensitivitas kontras tidak valid.")
    if source_type != "contrast_plate_response":
        raise MeasurementValidationError("Sumber tes sensitivitas kontras tidak sesuai.")


def _validate_amsler_grid(source_type: str, result: dict[str, Any]) -> None:
    if not isinstance(result.get("right_normal"), bool) or not isinstance(result.get("left_normal"), bool):
        raise MeasurementValidationError("Status Amsler Grid tidak valid.")
    if source_type != "amsler_grid_response":
        raise MeasurementValidationError("Sumber tes Amsler Grid tidak sesuai.")


def _validate_near_vision(source_type: str, result: dict[str, Any]) -> None:
    if not _is_int(result.get("right_best_j"), 1, 20) or not _is_int(result.get("left_best_j"), 1, 20):
        raise MeasurementValidationError("Skor Jaeger jarak dekat tidak valid.")
    if source_type != "jaeger_response":
        raise MeasurementValidationError("Sumber tes jarak dekat tidak sesuai.")


def _validate_duochrome(source_type: str, result: dict[str, Any]) -> None:
    valid_pref = {"red", "green", "equal"}
    if result.get("right_preference") not in valid_pref or result.get("left_preference") not in valid_pref:
        raise MeasurementValidationError("Preferensi warna Duochrome tidak valid.")
    if source_type != "duochrome_response":
        raise MeasurementValidationError("Sumber tes Duochrome tidak sesuai.")


def _validate_visual_field(source_type: str, result: dict[str, Any]) -> None:
    if not _is_int(result.get("right_missed"), 0, 60) or not _is_int(result.get("left_missed"), 0, 60):
        raise MeasurementValidationError("Ringkasan lapang pandang tidak valid.")
    if source_type != "visual_field_response":
        raise MeasurementValidationError("Sumber tes lapang pandang tidak sesuai.")


def _validate_spiral(source_type: str, result: dict[str, Any]) -> None:
    if not _is_num(result.get("mean_radial_error_px"), 0.0, 500.0) or not _is_int(result.get("duration_ms"), 500, 120000):
        raise MeasurementValidationError("Ringkasan gambar spiral tidak valid.")
    if "dominant_tremor_hz" in result and not _is_num(result.get("dominant_tremor_hz"), 0.0, 25.0):
        raise MeasurementValidationError("Frekuensi tremor spiral tidak valid.")
    if source_type != "touch_spiral":
        raise MeasurementValidationError("Sumber tes spiral tidak sesuai.")


def _validate_finger_tapping(source_type: str, result: dict[str, Any]) -> None:
    paired_result = _is_int(result.get("right_taps"), 0, 300) and _is_int(
        result.get("left_taps"), 0, 300
    )
    single_hand_result = (
        result.get("hand_side") in {"right", "left"}
        and _is_int(result.get("total_taps"), 0, 300)
    )
    if not (paired_result or single_hand_result):
        raise MeasurementValidationError("Jumlah ketukan jari tidak valid.")
    if source_type != "touch_tapping":
        raise MeasurementValidationError("Sumber tes ketukan jari tidak sesuai.")


def _validate_balance(source_type: str, result: dict[str, Any]) -> None:
    if not _is_num(result.get("eyes_open_rms"), 0.0, 50.0) or not _is_num(result.get("eyes_closed_rms"), 0.0, 50.0):
        raise MeasurementValidationError("Ringkasan keseimbangan IMU tidak valid.")
    if source_type != "imu_balance":
        raise MeasurementValidationError("Sumber tes keseimbangan tidak sesuai.")


def _validate_tinnitus(source_type: str, result: dict[str, Any]) -> None:
    if not isinstance(result.get("has_tinnitus"), bool):
        raise MeasurementValidationError("Status skrining tinnitus tidak valid.")
    if "thi_score" in result and not _is_int(result.get("thi_score"), 0, 100):
        raise MeasurementValidationError("Skor THI tinnitus harus 0–100.")
    if "matched_hz" in result and not _is_int(result.get("matched_hz"), 125, 16000):
        raise MeasurementValidationError("Frekuensi tinnitus harus 125–16000 Hz.")
    if source_type != "tinnitus_matching":
        raise MeasurementValidationError("Sumber skrining tinnitus tidak sesuai.")


def _validate_bp_log(source_type: str, result: dict[str, Any]) -> None:
    if not _is_int(result.get("systolic_mmhg"), 50, 300) or not _is_int(result.get("diastolic_mmhg"), 30, 200):
        raise MeasurementValidationError("Nilai tekanan darah tidak valid.")
    if result["diastolic_mmhg"] >= result["systolic_mmhg"]:
        raise MeasurementValidationError("Diastolik harus lebih kecil dari sistolik.")
    if "pulse_bpm" in result and result["pulse_bpm"] is not None and not _is_int(result["pulse_bpm"], 30, 220):
        raise MeasurementValidationError("Nilai nadi tidak valid.")
    if source_type != "manual":
        raise MeasurementValidationError("Sumber log tekanan darah tidak sesuai.")


def _validate_glucose_log(source_type: str, result: dict[str, Any]) -> None:
    ctx = result.get("context")
    if ctx not in {"fasting", "random", "post_meal_2h", "hba1c"}:
        raise MeasurementValidationError("Konteks pemeriksaan gula darah tidak valid.")
    if ctx == "hba1c":
        if not _is_num(result.get("hba1c_pct"), 3.5, 20.0):
            raise MeasurementValidationError("Nilai HbA1c harus 3.5–20.0%.")
    elif not _is_num(result.get("glucose_mg_dl"), 20.0, 800.0):
        raise MeasurementValidationError("Nilai gula darah harus 20–800 mg/dL.")
    if source_type != "manual":
        raise MeasurementValidationError("Sumber log gula darah tidak sesuai.")


def _validate_anthropometry(source_type: str, result: dict[str, Any]) -> None:
    if not _is_num(result.get("weight_kg"), 2.0, 350.0) or not _is_num(result.get("height_cm"), 40.0, 250.0):
        raise MeasurementValidationError("Berat atau tinggi badan tidak valid.")
    if not _is_num(result.get("bmi"), 8.0, 100.0):
        raise MeasurementValidationError("Nilai IMT tidak valid.")
    if "waist_cm" in result and result["waist_cm"] is not None and not _is_num(result["waist_cm"], 30.0, 250.0):
        raise MeasurementValidationError("Lingkar perut tidak valid.")
    if source_type != "manual":
        raise MeasurementValidationError("Sumber antropometri tidak sesuai.")


_FETAL_STATUSES = {"reached", "window_elapsed", "stopped_early"}


def _validate_fetal_movement(source_type: str, result: dict[str, Any]) -> None:
    if not _is_int(result.get("kick_count"), 0, 200):
        raise MeasurementValidationError("Jumlah gerakan janin harus 0–200.")
    if not _is_int(result.get("duration_seconds"), 0, 86400):
        raise MeasurementValidationError("Durasi hitung gerakan janin tidak valid.")
    if result.get("status") not in _FETAL_STATUSES:
        raise MeasurementValidationError("Status hitung gerakan janin tidak valid.")
    if source_type != "manual":
        raise MeasurementValidationError("Sumber hitung gerakan janin tidak sesuai.")


def _validate_heart_rate(source_type: str, result: dict[str, Any]) -> None:
    if not _is_int(result.get("bpm"), 30, 240):
        raise MeasurementValidationError("Nilai BPM harus berupa bilangan bulat 30–240.")
    if source_type not in {"camera_ppg", "manual"}:
        raise MeasurementValidationError("Sumber pengukuran BPM tidak sesuai.")


def _validate_visual_acuity(source_type: str, result: dict[str, Any]) -> None:
    for eye in ("right", "left"):
        correct = result.get(f"{eye}_correct")
        trials = result.get(f"{eye}_trials")
        if not _is_int(trials, 1, 60) or not _is_int(correct, 0, trials):
            raise MeasurementValidationError("Ringkasan jawaban tes penglihatan tidak valid.")
    if source_type != "tumbling_e_response":
        raise MeasurementValidationError("Sumber tes ketajaman penglihatan tidak sesuai.")


def _validate_hand_tremor(source_type: str, result: dict[str, Any]) -> None:
    rms = result.get("rms_acceleration_m_s2")
    frequency = result.get("dominant_frequency_hz")
    count = result.get("sample_count")
    if not _is_num(rms, 0, 50) or not _is_num(frequency, 0, 25) or not _is_int(count, 300, 5000):
        raise MeasurementValidationError("Ringkasan sinyal sensor tremor tidak valid.")
    if source_type != "accelerometer":
        raise MeasurementValidationError("Sumber tes tremor tidak sesuai.")


def _validate_astigmatism(source_type: str, result: dict[str, Any]) -> None:
    for flag in ("right_uniform", "left_uniform", "uses_corrective_lens"):
        if not isinstance(result.get(flag), bool):
            raise MeasurementValidationError("Status keseragaman garis astigmatisme tidak valid.")
    for eye in ("right", "left"):
        axes = result.get(f"{eye}_darker_axes", [])
        if not isinstance(axes, list) or len(axes) > 12:
            raise MeasurementValidationError("Daftar arah garis astigmatisme tidak valid.")
        if any(not isinstance(a, int) or isinstance(a, bool) or not 1 <= a <= 12 for a in axes):
            raise MeasurementValidationError("Posisi jam arah garis harus bilangan bulat 1–12.")
        if result[f"{eye}_uniform"] and axes:
            raise MeasurementValidationError("Arah garis lebih gelap harus kosong bila semua garis seragam.")
    if source_type != "astigmatic_dial_response":
        raise MeasurementValidationError("Sumber tes astigmatisme tidak sesuai.")


_EXTRA_VALIDATORS = {
    "color_vision": _validate_color_vision,
    "hearing_screening": _validate_hearing,
    "digits_in_noise": _validate_digits_in_noise,
    "cognitive_screening": _validate_cognitive,
    "contrast_sensitivity": _validate_contrast_sensitivity,
    "amsler_grid": _validate_amsler_grid,
    "near_vision_jaeger": _validate_near_vision,
    "duochrome_balance": _validate_duochrome,
    "visual_field_screening": _validate_visual_field,
    "spiral_drawing": _validate_spiral,
    "finger_tapping": _validate_finger_tapping,
    "balance_romberg": _validate_balance,
    "tinnitus_screening": _validate_tinnitus,
    "blood_pressure_log": _validate_bp_log,
    "glucose_log": _validate_glucose_log,
    "anthropometry": _validate_anthropometry,
    "fetal_movement": _validate_fetal_movement,
    **BODY_LOG_VALIDATORS,
}

_INSTRUMENT_VALIDATORS = {
    "heart_rate_ppg": _validate_heart_rate,
    "visual_acuity": _validate_visual_acuity,
    "hand_tremor": _validate_hand_tremor,
    "astigmatism": _validate_astigmatism,
    **_EXTRA_VALIDATORS,
}


class ManageMeasurementsUseCase:
    def __init__(self, repository: BaseMeasurementRepository) -> None:
        self._repository = repository

    async def save(
        self,
        *,
        user_id: str,
        raw_id: str | None,
        instrument_id: str,
        source_type: str,
        measured_at: datetime,
        protocol_version: str,
        algorithm_version: str,
        quality_status: str,
        result: dict[str, Any],
        metadata: dict[str, Any],
    ) -> dict[str, Any]:
        validate_instrument_result(instrument_id, source_type, result)
        try:
            record_id = str(UUID(raw_id)) if raw_id else str(uuid4())
        except (ValueError, TypeError, AttributeError) as exc:
            raise MeasurementValidationError("ID pengukuran tidak valid.") from exc

        normalized_time = measured_at
        if normalized_time.tzinfo is None:
            normalized_time = normalized_time.replace(tzinfo=timezone.utc)

        row = {
            "id": record_id,
            "user_id": user_id,
            "instrument_id": instrument_id,
            "source_type": source_type,
            "measured_at": normalized_time.astimezone(timezone.utc).isoformat(),
            "protocol_version": protocol_version,
            "algorithm_version": algorithm_version,
            "quality_status": quality_status,
            "result": result,
            "metadata": metadata,
        }
        return await self._repository.save_measurement(user_id, record_id, row)

    async def list_records(
        self,
        *,
        user_id: str,
        instrument_id: str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        return await self._repository.list_measurements(
            user_id,
            instrument_id=instrument_id,
            limit=limit,
            offset=offset,
        )

    async def delete(self, *, user_id: str, raw_record_id: str) -> dict[str, Any]:
        try:
            record_id = str(UUID(raw_record_id))
        except (ValueError, TypeError, AttributeError) as exc:
            raise MeasurementValidationError("ID pengukuran tidak valid.") from exc
        deleted = await self._repository.delete_measurement(user_id, record_id)
        return {"deleted": deleted, "id": record_id}

    async def summarize_for_journey(self, *, user_id: str, limit: int = 20) -> dict[str, Any]:
        rows = await self._repository.list_measurements(user_id, limit=limit, offset=0)
        latest_by_instrument: dict[str, dict[str, Any]] = {}
        for row in rows:
            inst = row.get("instrument_id")
            if isinstance(inst, str) and inst not in latest_by_instrument:
                meta = row.get("metadata", {}) if isinstance(row.get("metadata"), dict) else {}
                latest_by_instrument[inst] = {
                    "instrument_id": inst,
                    "source_type": row.get("source_type"),
                    "measured_at": row.get("measured_at"),
                    "quality_status": row.get("quality_status"),
                    "protocol_version": row.get("protocol_version"),
                    "reliability_grade": meta.get("reliability_grade"),
                    "result": row.get("result", {}),
                }
        return {
            "summaries": list(latest_by_instrument.values()),
            "disclaimer": "Ringkasan pengukuran mandiri bersifat sebagai perkiraan awal/non-diagnostik dan hanya untuk konteks percakapan atau rujukan.",
        }
