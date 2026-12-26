"""Penjelasan hasil scan yang deskriptif, disusun hanya dari data yang benar-benar ada.

Setiap butir diberi sumber agar pasien tahu asalnya:
- ``ai``      : temuan yang dibaca model AI dari foto (bukan diagnosis).
- ``aturan``  : aturan tetap yang dihitung sistem dari temuan tersebut.
- ``pasien``  : isian pasien sendiri.
- ``profil``  : profil medis yang disertakan pasien.
Tidak ada kalimat yang dikarang di luar data; hal yang tidak diketahui dinyatakan "belum diketahui".
"""

from __future__ import annotations

from typing import Iterable, Optional, Sequence

SOURCE_AI = "ai"
SOURCE_RULE = "aturan"
SOURCE_PATIENT = "pasien"
SOURCE_PROFILE = "profil"

_MAX_TEXT = 400
_LEVEL_LABEL = {"green": "hijau", "yellow": "kuning", "red": "merah"}
_RISK_LABEL = {"low": "rendah", "moderate": "sedang", "high": "tinggi", "unknown": "belum dapat ditentukan"}

AI_NOTICE = (
    "Temuan berlabel AI dibaca model dari foto Anda dan belum tentu benar. "
    "Label aturan dihitung sistem dari temuan itu. Ini bukan diagnosis dokter."
)


def _item(text: str, source: str) -> dict:
    return {"text": " ".join(text.split())[:_MAX_TEXT], "source": source}


def _section(section_id: str, title: str, items: Sequence[dict]) -> Optional[dict]:
    return {"id": section_id, "title": title, "items": list(items)} if items else None


def _compact(sections: Iterable[Optional[dict]]) -> list[dict]:
    return [section for section in sections if section]


def _yes_no(flag: Optional[bool], yes: str, no: str, unknown: str) -> str:
    return yes if flag is True else no if flag is False else unknown


def _skin_criteria(abcde) -> list[dict]:
    colors = ", ".join(abcde.detected_colors) if abcde.detected_colors else "tidak ada"
    return [
        _item(_yes_no(abcde.asymmetry_detected, "A (Asimetri): terdeteksi bentuk tidak simetris.",
                      "A (Asimetri): tidak terdeteksi.", "A (Asimetri): belum diketahui."), SOURCE_AI),
        _item(_yes_no(abcde.border_irregular, "B (Tepi): tepi tampak tidak rata.",
                      "B (Tepi): tidak tampak tidak rata.", "B (Tepi): belum diketahui."), SOURCE_AI),
        _item(f"C (Warna): {abcde.color_variation_count} warna terbaca ({colors}); "
              + ("3 warna atau lebih dihitung positif." if abcde.color_variation_count >= 3
                 else "kurang dari 3 warna, tidak dihitung positif."), SOURCE_AI),
        _item("D (Diameter): belum dapat diukur karena foto tidak memiliki acuan skala."
              if abcde.estimated_diameter_mm is None
              else f"D (Diameter): sekitar {abcde.estimated_diameter_mm} mm.", SOURCE_RULE),
        _item(_yes_no(abcde.evolving_signs, "E (Perubahan): Anda melaporkan lesi berubah.",
                      "E (Perubahan): Anda melaporkan lesi tidak berubah.",
                      "E (Perubahan): belum Anda jawab."), SOURCE_PATIENT),
    ]


def _skin_positive_count(abcde) -> int:
    diameter = abcde.estimated_diameter_mm
    flags = [abcde.asymmetry_detected, abcde.border_irregular, abcde.color_variation_count >= 3,
             diameter > 6.0 if diameter is not None else None, abcde.evolving_signs]
    return sum(flag is True for flag in flags)


def _skin_risk_reason(abcde, final_risk: str, initial_high: bool) -> str:
    positives = _skin_positive_count(abcde)
    label = _RISK_LABEL.get(final_risk, final_risk)
    if final_risk == "high" and initial_high and positives < 3 and not abcde.evolving_signs:
        return (f"Risiko {label} karena kelas awal yang dibaca model termasuk kategori berisiko tinggi; "
                f"kriteria ABCDE yang positif: {positives} dari 5.")
    if final_risk == "high":
        return f"Risiko {label}: {positives} dari 5 kriteria ABCDE positif atau ada perubahan disertai tanda A/B/C."
    if final_risk == "moderate":
        return f"Risiko {label}: {positives} dari 5 kriteria ABCDE positif (aturan: 1-2 positif)."
    if final_risk == "low":
        return f"Risiko {label}: tidak ada kriteria ABCDE yang positif dan semuanya sudah diketahui."
    return f"Risiko {label}: tidak ada kriteria positif, tetapi sebagian kriteria belum diketahui."


