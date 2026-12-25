"""Tafsir skrining penglihatan dan pendengaran (deteksi dini) dalam bahasa awam."""

from __future__ import annotations

import re
from typing import Any, Dict, Optional

from .types import NORMAL, SELF_TEST_NOTE, WATCH, Interpretation, num, ratio_text

Metrics = Dict[str, Any]
_SNELLEN_RE = re.compile(r"^\s*(\d+)\s*/\s*(\d+)\s*$")


def _snellen_denominator(value: Any) -> Optional[float]:
    match = _SNELLEN_RE.match(str(value or ""))
    return float(match.group(2)) / float(match.group(1)) * 20 if match else None


def visual_acuity(m: Metrics) -> Optional[Interpretation]:
    right, left = m.get("right_snellen"), m.get("left_snellen")
    rd, ld = _snellen_denominator(right), _snellen_denominator(left)
    if rd is None and ld is None:
        return None
    result = f"Ketajaman penglihatan: mata kanan {right or '-'}, mata kiri {left or '-'}."
    worst = max(v for v in (rd, ld) if v is not None)
    if worst <= 25:
        return Interpretation(result, "Penglihatan jauh tergolong baik pada tes ini. " + SELF_TEST_NOTE, "Periksa mata rutin setahun sekali.", NORMAL)
    if worst <= 40:
        return Interpretation(result, "Penglihatan jauh sedikit berkurang pada salah satu atau kedua mata.", "Ulangi tes dengan pencahayaan baik; bila hasil sama, periksakan ke optik atau dokter mata.", WATCH)
    return Interpretation(result, "Penglihatan jauh berkurang cukup jelas.", "Periksakan ke dokter mata untuk pemeriksaan resmi dan kemungkinan kacamata.", WATCH)


def hearing(m: Metrics) -> Optional[Interpretation]:
    r, kiri = m.get("right_heard_hz"), m.get("left_heard_hz")
    if not isinstance(r, list) or not isinstance(kiri, list):
        return None
    total = 7
    result = f"Nada yang terdengar: telinga kanan {ratio_text(len(r), total)}, telinga kiri {ratio_text(len(kiri), total)}."
    if len(r) >= total and len(kiri) >= total:
        return Interpretation(result, "Semua nada tes terdengar di kedua telinga. " + SELF_TEST_NOTE, "Jaga telinga dari suara keras.", NORMAL)
    side = "kanan" if len(r) < len(kiri) else "kiri" if len(kiri) < len(r) else "kedua"
    return Interpretation(result, f"Ada nada yang tidak terdengar (terutama telinga {side}). Bisa karena pendengaran berkurang atau lingkungan tes kurang tenang.", "Ulangi di ruang tenang dengan earphone yang sama; bila hasil sama, periksakan ke dokter THT.", WATCH)


def color_vision(m: Metrics) -> Optional[Interpretation]:
    correct = num(m.get("plates_correct", m.get("correct_count")))
    total = num(m.get("plates_total", m.get("total_plates")))
    if correct is None or not total:
        return None
    result = f"Tes buta warna: {int(correct)} dari {int(total)} kartu terjawab benar."
    if correct / total >= 0.9:
        return Interpretation(result, "Tidak tampak tanda gangguan melihat warna. " + SELF_TEST_NOTE, "", NORMAL)
    return Interpretation(result, "Ada kartu yang sulit dibaca, bisa menandakan gangguan melihat warna (misalnya merah-hijau).", "Ulangi dengan layar terang dan warna normal; bila sama, periksakan ke dokter mata.", WATCH)


def astigmatism(m: Metrics) -> Optional[Interpretation]:
    r_ok, l_ok = m.get("right_uniform"), m.get("left_uniform")
    if r_ok is None and l_ok is None:
        return None
    result = f"Garis radial: mata kanan {'seragam' if r_ok else 'tidak seragam'}, mata kiri {'seragam' if l_ok else 'tidak seragam'}."
    if r_ok and l_ok:
        return Interpretation(result, "Tidak tampak tanda astigmatisma (silinder) pada tes ini.", "", NORMAL)
    return Interpretation(result, "Ada garis yang tampak lebih gelap atau kabur, bisa menandakan astigmatisma.", "Periksakan ke dokter mata atau optik untuk pengukuran resmi.", WATCH)


