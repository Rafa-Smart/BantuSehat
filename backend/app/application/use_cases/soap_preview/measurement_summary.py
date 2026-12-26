"""Vital-sign summary lines for the SOAP Objective section, one formatter per instrument.

For every instrument only the first usable row is summarized (rows arrive newest first);
cognitive screening keeps one line per task.
"""

from typing import Any, Callable, Dict, Tuple

Result = Dict[str, Any]


def _visual_acuity(res: Result) -> str:
    r_snellen = res.get("right_snellen")
    l_snellen = res.get("left_snellen")
    if r_snellen or l_snellen:
        return f"Kanan {r_snellen or '-'}, Kiri {l_snellen or '-'}"
    return (
        f"Kanan {res.get('right_correct', '-')}/{res.get('right_trials', '-')}, "
        f"Kiri {res.get('left_correct', '-')}/{res.get('left_trials', '-')}"
    )


def _hand_tremor(res: Result) -> str:
    return (
        f"RMS {res.get('rms_acceleration_m_s2', '-')} m/s², "
        f"{res.get('dominant_frequency_hz', '-')} Hz"
    )


def _astigmatism(res: Result) -> str:
    r_axes = res.get("right_darker_axes") or []
    l_axes = res.get("left_darker_axes") or []
    right = "seragam" if res.get("right_uniform") else f"jam {','.join(map(str, r_axes)) or '-'}"
    left = "seragam" if res.get("left_uniform") else f"jam {','.join(map(str, l_axes)) or '-'}"
    return f"Kanan {right}, Kiri {left}"


def _color_vision(res: Result) -> str:
    return (
        f"Outcome {res.get('screen_outcome', '-')}, "
        f"skor {res.get('correct_count', '-')}/{res.get('total_plates', '-')}"
    )


def _contrast_sensitivity(res: Result) -> str:
    return f"Kanan {res.get('right_log_cs', '-')} logCS, Kiri {res.get('left_log_cs', '-')} logCS"


def _amsler_grid(res: Result) -> str:
    return f"Kanan {res.get('right_marked_cells', 0)} sel, Kiri {res.get('left_marked_cells', 0)} sel"


def _near_vision_jaeger(res: Result) -> str:
    r_j = res.get("right_best_j")
    l_j = res.get("left_best_j")
    return (
        f"Kanan {f'J{r_j}' if r_j is not None else '>J14'}, "
        f"Kiri {f'J{l_j}' if l_j is not None else '>J14'}"
    )


def _duochrome_balance(res: Result) -> str:
    return f"Kanan {res.get('right_preference', '-')}, Kiri {res.get('left_preference', '-')}"


def _visual_field(res: Result) -> str:
    return (
        f"Deteksi {res.get('hits', '-')}/{res.get('total_trials', '-')}, "
        f"luput {res.get('misses', '-')}"
    )


def _hearing(res: Result) -> str:
    r_hz = res.get("right_heard_hz") or []
    l_hz = res.get("left_heard_hz") or []
    return f"Kanan {len(r_hz)}/7 Hz, Kiri {len(l_hz)}/7 Hz"


def _digits_in_noise(res: Result) -> str:
    return (
        f"Skor {res.get('indicative_score_0_100', '-')}/100, "
        f"SRT {res.get('srt_rel_db', '-')} dB rel ({res.get('band', '-')})"
    )


def _tinnitus(res: Result) -> str:
    if res.get("has_tinnitus"):
        return (
            f"Skor {res.get('thi_score', '-')}/100 (Derajat {res.get('thi_grade', '-')}), "
            f"{res.get('matched_hz', '-')} Hz"
        )
    return "Tidak melaporkan tinnitus"


def _spiral_drawing(res: Result) -> str:
    return (
        f"Tangan {res.get('hand_side', '-')}, galat {res.get('mean_radial_error_px', '-')} px, "
        f"tremor {res.get('dominant_tremor_hz', '-')} Hz"
    )


def _finger_tapping(res: Result) -> str:
    return (
        f"Tangan {res.get('hand_side', '-')}, {res.get('total_taps', '-')} ketukan "
        f"({res.get('taps_per_second', '-')} Hz)"
    )


def _balance_romberg(res: Result) -> str:
    return f"Rasio sway {res.get('romberg_sway_ratio', '-')}"


def _blood_pressure(res: Result) -> str:
    return f"{res.get('systolic_mmhg', '-')}/{res.get('diastolic_mmhg', '-')} mmHg"


def _glucose(res: Result) -> str:
    if res.get("context") == "hba1c":
        return f"HbA1c {res.get('hba1c_pct', '-')}%"
    return f"{res.get('glucose_mg_dl', '-')} mg/dL ({res.get('context', '-')})"


def _anthropometry(res: Result) -> str:
    waist = res.get("waist_cm")
    waist_txt = f", LP {waist} cm" if waist is not None else ""
    return f"IMT {res.get('bmi', '-')} kg/m²{waist_txt}"