def _skin_limits(confidence: float, abcde, scope_passed: bool) -> list[dict]:
    items = [_item(f"Keyakinan model {round(confidence * 100)}%; angka ini bukan peluang klinis.", SOURCE_AI)]
    if not scope_passed:
        items.append(_item("Foto tidak lolos gerbang cakupan lesi berpigmen, sehingga ABCDE tidak diterapkan.", SOURCE_RULE))
    if confidence < 0.5:
        items.append(_item("Keyakinan model di bawah 50%; anggap hasil ini lemah.", SOURCE_RULE))
    if abcde.estimated_diameter_mm is None:
        items.append(_item("Diameter tidak terukur; kriteria D tidak ikut dihitung.", SOURCE_RULE))
    if abcde.evolving_signs is None:
        items.append(_item("Riwayat perubahan belum dijawab; kriteria E tidak ikut dihitung.", SOURCE_RULE))
    items.append(_item("Satu foto tidak dapat memastikan jinak atau ganasnya lesi; hanya pemeriksaan dokter yang dapat.", SOURCE_RULE))
    return items


def _profile_items(flags: Sequence[str]) -> list[dict]:
    if not flags:
        return []
    return [_item(flag, SOURCE_PROFILE) for flag in flags] + [
        _item("Catatan profil hanya sebagai informasi dan tidak mengubah tingkat risiko.", SOURCE_RULE)
    ]


def build_skin_explanation(
    *, predicted_class: str, confidence: float, final_risk: str, initial_high: bool, abcde,
    visual_description: str, scope_passed: bool, profile_flags: Sequence[str], citation_count: int,
) -> dict:
    sections = _compact([
        _section("temuan", "Yang terbaca dari foto", [
            _item(f"Kelas terdekat menurut model: {predicted_class}.", SOURCE_AI),
            _item(visual_description, SOURCE_AI),
        ]),
        _section("kriteria", "Pemeriksaan kriteria ABCDE", _skin_criteria(abcde) if scope_passed else []),
        _section("alasan", "Mengapa tingkat risikonya begini", [
            _item(_skin_risk_reason(abcde, final_risk, initial_high), SOURCE_RULE)] if scope_passed else
            [_item("Tingkat risiko belum dapat ditentukan karena foto di luar cakupan lesi berpigmen.", SOURCE_RULE)]),
        _section("profil", "Pengaruh data profil Anda", _profile_items(profile_flags)),
        _section("batas", "Batas analisis", _skin_limits(confidence, abcde, scope_passed)),
        _section("rujukan", "Rujukan", [_item(f"{citation_count} rujukan panduan Kemenkes dilampirkan.", SOURCE_RULE)]
                 if citation_count else [_item("Tidak ada rujukan panduan yang cocok ditemukan.", SOURCE_RULE)]),
    ])
    return {"notice": AI_NOTICE, "sections": sections}


def _wound_level_reason(base_level: str, final_level: str, infection: bool, tetanus: bool, wound_type: str) -> str:
    final_label = _LEVEL_LABEL.get(final_level, final_level)
    base_label = _LEVEL_LABEL.get(base_level, base_level)
    if final_level != base_level:
        why = " dan ".join(
            part for part, on in (("ada indikasi infeksi", infection), ("jenis luka perlu penilaian tetanus", tetanus)) if on
        )
        return f"Tingkat {final_label}: jenis luka \"{wound_type}\" berdasarkan aturan tetap berada di {base_label}, dinaikkan karena {why}."
    return f"Tingkat {final_label}: sesuai aturan tetap untuk jenis luka \"{wound_type}\"; tidak ada faktor yang menaikkannya."


def _wound_limits(min_days: Optional[int], max_days: Optional[int], healing_phase: Optional[str]) -> list[dict]:
    items = []
    if min_days is not None and max_days is not None:
        items.append(_item(f"Perkiraan waktu sembuh {min_days}-{max_days} hari berasal dari model dan hanya perkiraan kasar.", SOURCE_AI))
    else:
        items.append(_item("Perkiraan waktu sembuh tidak tersedia.", SOURCE_RULE))
    if healing_phase is None:
        items.append(_item("Fase penyembuhan tidak ditentukan karena satu foto tidak cukup untuk menilainya.", SOURCE_RULE))
    items.append(_item("Foto tidak dapat menentukan riwayat vaksin tetanus, kedalaman luka, atau kondisi di bawah kulit.", SOURCE_RULE))
    items.append(_item("Bila luka makin merah, bengkak, bernanah, berbau, atau Anda demam, segera periksa ke tenaga kesehatan.", SOURCE_RULE))
    return items


