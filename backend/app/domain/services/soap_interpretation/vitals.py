"""Tafsir tanda vital: tekanan darah, gula darah, IMT/lingkar pinggang, detak jantung."""

from __future__ import annotations

from typing import Any, Dict, Optional

from .types import INFO, NORMAL, URGENT, WATCH, Interpretation, fmt, num

Metrics = Dict[str, Any]
_MEASURE_AGAIN = "Ukur ulang setelah duduk tenang 5 menit, lalu bawa catatan ini ke dokter."


def blood_pressure(m: Metrics) -> Optional[Interpretation]:
    sys, dia = num(m.get("systolic_mmhg")), num(m.get("diastolic_mmhg"))
    if sys is None or dia is None:
        return None
    result = f"Tekanan darah {fmt(sys)}/{fmt(dia)} mmHg."
    if sys >= 180 or dia >= 120:
        return Interpretation(result, "Sangat tinggi dan masuk rentang krisis.", "Segera hubungi dokter atau IGD, terutama bila ada sakit kepala hebat, nyeri dada, atau sesak.", URGENT)
    if sys >= 140 or dia >= 90:
        return Interpretation(result, "Tergolong tinggi (acuan: 140/90 mmHg atau lebih).", _MEASURE_AGAIN, WATCH)
    if sys >= 130 or dia >= 80:
        return Interpretation(result, "Mulai di atas ideal, belum tergolong tinggi.", "Kurangi garam, rutin bergerak, dan pantau berkala.", WATCH)
    if sys < 90 or dia < 60:
        return Interpretation(result, "Tergolong rendah.", "Bila pusing, lemas, atau nyaris pingsan, periksakan ke dokter.", WATCH)
    return Interpretation(result, "Dalam rentang normal.", "Lanjutkan pola hidup sehat dan pantau rutin.", NORMAL)


def _glucose_fasting(v: float, result: str) -> Interpretation:
    if v >= 126:
        return Interpretation(result, "Di rentang diabetes (acuan puasa: 126 mg/dL atau lebih), perlu dipastikan dokter.", "Periksakan ke dokter untuk pemeriksaan ulang dan penilaian.", WATCH)
    if v >= 100:
        return Interpretation(result, "Di atas normal, rentang pradiabetes (100 sampai 125 mg/dL).", "Atur makan, tambah aktivitas, dan periksa ulang berkala.", WATCH)
    if v < 70:
        return Interpretation(result, "Di bawah normal (rendah).", "Bila gemetar, keringat dingin, atau lemas, segera konsumsi gula dan hubungi dokter.", URGENT)
    return Interpretation(result, "Dalam rentang normal untuk gula puasa.", "Pertahankan pola makan sehat.", NORMAL)


def _glucose_other(v: float, context: str, result: str) -> Interpretation:
    limit = 200.0
    if context == "post_meal_2h" and v < limit:
        if v >= 140:
            return Interpretation(result, "Di atas normal untuk 2 jam setelah makan (140 sampai 199 mg/dL).", "Atur makan dan periksa ulang berkala.", WATCH)
        return Interpretation(result, "Dalam rentang normal untuk 2 jam setelah makan.", "Pertahankan pola makan sehat.", NORMAL)
    if v >= limit:
        return Interpretation(result, "Tinggi (200 mg/dL atau lebih), perlu dinilai dokter.", "Periksakan ke dokter dalam waktu dekat.", WATCH)
    return Interpretation(result, "Tidak ada batas pasti untuk gula sewaktu; nilai ini belum di rentang tinggi.", "Catat berkala dan bandingkan dengan nilai puasa.", INFO)


def _hba1c(v: float, result: str) -> Interpretation:
    if v >= 6.5:
        return Interpretation(result, "Di rentang diabetes (6,5% atau lebih), perlu dipastikan dokter.", "Periksakan ke dokter.", WATCH)
    if v >= 5.7:
        return Interpretation(result, "Di rentang pradiabetes (5,7 sampai 6,4%).", "Atur makan, tambah aktivitas, periksa ulang berkala.", WATCH)
    return Interpretation(result, "Dalam rentang normal.", "Pertahankan pola hidup sehat.", NORMAL)


def glucose(m: Metrics) -> Optional[Interpretation]:
    context = str(m.get("context") or "")
    if context == "hba1c":
        v = num(m.get("hba1c_pct"))
        return None if v is None else _hba1c(v, f"HbA1c {fmt(v)}%.")
    v = num(m.get("glucose_mg_dl"))
    if v is None:
        return None
    label = {"fasting": "puasa", "random": "sewaktu", "post_meal_2h": "2 jam setelah makan"}.get(context, "")
    result = f"Gula darah {label} {fmt(v)} mg/dL.".replace("  ", " ")
    return _glucose_fasting(v, result) if context == "fasting" else _glucose_other(v, context, result)


