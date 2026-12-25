"""Tafsir sumber non-pengukuran: chat AI, wawancara (skrining), lab, scan kulit, scan luka, catatan."""

from __future__ import annotations

from typing import Any, Dict, List

from .types import INFO, NORMAL, URGENT, WATCH, Interpretation, fmt, num

_URGENCY = {
    "green": ("Tingkat urgensi hijau: keluhan tampak ringan dan bisa dipantau mandiri.", "Pantau keluhan; periksa bila memburuk atau tidak membaik.", NORMAL),
    "yellow": ("Tingkat urgensi kuning: sebaiknya dinilai tenaga kesehatan dalam waktu dekat.", "Jadwalkan pemeriksaan ke dokter atau puskesmas.", WATCH),
    "red": ("Tingkat urgensi merah: ada tanda yang berisiko dan perlu ditangani segera.", "Segera ke IGD atau fasilitas kesehatan terdekat.", URGENT),
}
_RISK = {
    "low": ("Risiko rendah: belum tampak banyak tanda risiko dari jawaban Anda.", "Pertahankan pola hidup sehat dan ulangi skrining berkala.", NORMAL),
    "medium": ("Risiko sedang: ada sejumlah tanda risiko dari jawaban Anda.", "Konsultasikan hasil ini ke dokter atau puskesmas.", WATCH),
    "moderate": ("Risiko sedang: ada sejumlah tanda risiko dari jawaban Anda.", "Konsultasikan hasil ini ke dokter atau puskesmas.", WATCH),
    "high": ("Risiko tinggi: banyak tanda risiko dari jawaban Anda.", "Periksakan ke dokter dalam waktu dekat.", WATCH),
    "emergency": ("Risiko darurat: ada tanda bahaya.", "Segera ke IGD atau fasilitas kesehatan terdekat.", URGENT),
}


def consultation(f: Dict[str, Any]) -> Interpretation:
    parts = [f"Keluhan utama: {' '.join(str(f.get('chief_complaint') or 'belum tercatat').split())[:200]}."]
    if f.get("duration_days") is not None:
        parts.append(f"Berlangsung {f['duration_days']} hari.")
    if f.get("pain_scale") is not None:
        parts.append(f"Nyeri {f['pain_scale']} dari 10.")
    meaning, step, level = _URGENCY.get(str(f.get("urgency") or ""), ("Tingkat urgensi belum dinilai dari chat.", "Ceritakan keluhan ini langsung ke dokter.", INFO))
    if f.get("is_emergency"):
        meaning, step, level = _URGENCY["red"]
    return Interpretation(" ".join(parts), meaning, step, level)


def screening(f: Dict[str, Any]) -> Interpretation:
    title = str(f.get("module_title") or f.get("title") or "wawancara")
    score = f.get("score")
    result = f"Wawancara {title}" + (f", skor {fmt(score)}." if num(score) is not None else ".")
    meaning, step, level = _RISK.get(str(f.get("risk_level") or "").lower(), ("Tingkat risiko belum diketahui.", "Konsultasikan hasil ini ke dokter.", INFO))
    summary = " ".join(str(f.get("summary") or "").split())
    if summary:
        meaning = f"{meaning} Ringkasan: {summary[:240]}"
    flags = [str(x).strip() for x in (f.get("red_flags") or []) if str(x).strip()]
    if flags:
        step = "Perhatikan tanda bahaya: " + "; ".join(flags[:4]) + ". " + step
        level = URGENT if level == URGENT else WATCH
    return Interpretation(result, meaning, step, level)


_LAB = {
    "normal": ("Dalam rentang normal.", "Tidak perlu tindakan khusus; ulangi sesuai anjuran dokter.", NORMAL),
    "high": ("Di atas rentang normal.", "Bahas dengan dokter apa penyebabnya dan apakah perlu pemeriksaan lanjutan.", WATCH),
    "low": ("Di bawah rentang normal.", "Bahas dengan dokter apa penyebabnya dan apakah perlu pemeriksaan lanjutan.", WATCH),
    "panic": ("Berada pada nilai kritis.", "Segera hubungi dokter atau ke IGD.", URGENT),
}


def lab(f: Dict[str, Any]) -> Interpretation:
    unit = str(f.get("unit") or "")
    value = f.get("value")
    shown = fmt(value) if num(value) is not None else str(value)
    ref = f" (acuan {f['ref_range']})" if f.get("ref_range") else ""
    result = f"{f.get('test_name') or 'Tes lab'}: {shown} {unit}".strip() + f"{ref}."
    meaning, step, level = _LAB.get(str(f.get("status") or "").lower(), ("Belum dapat dinilai dari data yang ada.", "Bawa hasil asli ke dokter.", INFO))
    return Interpretation(result, meaning, step, level)


def skin(f: Dict[str, Any]) -> Interpretation:
    conf = num(f.get("confidence"))
    pct = f" (keyakinan model {round(conf * 100)}%)" if conf is not None else ""
    result = f"Scan kulit: kelas terdekat menurut model adalah {f.get('predicted_class') or 'belum tercatat'}{pct}."
    risk = str(f.get("risk_level") or "").lower()
    base = "Ini perkiraan model dari foto, bukan diagnosis."
    if risk in {"high", "emergency"}:
        return Interpretation(result, f"{base} Risiko tinggi: lesi seperti ini perlu dinilai langsung.", "Periksakan ke dokter kulit dalam waktu dekat.", WATCH)
    if risk in {"medium", "moderate"}:
        return Interpretation(result, f"{base} Risiko sedang.", "Foto ulang berkala dan periksakan ke dokter bila berubah bentuk, warna, atau ukuran.", WATCH)
    return Interpretation(result, f"{base} Risiko rendah.", "Pantau; periksakan bila berubah bentuk, warna, ukuran, atau berdarah.", NORMAL)


def wound(f: Dict[str, Any]) -> Interpretation:
    result = f"Scan luka: jenis luka menurut model adalah {f.get('wound_type') or 'belum tercatat'}."
    level_key = str(f.get("emergency_level") or "")
    if level_key == "red":
        return Interpretation(result, "Luka tampak berisiko dan perlu penanganan segera.", "Segera ke IGD atau fasilitas kesehatan terdekat.", URGENT)
    notes: List[str] = []
    if f.get("infection_signs") is True:
        notes.append("Ada indikasi infeksi (misalnya kemerahan, bengkak, nanah).")
    if f.get("tetanus_risk") is True:
        notes.append("Perlu dinilai pencegahan tetanus.")
    if notes:
        return Interpretation(result, " ".join(notes), "Periksakan ke dokter atau puskesmas dalam waktu dekat.", WATCH)
    return Interpretation(result, "Tidak ada tanda infeksi yang terbaca dari foto.", "Jaga luka tetap bersih dan kering; periksa bila nyeri, bengkak, atau demam.", NORMAL)


def manual_note(f: Dict[str, Any]) -> Interpretation:
    return Interpretation(f"Catatan Anda: {' '.join(str(f.get('note') or 'kosong').split())[:300]}", "Ditulis sendiri oleh Anda.", "", INFO)