def build_wound_explanation(
    *, wound_type: str, description: str, base_level: str, final_level: str, infection_signs: bool,
    tetanus_flag: bool, min_days: Optional[int], max_days: Optional[int], healing_phase: Optional[str],
    profile_flags: Sequence[str], citation_count: int, first_aid_count: int,
) -> dict:
    sections = _compact([
        _section("temuan", "Yang terbaca dari foto", [
            _item(f"Jenis luka menurut model: {wound_type}.", SOURCE_AI),
            _item(description, SOURCE_AI),
            _item("Model melihat kemungkinan tanda infeksi." if infection_signs else "Tidak ada indikasi infeksi yang terbaca.", SOURCE_AI),
        ]),
        _section("alasan", "Mengapa tingkat daruratnya begini", [
            _item(_wound_level_reason(base_level, final_level, infection_signs, tetanus_flag, wound_type), SOURCE_RULE),
            _item("Perlu penilaian tetanus oleh tenaga kesehatan." if tetanus_flag else "Jenis luka ini tidak ditandai perlu penilaian tetanus.", SOURCE_RULE),
        ]),
        _section("profil", "Pengaruh data profil Anda", _profile_items(profile_flags)),
        _section("langkah", "Langkah yang disarankan", [
            _item(f"{first_aid_count} langkah pertolongan pertama disusun dari aturan tetap sesuai jenis luka dan temuan di atas.", SOURCE_RULE)]
            if first_aid_count else []),
        _section("batas", "Batas analisis", _wound_limits(min_days, max_days, healing_phase)),
        _section("rujukan", "Rujukan", [_item(f"{citation_count} rujukan panduan Kemenkes dilampirkan.", SOURCE_RULE)]
                 if citation_count else [_item("Tidak ada rujukan panduan yang cocok ditemukan.", SOURCE_RULE)]),
    ])
    return {"notice": AI_NOTICE, "sections": sections}


def _fmt(value: float) -> str:
    return f"{value:g}"


def _lab_item_line(item) -> str:
    unit = f" {item.unit}" if item.unit else ""
    rng = f"{_fmt(item.ref_min)}-{_fmt(item.ref_max)}{unit}"
    direction = "di bawah" if item.status.value == "low" else "di atas" if item.status.value == "high" else "di luar"
    critical = " Nilai ini masuk kategori kritis." if item.is_panic else ""
    return f"{item.test_name}: {_fmt(item.extracted_value)}{unit}, {direction} rentang rujukan {rng}.{critical}"


def build_lab_explanation(*, items: Sequence, panic_count: int, citation_count: int) -> dict:
    """Penjelasan hasil lab: angka dan rentang dihitung dari dokumen, bukan dikarang."""
    abnormal = [it for it in items if it.status.value != "normal"]
    normal_count = len(items) - len(abnormal)
    sections = _compact([
        _section("temuan", "Yang terbaca dari dokumen", [
            _item(f"{len(items)} parameter berhasil dibaca dan dibandingkan dengan rentang rujukan.", SOURCE_RULE),
            _item(f"{normal_count} parameter berada dalam rentang rujukan.", SOURCE_RULE),
            _item(f"{len(abnormal)} parameter di luar rentang rujukan." if abnormal
                  else "Tidak ada parameter di luar rentang rujukan.", SOURCE_RULE),
        ]),
        _section("abnormal", "Parameter di luar rentang", [
            _item(_lab_item_line(it), SOURCE_RULE) for it in abnormal[:8]]),
        _section("arti", "Arti singkat", [
            _item(it.description, SOURCE_RULE) for it in abnormal[:4] if it.description]),
        _section("langkah", "Langkah yang disarankan", [
            _item("Ada nilai kritis: segera hubungi dokter atau menuju IGD; jangan menunggu gejala memburuk.", SOURCE_RULE)
            if panic_count else
            _item("Bawa hasil ini ke dokter untuk ditafsirkan bersama keluhan dan riwayat Anda."
                  if abnormal else "Pertahankan pola hidup sehat dan ulangi pemeriksaan sesuai anjuran dokter.", SOURCE_RULE)]),
        _section("batas", "Batas analisis", [
            _item("Hanya baris yang berhasil dibaca yang dinilai; cocokkan nama tes, angka, dan satuan dengan dokumen asli.", SOURCE_RULE),
            _item("Hasil ini bukan diagnosis; rentang rujukan dapat berbeda antar laboratorium.", SOURCE_RULE),
        ]),
        _section("rujukan", "Rujukan", [_item(f"{citation_count} rujukan panduan Kemenkes dilampirkan.", SOURCE_RULE)]
                 if citation_count else []),
    ])
    return {"notice": AI_NOTICE, "sections": sections}
