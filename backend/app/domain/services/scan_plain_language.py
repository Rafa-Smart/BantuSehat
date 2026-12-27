"""Ringkasan hasil scan dalam bahasa awam (cadangan bila AI tidak tersedia).

Semua kalimat disusun dari data nyata hasil scan, tanpa istilah teknis (model, ABCDE, kelas, skor).
Bentuk keluaran sama dengan jawaban AI sehingga klien menampilkannya tanpa membedakan:

    {"headline", "level", "summary", "points": [{"title", "text"}], "actions": [...],
     "warning_signs": [...], "source": "ai" | "sistem"}

``level``: "tenang" (hijau), "perhatian" (kuning), "segera" (merah).
"""

from __future__ import annotations

from typing import Any, Optional, Sequence

SOURCE_SYSTEM = "sistem"
LEVELS = ("tenang", "perhatian", "segera")

# Arti tiap jenis temuan kulit untuk pasien awam. Nama penyakit disebut apa adanya,
# tetapi selalu disertai batas bahwa satu foto bukan diagnosis.
SKIN_PLAIN = {
    "mel": {
        "name": "melanoma (salah satu jenis kanker kulit)",
        "meaning": ("Pola pada foto ini mirip melanoma, yaitu kanker yang tumbuh dari sel pewarna kulit. "
                    "Ini bukan diagnosis: hanya dokter yang bisa memastikan lewat pemeriksaan langsung. "
                    "Melanoma yang ditemukan dini umumnya masih bisa diobati dengan baik, jadi jangan menunda."),
        "level": "segera",
    },
    "bcc": {
        "name": "karsinoma sel basal (jenis kanker kulit yang tumbuh lambat)",
        "meaning": ("Pola pada foto ini mirip karsinoma sel basal, kanker kulit yang tumbuh lambat dan jarang "
                    "menyebar, tetapi tetap perlu diangkat dokter. Ini bukan diagnosis; dokter kulit perlu "
                    "memeriksa langsung."),
        "level": "segera",
    },
    "akiec": {
        "name": "bercak kulit akibat sinar matahari (bisa berkembang jadi kanker bila dibiarkan)",
        "meaning": ("Pola pada foto ini mirip bercak kasar akibat paparan sinar matahari bertahun-tahun. "
                    "Belum tentu kanker, tetapi sebagian bisa berkembang menjadi kanker kulit, jadi sebaiknya "
                    "diperiksa dokter."),
        "level": "perhatian",
    },
    "bkl": {
        "name": "pertumbuhan kulit jinak (misalnya kutil usia tua)",
        "meaning": ("Pola pada foto ini mirip pertumbuhan kulit jinak yang umum seiring usia dan biasanya "
                    "tidak berbahaya. Tetap perhatikan bila berubah, berdarah, atau terasa nyeri."),
        "level": "tenang",
    },
    "nv": {
        "name": "tahi lalat biasa",
        "meaning": ("Pola pada foto ini mirip tahi lalat biasa, yang umumnya jinak. Pantau bentuk, warna, "
                    "dan ukurannya; bila berubah, periksakan ke dokter."),
        "level": "tenang",
    },
    "df": {
        "name": "benjolan kulit jinak (dermatofibroma)",
        "meaning": ("Pola pada foto ini mirip benjolan kulit jinak yang keras dan kecil. Biasanya tidak "
                    "berbahaya dan tidak perlu diobati kecuali mengganggu."),
        "level": "tenang",
    },
    "vasc": {
        "name": "bintik pembuluh darah (misalnya cherry angioma)",
        "meaning": ("Pola pada foto ini mirip bintik merah dari pembuluh darah kecil yang umumnya jinak. "
                    "Periksakan bila cepat membesar atau mudah berdarah."),
        "level": "tenang",
    },
    "wound": {
        "name": "luka atau lecet",
        "meaning": ("Foto ini lebih mirip luka atau lecet, bukan tahi lalat atau bercak berpigmen, jadi "
                    "tidak dinilai sebagai kemungkinan kanker. Rawat sebagai luka biasa dan perhatikan "
                    "tanda infeksi."),
        "level": "perhatian",
    },
    "inflammatory": {
        "name": "ruam atau iritasi kulit",
        "meaning": ("Foto ini lebih mirip ruam atau iritasi kulit, bukan tahi lalat atau bercak berpigmen. "
                    "Biasanya karena alergi, gesekan, atau peradangan, bukan kanker."),
        "level": "perhatian",
    },
    "not_assessable": {
        "name": "belum jelas dari foto ini",
        "meaning": ("Foto ini belum cukup jelas untuk dinilai: mungkin kurang terang, tidak fokus, atau "
                    "bagian kulitnya tidak terlihat utuh. Ini bukan berarti kulit Anda bermasalah."),
        "level": "perhatian",
    },
}