def _fetal_movement(res: Result) -> str:
    minutes = round(int(res.get("duration_seconds") or 0) / 60)
    return f"{res.get('kick_count', '-')} gerakan dalam {minutes} menit ({res.get('status', '-')})"


def _body_temperature(res: Result) -> str:
    return f"{res.get('temperature_c', '-')} °C"


def _spo2(res: Result) -> str:
    return f"SpO2 {res.get('spo2_pct', '-')}%"


def _sleep(res: Result) -> str:
    return f"Tidur {res.get('sleep_hours', '-')} jam"


_INSTRUMENTS: Dict[str, Tuple[str, Callable[[Result], str]]] = {
    "visual_acuity": ("Ketajaman Penglihatan", _visual_acuity),
    "hand_tremor": ("Tremor Tangan", _hand_tremor),
    "astigmatism": ("Garis Radial (Astigmatisma)", _astigmatism),
    "color_vision": ("Persepsi Warna", _color_vision),
    "contrast_sensitivity": ("Sensitivitas Kontras", _contrast_sensitivity),
    "amsler_grid": ("Amsler Grid", _amsler_grid),
    "near_vision_jaeger": ("Baca Dekat (Jaeger)", _near_vision_jaeger),
    "duochrome_balance": ("Duokrom", _duochrome_balance),
    "visual_field_screening": ("Lapang Pandang", _visual_field),
    "hearing_screening": ("Pendengaran Nada Murni", _hearing),
    "digits_in_noise": ("Digits-in-Noise (DIN)", _digits_in_noise),
    "tinnitus_screening": ("Tinnitus (THI-25)", _tinnitus),
    "spiral_drawing": ("Spiral Archimedes", _spiral_drawing),
    "finger_tapping": ("Finger Tapping", _finger_tapping),
    "balance_romberg": ("Keseimbangan Romberg", _balance_romberg),
    "blood_pressure_log": ("Log Tekanan Darah", _blood_pressure),
    "glucose_log": ("Log Gula Darah", _glucose),
    "anthropometry": ("Antropometri (IMT & LP)", _anthropometry),
    "fetal_movement": ("Hitung Gerakan Janin", _fetal_movement),
    "body_temperature": ("Suhu Tubuh", _body_temperature),
    "spo2_log": ("Saturasi Oksigen", _spo2),
    "sleep_log": ("Tidur", _sleep),
}

_COGNITIVE_TASKS: Dict[str, Callable[[Result], str]] = {
    "reaction": lambda res: f"Median {res.get('median_ms', '-')} ms, lapses {res.get('lapses', '-')}",
    "recall": lambda res: f"Ingatan {res.get('words_recalled', '-')}/5 kata",
    "trail": lambda res: f"Selesai {res.get('completion_ms', '-')} ms, galat {res.get('errors', '-')}",
    "tmt_b": lambda res: f"Selesai {res.get('completion_ms', '-')} ms, galat {res.get('errors', '-')}",
    "stroop": lambda res: f"Akurasi {res.get('accuracy_pct', '-')}%, interferensi {res.get('interference_ms', '-')} ms",
    "digit_span": lambda res: f"Maju {res.get('max_forward', '-')}, Mundur {res.get('max_backward', '-')}",
    "sdmt": lambda res: f"Benar {res.get('correct_count', '-')} ({res.get('accuracy_pct', '-')}%)",
    "clock_drawing": lambda res: f"Rubrik {res.get('rubric_score', '-')}/5, kuadran {res.get('quadrant_coverage', '-')}/4",
}

_HEART_RATE_LABEL = "Detak Jantung (PPG)"


def _summarize_heart_rate(row: Dict[str, Any], res: Result, summary: Dict[str, str]) -> None:
    if _HEART_RATE_LABEL not in summary and res.get("bpm") is not None:
        quality = row.get("quality_status") or "terukur"
        summary[_HEART_RATE_LABEL] = f"{res['bpm']} bpm (kualitas: {quality})"


def _summarize_cognitive(res: Result, summary: Dict[str, str]) -> None:
    task = str(res.get("task") or "umum")
    key = f"Kognitif ({task})"
    if key not in summary:
        formatter = _COGNITIVE_TASKS.get(task)
        summary[key] = formatter(res) if formatter is not None else "Tercatat"


def _summarize_row(row: Dict[str, Any], res: Result, summary: Dict[str, str]) -> None:
    inst = row.get("instrument_id")
    if inst == "heart_rate_ppg":
        _summarize_heart_rate(row, res, summary)
    elif inst == "cognitive_screening":
        _summarize_cognitive(res, summary)
    elif isinstance(inst, str) and inst in _INSTRUMENTS:
        label, formatter = _INSTRUMENTS[inst]
        if label not in summary:
            summary[label] = formatter(res)


def summarize_measurements(rows: Any) -> Dict[str, str]:
    if not isinstance(rows, list):
        return {}
    summary: Dict[str, str] = {}
    for row in rows:
        if not isinstance(row, dict):
            continue
        res = row.get("result")
        if not isinstance(res, dict):
            continue
        _summarize_row(row, res, summary)
    return summary