def anthropometry(m: Metrics) -> Optional[Interpretation]:
    bmi = num(m.get("bmi"))
    if bmi is None:
        return None
    waist = num(m.get("waist_cm"))
    result = f"IMT {fmt(bmi)} kg/m²" + (f", lingkar pinggang {fmt(waist)} cm." if waist is not None else ".")
    if bmi < 18.5:
        return Interpretation(result, "Berat badan kurang.", "Konsultasikan pola makan agar kebutuhan gizi tercukupi.", WATCH)
    if bmi >= 25:
        return Interpretation(result, "Obesitas (acuan Asia-Pasifik: 25 atau lebih).", "Konsultasikan rencana penurunan berat badan dengan dokter.", WATCH)
    if bmi >= 23:
        return Interpretation(result, "Berat badan berlebih (23 sampai 24,9).", "Atur porsi makan dan tambah aktivitas fisik bertahap.", WATCH)
    return Interpretation(result, "Berat badan ideal.", "Pertahankan pola makan dan aktivitas fisik.", NORMAL)


def heart_rate(m: Metrics, quality: str) -> Optional[Interpretation]:
    bpm = num(m.get("bpm"))
    if bpm is None:
        return None
    result = f"Detak jantung {fmt(bpm)} kali per menit."
    note = " Kualitas rekaman kurang baik, ulangi untuk memastikan." if quality not in {"good", "ok", "unknown", "manual", ""} else ""
    if bpm > 100:
        return Interpretation(result, "Di atas rentang istirahat normal (60 sampai 100)." + note, "Ukur ulang saat tenang. Bila disertai nyeri dada, sesak, atau pusing, segera ke dokter.", WATCH)
    if bpm < 60:
        return Interpretation(result, "Di bawah rentang istirahat normal (60 sampai 100); bisa wajar pada orang yang rutin berolahraga." + note, "Bila disertai pusing atau hampir pingsan, periksakan ke dokter.", WATCH)
    return Interpretation(result, "Dalam rentang istirahat normal." + note, "Pantau berkala.", NORMAL)


def body_temperature(m: Metrics) -> Optional[Interpretation]:
    t = num(m.get("temperature_c"))
    if t is None:
        return None
    result = f"Suhu tubuh {fmt(t)} °C."
    if t >= 39.5:
        return Interpretation(result, "Demam tinggi.", "Segera periksakan ke dokter, terutama bila disertai kaku leher, sesak, atau kejang.", URGENT)
    if t >= 37.5:
        return Interpretation(result, "Demam (37,5 °C atau lebih).", "Istirahat, minum cukup, dan ukur ulang. Periksakan bila demam lebih dari 3 hari.", WATCH)
    if t < 35.5:
        return Interpretation(result, "Di bawah rentang normal (rendah).", "Hangatkan tubuh dan ukur ulang. Bila tetap rendah atau lemas, periksakan ke dokter.", WATCH)
    return Interpretation(result, "Dalam rentang normal.", "Pantau berkala.", NORMAL)


def spo2(m: Metrics) -> Optional[Interpretation]:
    v = num(m.get("spo2_pct"))
    if v is None:
        return None
    result = f"Saturasi oksigen {fmt(v)}%."
    if v < 90:
        return Interpretation(result, "Rendah (di bawah 90%).", "Segera cari pertolongan medis, terutama bila sesak atau bibir kebiruan.", URGENT)
    if v < 95:
        return Interpretation(result, "Sedikit di bawah normal (90 sampai 94%).", "Duduk tegak, ukur ulang dalam beberapa menit, dan periksakan bila tetap rendah atau sesak.", WATCH)
    return Interpretation(result, "Dalam rentang normal (95% atau lebih).", "Pantau berkala.", NORMAL)


def sleep(m: Metrics) -> Optional[Interpretation]:
    h = num(m.get("sleep_hours"))
    if h is None:
        return None
    result = f"Lama tidur {fmt(h)} jam."
    if h < 6:
        return Interpretation(result, "Kurang dari 6 jam, di bawah kebutuhan tidur dewasa (7 sampai 9 jam).", "Atur jam tidur yang teratur dan kurangi layar sebelum tidur.", WATCH)
    if h > 10:
        return Interpretation(result, "Lebih dari 10 jam, di atas kebutuhan umum dewasa.", "Bila terus lemas meski tidur panjang, periksakan ke dokter.", WATCH)
    if h < 7:
        return Interpretation(result, "Sedikit di bawah kebutuhan tidur dewasa (7 sampai 9 jam).", "Coba tambah waktu tidur.", INFO)
    return Interpretation(result, "Cukup (7 sampai 10 jam).", "Pertahankan jam tidur yang teratur.", NORMAL)


def interpret(instrument: str, m: Metrics, quality: str) -> Optional[Interpretation]:
    if instrument in {"blood_pressure_log", "blood_pressure"}:
        return blood_pressure(m)
    if instrument in {"glucose_log", "blood_glucose"}:
        return glucose(m)
    if instrument == "anthropometry":
        return anthropometry(m)
    if instrument == "body_temperature":
        return body_temperature(m)
    if instrument == "spo2_log":
        return spo2(m)
    if instrument == "sleep_log":
        return sleep(m)
    if instrument in {"heart_rate_ppg", "heart_rate"}:
        return heart_rate(m, quality)
    return None