_SKIN_LEVEL_BY_RISK = {"high": "segera", "moderate": "perhatian", "low": "tenang", "unknown": "perhatian"}
_WOUND_LEVEL = {"green": "tenang", "yellow": "perhatian", "red": "segera"}
_COLOR_ID = {
    "black": "hitam", "brown": "cokelat", "dark brown": "cokelat tua", "light brown": "cokelat muda",
    "red": "merah", "pink": "merah muda", "white": "putih", "blue": "kebiruan", "gray": "abu-abu",
    "grey": "abu-abu", "tan": "cokelat muda", "purple": "ungu", "yellow": "kuning",
}


def _ensure_level(level: str) -> str:
    return level if level in LEVELS else "perhatian"


def _pack(headline: str, level: str, summary: str, points: Sequence[dict], actions: Sequence[str],
          warning_signs: Sequence[str]) -> dict:
    return {
        "headline": headline,
        "level": _ensure_level(level),
        "summary": summary,
        "points": [dict(p) for p in points],
        "actions": list(actions),
        "warning_signs": list(warning_signs),
        "source": SOURCE_SYSTEM,
    }


def _colors_text(colors: Sequence[str]) -> str:
    names = []
    for color in colors:
        name = _COLOR_ID.get(str(color).strip().lower(), str(color).strip())
        if name and name not in names:
            names.append(name)
    return ", ".join(names)


def skin_plain_summary(*, predicted_code: str, final_risk: str, asymmetry: Optional[bool],
                       border_irregular: Optional[bool], colors: Sequence[str],
                       evolving: Optional[bool], profile_flags: Sequence[str]) -> dict:
    info = SKIN_PLAIN.get(predicted_code, SKIN_PLAIN["not_assessable"])
    in_scope = predicted_code not in ("wound", "inflammatory", "not_assessable")
    level = _SKIN_LEVEL_BY_RISK.get(final_risk, info["level"]) if in_scope else info["level"]
    if in_scope and info["level"] == "tenang" and final_risk == "moderate":
        level = "perhatian"
    headline = {
        "segera": "Sebaiknya diperiksa dokter kulit dalam waktu dekat",
        "perhatian": "Perlu dipantau dan sebaiknya diperiksakan",
        "tenang": "Tampak seperti kondisi yang umumnya jinak",
    }[level]
    points = [{"title": "Foto ini tampak seperti", "text": info["name"][0].upper() + info["name"][1:] + "."}]
    if in_scope:
        looks = []
        if asymmetry:
            looks.append("bentuknya tidak simetris (kedua sisi tidak sama)")
        if border_irregular:
            looks.append("tepinya tidak rata")
        color_txt = _colors_text(colors)
        if color_txt:
            looks.append(f"warnanya {color_txt}")
        if looks:
            points.append({"title": "Ciri yang tampak", "text": "Pada foto, " + "; ".join(looks) + "."})
        if evolving:
            points.append({"title": "Perubahan", "text": "Anda menyebut area ini berubah. Perubahan adalah alasan "
                           "penting untuk segera diperiksa dokter."})
    for flag in list(profile_flags)[:2]:
        points.append({"title": "Dari profil Anda", "text": str(flag)})
    actions = ["Foto sendiri tidak bisa memastikan; pemeriksaan dokter yang menentukan."]
    if level == "segera":
        actions.insert(0, "Buat janji dengan dokter kulit atau Puskesmas dalam beberapa hari ini.")
    elif level == "perhatian":
        actions.insert(0, "Periksakan ke dokter dalam beberapa minggu, atau lebih cepat bila ada perubahan.")
    else:
        actions.insert(0, "Foto ulang area ini sebulan lagi dan bandingkan bila ada perubahan.")
    actions.append("Jangan digaruk, dipencet, atau diberi obat sendiri.")
    warning = ["Cepat membesar, berubah bentuk atau warna", "Berdarah, bernanah, atau tidak sembuh",
               "Terasa nyeri atau gatal terus-menerus"]
    return _pack(headline, level, info["meaning"], points, actions, warning)