def amsler(m: Metrics) -> Optional[Interpretation]:
    r, kiri = num(m.get("right_marked_cells")), num(m.get("left_marked_cells"))
    if r is None and kiri is None:
        return None
    result = f"Amsler grid: kotak bermasalah mata kanan {int(r or 0)}, mata kiri {int(kiri or 0)}."
    if not (r or kiri):
        return Interpretation(result, "Tidak ada garis yang tampak bengkok atau hilang.", "", NORMAL)
    return Interpretation(result, "Ada garis yang tampak bengkok atau hilang di bagian tengah pandangan; perlu dinilai karena dapat terkait kelainan retina (makula).", "Periksakan ke dokter mata dalam waktu dekat, terutama bila baru muncul.", WATCH)


def near_vision(m: Metrics) -> Optional[Interpretation]:
    r, kiri = num(m.get("right_best_j")), num(m.get("left_best_j"))
    result = f"Baca dekat (Jaeger): mata kanan {'J' + str(int(r)) if r is not None else 'lebih dari J14'}, mata kiri {'J' + str(int(kiri)) if kiri is not None else 'lebih dari J14'}."
    worst = 99 if (r is None or kiri is None) else max(r, kiri)
    if worst <= 3:
        return Interpretation(result, "Membaca dekat masih baik.", "", NORMAL)
    return Interpretation(result, "Membaca tulisan kecil pada jarak dekat mulai sulit (umum pada usia di atas 40 tahun).", "Periksakan ke optik atau dokter mata untuk kacamata baca.", WATCH)


def contrast(m: Metrics) -> Optional[Interpretation]:
    r, kiri = num(m.get("right_log_cs")), num(m.get("left_log_cs"))
    if r is None and kiri is None:
        return None
    result = f"Sensitivitas kontras: mata kanan {r if r is not None else '-'} logCS, mata kiri {kiri if kiri is not None else '-'} logCS."
    worst = min(v for v in (r, kiri) if v is not None)
    if worst >= 1.5:
        return Interpretation(result, "Mampu membedakan kontras tipis dengan baik pada tes ini (acuan umum: 1,5 logCS atau lebih). " + SELF_TEST_NOTE, "", NORMAL)
    return Interpretation(result, "Kemampuan membedakan kontras tipis (misalnya saat gelap atau berkabut) di bawah acuan umum 1,5 logCS; bisa terkait kelainan lensa, retina, atau kacamata yang tidak sesuai.", "Ulangi dengan pencahayaan baik; bila sama, periksakan ke dokter mata.", WATCH)


def tinnitus(m: Metrics) -> Optional[Interpretation]:
    if "has_tinnitus" not in m:
        return None
    if not m.get("has_tinnitus"):
        return Interpretation("Telinga berdenging: tidak dilaporkan.", "", "", NORMAL)
    score = num(m.get("thi_score"))
    result = "Telinga berdenging dilaporkan" + (f", skor dampak {int(score)} dari 100." if score is not None else ".")
    return Interpretation(result, "Dengingan bisa mengganggu tidur dan konsentrasi; makin tinggi skor, makin besar dampaknya.", "Periksakan ke dokter THT, terutama bila hanya satu telinga, muncul mendadak, atau disertai pendengaran turun.", WATCH)


def generic_visual_field(m: Metrics) -> Optional[Interpretation]:
    hits, total = num(m.get("hits")), num(m.get("total_trials"))
    if hits is None or not total:
        return None
    result = f"Lapang pandang: {int(hits)} dari {int(total)} titik terdeteksi."
    if hits / total >= 0.9:
        return Interpretation(result, "Sebagian besar titik terdeteksi. " + SELF_TEST_NOTE, "", NORMAL)
    return Interpretation(result, "Beberapa titik tidak terdeteksi; bisa karena kurang fokus atau penyempitan lapang pandang.", "Ulangi tes dengan tenang; bila hasil sama, periksakan ke dokter mata.", WATCH)


_HANDLERS = {
    "visual_acuity": visual_acuity, "hearing_screening": hearing, "color_vision": color_vision,
    "astigmatism": astigmatism, "amsler_grid": amsler, "near_vision_jaeger": near_vision,
    "tinnitus_screening": tinnitus, "contrast_sensitivity": contrast, "visual_field_screening": generic_visual_field,
}


def interpret(instrument: str, m: Metrics) -> Optional[Interpretation]:
    handler = _HANDLERS.get(instrument)
    return handler(m) if handler else None

