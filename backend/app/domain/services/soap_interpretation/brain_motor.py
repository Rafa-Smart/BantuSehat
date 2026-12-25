"""Tafsir skrining kognitif, tremor, dan motorik. Skrining mandiri: tidak ada diagnosis, hanya arah tindak lanjut."""

from __future__ import annotations

from typing import Any, Dict, Optional

from .types import INFO, NORMAL, SELF_TEST_NOTE, WATCH, Interpretation, fmt, num

Metrics = Dict[str, Any]
_TRACK = "Catat dan bandingkan dari waktu ke waktu; perubahan yang menetap perlu dibahas dengan dokter."


def _recall(m: Metrics) -> Optional[Interpretation]:
    got = num(m.get("words_recalled"))
    if got is None:
        return None
    result = f"Tes mengingat kata: {int(got)} dari 5 kata."
    if got >= 4:
        return Interpretation(result, "Daya ingat jangka pendek tergolong baik pada tes ini. " + SELF_TEST_NOTE, "", NORMAL)
    return Interpretation(result, "Hanya sedikit kata yang teringat; bisa karena kurang tidur, stres, atau kurang fokus.", "Ulangi saat segar; bila sering sulit mengingat, konsultasikan ke dokter.", WATCH)


def _reaction(m: Metrics) -> Optional[Interpretation]:
    med, lapses = num(m.get("median_ms")), num(m.get("lapses"))
    if med is None:
        return None
    result = f"Waktu reaksi median {fmt(med)} ms, lengah {int(lapses or 0)} kali."
    return Interpretation(result, "Mengukur kewaspadaan; hasil dipengaruhi kantuk dan fokus. Tidak ada batas diagnosis dari tes ini.", _TRACK, INFO)


def _digit_span(m: Metrics) -> Optional[Interpretation]:
    fwd, back = num(m.get("max_forward")), num(m.get("max_backward"))
    if fwd is None:
        return None
    result = f"Rentang angka: maju {int(fwd)}" + (f", mundur {int(back)}." if back is not None else ".")
    return Interpretation(result, "Mengukur memori kerja (menahan angka di pikiran).", _TRACK, INFO)


def _task_generic(m: Metrics) -> Optional[Interpretation]:
    task = str(m.get("task") or "umum")
    return Interpretation(f"Tes kognitif ({task}) sudah dikerjakan.", "Hasil dipengaruhi kantuk, fokus, dan kebiasaan memakai perangkat. Ini skrining, bukan diagnosis.", _TRACK, INFO)


def cognitive(m: Metrics) -> Interpretation:
    task = str(m.get("task") or "")
    handler = {"recall": _recall, "reaction": _reaction, "digit_span": _digit_span}.get(task)
    return (handler(m) if handler else None) or _task_generic(m)


def hand_tremor(m: Metrics) -> Optional[Interpretation]:
    freq, rms = num(m.get("dominant_frequency_hz")), num(m.get("rms_acceleration_m_s2"))
    if freq is None:
        return None
    result = f"Getaran tangan dominan {fmt(freq)} Hz" + (f", kekuatan {fmt(rms)} m/s²." if rms is not None else ".")
    if 8 <= freq <= 12:
        return Interpretation(result, "Frekuensi ini umum pada getaran halus yang wajar (tremor fisiologis), misalnya karena lelah atau kafein.", "Pantau; bila menetap atau mengganggu aktivitas, konsultasikan ke dokter.", NORMAL)
    if 3 <= freq < 8:
        return Interpretation(result, "Frekuensi ini perlu dinilai bila getaran muncul saat tangan diam atau menetap lama.", "Periksakan ke dokter (penyakit dalam atau saraf) untuk penilaian langsung.", WATCH)
    return Interpretation(result, "Getaran terekam, tetapi tes ini tidak cukup untuk menilai penyebabnya.", _TRACK, INFO)


def fetal_movement(m: Metrics) -> Optional[Interpretation]:
    kicks, secs = num(m.get("kick_count")), num(m.get("duration_seconds"))
    if kicks is None:
        return None
    minutes = round((secs or 0) / 60)
    result = f"Gerakan janin: {int(kicks)} gerakan dalam {minutes} menit."
    if kicks >= 10:
        return Interpretation(result, "Jumlah gerakan mencapai 10, sesuai acuan hitung gerakan janin.", "Lanjutkan pemantauan harian.", NORMAL)
    return Interpretation(result, "Gerakan kurang dari 10 pada waktu hitung ini.", "Ulangi hitungan setelah makan dan berbaring miring; bila tetap sedikit atau berkurang dari biasanya, segera hubungi bidan atau dokter kandungan.", WATCH)


_MOTOR_KEYS = {
    "spiral_drawing": (("dominant_tremor_hz", "getaran dominan", "Hz"), ("mean_radial_error_px", "simpangan rata-rata", "px")),
    "finger_tapping": (("total_taps", "jumlah ketukan", ""), ("taps_per_second", "kecepatan", "ketukan per detik")),
    "balance_romberg": (("romberg_sway_ratio", "rasio goyangan", ""),),
}


def generic_motor(instrument: str, m: Metrics) -> Interpretation:
    keys = _MOTOR_KEYS.get(instrument, ())
    shown = ", ".join(f"{label} {fmt(v)} {unit}".strip() for key, label, unit in keys if (v := num(m.get(key))) is not None)
    name = instrument.replace("_", " ")
    result = f"Tes {name}: {shown}." if shown else f"Tes {name} sudah dikerjakan."
    return Interpretation(result, "Tes ini memberi gambaran awal; belum ada batas pasti untuk menilai normal atau tidak. Ini skrining mandiri, bukan diagnosis.", _TRACK, INFO)


_MOTOR = {"spiral_drawing", "finger_tapping", "balance_romberg", "duochrome_balance", "digits_in_noise"}


def interpret(instrument: str, m: Metrics) -> Optional[Interpretation]:
    if instrument in {"cognitive_screening", "cognitive"}:
        return cognitive(m)
    if instrument == "hand_tremor":
        return hand_tremor(m)
    if instrument == "fetal_movement":
        return fetal_movement(m)
    return generic_motor(instrument, m) if instrument in _MOTOR else None