def wound_plain_summary(*, wound_name: str, emergency_level: str, infection_signs: bool,
                        tetanus_assessment: bool, healing_days: Optional[tuple],
                        profile_flags: Sequence[str]) -> dict:
    level = _WOUND_LEVEL.get(emergency_level, "perhatian")
    headline = {
        "segera": "Luka ini sebaiknya segera diperiksa tenaga kesehatan",
        "perhatian": "Luka ini perlu dirawat dengan benar dan dipantau",
        "tenang": "Luka ini tampak ringan dan bisa dirawat sendiri",
    }[level]
    summary = f"Foto Anda tampak seperti {wound_name.lower()}. "
    summary += {
        "segera": "Karena jenis atau kondisinya, luka seperti ini lebih aman ditangani langsung oleh dokter atau IGD.",
        "perhatian": "Luka seperti ini biasanya bisa dirawat di rumah, tetapi perlu dijaga kebersihannya dan dipantau.",
        "tenang": "Luka seperti ini umumnya sembuh sendiri bila dijaga tetap bersih.",
    }[level]
    points = []
    if infection_signs:
        points.append({"title": "Tanda infeksi", "text": "Ada tanda yang mungkin menunjukkan infeksi "
                       "(misalnya kemerahan, bengkak, atau nanah). Sebaiknya diperiksakan."})
    else:
        points.append({"title": "Tanda infeksi", "text": "Belum tampak tanda infeksi yang jelas pada foto."})
    if tetanus_assessment:
        points.append({"title": "Tetanus", "text": "Luka seperti ini perlu ditanyakan ke tenaga kesehatan soal "
                       "suntik tetanus, terutama bila terakhir divaksin lebih dari 5-10 tahun lalu."})
    if healing_days:
        points.append({"title": "Perkiraan sembuh", "text": f"Kira-kira {healing_days[0]}-{healing_days[1]} hari, "
                       "hanya perkiraan kasar dan bergantung perawatan."})
    for flag in list(profile_flags)[:2]:
        points.append({"title": "Dari profil Anda", "text": str(flag)})
    actions = ["Cuci tangan, lalu bersihkan luka dengan air mengalir dan sabun lembut.",
               "Tutup dengan perban bersih dan ganti bila basah atau kotor."]
    if level == "segera" or infection_signs:
        actions.insert(0, "Segera ke dokter, Puskesmas, atau IGD terdekat.")
    warning = ["Makin merah, bengkak, panas, atau bernanah", "Berbau tidak sedap", "Demam atau nyeri makin berat",
               "Perdarahan yang tidak berhenti"]
    return _pack(headline, level, summary, points, actions, warning)


def _fmt(value: Any) -> str:
    try:
        return f"{float(value):g}".replace(".", ",")
    except (TypeError, ValueError):
        return str(value)


def lab_plain_summary(*, items: Sequence[Any], panic_count: int) -> dict:
    abnormal = [it for it in items if it.status.value != "normal"]
    normal_count = len(items) - len(abnormal)
    if panic_count:
        level, headline = "segera", "Ada hasil yang sangat jauh dari normal, segera hubungi dokter"
    elif abnormal:
        level, headline = "perhatian", "Ada beberapa hasil di luar nilai normal"
    else:
        level, headline = "tenang", "Semua hasil yang terbaca masih dalam batas normal"
    summary = (f"Dari {len(items)} pemeriksaan yang terbaca, {normal_count} masih normal"
               + (f" dan {len(abnormal)} di luar batas normal." if abnormal else "."))
    points = []
    for it in abnormal[:10]:
        unit = f" {it.unit}" if it.unit else ""
        word = "lebih rendah" if it.status.value == "low" else "lebih tinggi"
        text = (f"Hasil Anda {_fmt(it.extracted_value)}{unit}, {word} dari batas normal "
                f"({_fmt(it.ref_min)}-{_fmt(it.ref_max)}{unit}).")
        if it.description:
            text += " " + it.description
        points.append({"title": it.test_name, "text": text})
    actions = ["Bawa hasil ini ke dokter agar dijelaskan sesuai keluhan dan riwayat Anda."
               if abnormal else "Pertahankan pola hidup sehat dan ulangi pemeriksaan sesuai anjuran dokter."]
    if panic_count:
        actions.insert(0, "Segera hubungi dokter atau pergi ke IGD; jangan menunggu gejala memburuk.")
    warning = ["Sesak napas, nyeri dada, atau pingsan", "Lemas berat atau kebingungan"] if abnormal else []
    return _pack(headline, level, summary, points, actions, warning)
