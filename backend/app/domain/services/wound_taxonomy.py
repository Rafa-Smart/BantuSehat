from typing import Dict, Any, List, Optional, Tuple
from app.domain.entities.wound_record import FirstAidStep

WOUND_TAXONOMY: Dict[str, Dict[str, Any]] = {
    "abrasion": {
        "key": "abrasion",
        "name": "Luka Lecet / Abrasi Superfisial",
        "emergency_level": "green",
        "tetanus_risk": False,
        "description": "Kulit terkelupas dangkal akibat gesekan, biasanya berupa permukaan merah muda/merah dengan perdarahan ringan."
    },
    "minor_wound": {
        "key": "minor_wound",
        "name": "Luka Ringan Non-Spesifik",
        "emergency_level": "green",
        "tetanus_risk": False,
        "description": "Temuan tampak ringan tetapi tidak cukup khas untuk jenis luka tertentu; tetap perlu dipantau berdasarkan gejala dan proses penyembuhan."
    },
    "not_wound": {
        "key": "not_wound",
        "name": "Tidak Tampak Luka Terbuka yang Dapat Diklasifikasikan",
        "emergency_level": "green",
        "tetanus_risk": False,
        "description": "Foto tidak memperlihatkan luka terbuka yang jelas atau lebih menyerupai kondisi kulit di luar cakupan WoundScan."
    },
    "burn_degree_1": {
        "key": "burn_degree_1",
        "name": "Luka Bakar Derajat 1 (Superficial)",
        "emergency_level": "green",
        "tetanus_risk": False,
        "description": "Luka bakar mengenai lapisan terluar kulit (epidermis); tampak kemerahan (eritema), kering, dan terasa nyeri tanpa lepuhan."
    },
    "burn_degree_2": {
        "key": "burn_degree_2",
        "name": "Luka Bakar Derajat 2 (Partial Thickness)",
        "emergency_level": "yellow",
        "tetanus_risk": False,
        "description": "Luka bakar mencapai lapisan dermis; timbul bula / lepuhan berair, dasar luka merah basah, dan nyeri hebat."
    },
    "burn_degree_3": {
        "key": "burn_degree_3",
        "name": "Luka Bakar Derajat 3 (Full Thickness)",
        "emergency_level": "red",
        "tetanus_risk": True,
        "description": "Luka bakar menembus seluruh lapisan kulit hingga subkutan; kulit pucat lilin atau hangus hitam (eschar), kaku, dan baal / mati rasa."
    },
    "cut_superficial": {
        "key": "cut_superficial",
        "name": "Luka Sayat Dangkal (Incisional)",
        "emergency_level": "green",
        "tetanus_risk": False,
        "description": "Luka sayatan benda tajam bersih dengan tepi rata dan kedalaman terbatas pada epidermis."
    },
    "cut_deep": {
        "key": "cut_deep",
        "name": "Luka Sayat Dalam / Menganga",
        "emergency_level": "yellow",
        "tetanus_risk": True,
        "description": "Pola luka sayat yang tampak dalam atau menganga dan memerlukan penilaian tenaga kesehatan."
    },
    "puncture_wound": {
        "key": "puncture_wound",
        "name": "Luka Tusuk (Puncture Wound)",
        "emergency_level": "yellow",
        "tetanus_risk": True,
        "description": "Luka penetrasi sempit namun dalam (paku, kawat, jarum berkarat) dengan risiko infeksi anaerobik Clostridium tetani."
    },
    "infected_wound": {
        "key": "infected_wound",
        "name": "Luka dengan kemungkinan tanda infeksi",
        "emergency_level": "yellow",
        "tetanus_risk": True,
        "description": "Cairan keruh, kemerahan yang meluas, bengkak, nyeri memburuk, atau demam perlu dinilai. Foto saja tidak dapat memastikan infeksi atau penyebabnya."
    },
    "diabetic_ulcer": {
        "key": "diabetic_ulcer",
        "name": "Ulkus Kaki Kronis (Penyebab Belum Diketahui)",
        "emergency_level": "red",
        "tetanus_risk": True,
        "description": "Pola visual luka kronis pada kaki. Foto tidak dapat memastikan diabetes atau penyebab lain; perlu penilaian klinisi, termasuk kondisi umum, sirkulasi, sensasi, dan riwayat pasien."
    }
}

ANTI_MYTH_WARNINGS: List[str] = [
    "Jangan mengoleskan es, minyak, mentega, pasta gigi, atau bahan rumah tangga lain pada luka bakar.",
    "Jangan menarik bahan atau pakaian yang melekat pada luka; jangan memecahkan lepuh dengan sengaja.",
    "Jangan menaburkan kopi, tepung, abu, atau bahan non-steril ke luka terbuka; luka perlu dibersihkan dan dinilai dengan benar."
]

# Tabel data langkah pertolongan pertama: (title, instruction, warning, is_do_not).
# Nomor langkah ditetapkan oleh perakit `generate_first_aid_steps`.
_StepSpec = Tuple[str, str, Optional[str], bool]

_BURN_COOLING: _StepSpec = (
    "Dinginkan Luka Bakar dengan Aman",
    "Hentikan paparan panas bila aman. Aliri luka bakar termal dengan air sejuk mengalir sekitar 20 menit bila aman dilakukan; jaga bagian tubuh lain tetap hangat dan jangan menunda pertolongan darurat.",
    "Jangan gunakan es. Luka bakar luas atau berat perlu pertolongan segera; hindari mendinginkan seluruh tubuh.",
    False,
)

_BURN_FOLLOW_UP: Dict[str, Tuple[_StepSpec, ...]] = {
    "burn_degree_1": (
        (
            "Lindungi Area yang Terbakar",
            "Setelah pendinginan, tutup longgar dengan balutan bersih yang tidak melekat. Cari pemeriksaan bila luka luas, dalam, sangat nyeri, atau mengenai wajah, tangan, kaki, maupun area genital.",
            None,
            False,
        ),
    ),
    "burn_degree_2": (
        (
            "Tutup dengan Balutan Bersih",
            "Jangan pecahkan lepuh atau mengoleskan obat dari hasil foto. Tutup longgar dengan balutan bersih yang tidak melekat dan minta tenaga kesehatan menilai luka serta perawatannya.",
            None,
            False,
        ),
        (
            "Minta Penilaian Tenaga Kesehatan",
            "Foto tidak dapat memastikan kedalaman atau luas luka bakar. Cari pertolongan segera untuk luka dalam, luas, listrik/kimia, atau pada wajah, tangan, kaki, maupun area genital.",
            None,
            False,
        ),
    ),
}

# Dipakai untuk setiap kunci yang MENGANDUNG substring "burn" (mis. "sunburn", "xburnx") selain
# burn_degree_1 dan burn_degree_2, yaitu derajat 3 dan kunci tak dikenal.
_BURN_SEVERE_FOLLOW_UP: Tuple[_StepSpec, ...] = (
    (
        "🚨 HUBUNGI AMBULANS 119 / BAWA KE IGD SEGERA",
        "Model tidak dapat memastikan derajat luka. Jika luka tampak dalam/luas atau disebabkan listrik/bahan kimia, hubungi layanan darurat atau menuju IGD. Tutup longgar dengan kain bersih dan jaga tubuh tetap hangat.",
        "Jangan menunda pertolongan untuk menunggu hasil aplikasi.",
        False,
    ),
)

_OPEN_WOUND_COMMON: Tuple[_StepSpec, ...] = (
    (
        "Hentikan Perdarahan (Direct Pressure)",
        "Tekan area luka sayat menggunakan kassa steril atau kain bersih selama 5–10 menit tanpa membuka-buka balutan.",
        "Jika darah membasahi kassa, tambahkan kassa baru di atasnya tanpa melepas kassa pertama.",
        False,
    ),
    (
        "Bilas Luka dengan Air Bersih",
        "Bilas luka terbuka dengan air bersih mengalir. Luka yang dalam, menganga, kotor, atau masih mengandung benda asing perlu dinilai tenaga kesehatan.",
        None,
        False,
    ),
)

_CUT_DEEP_CLOSING: _StepSpec = (
    "Periksakan Luka Dalam",
    "Foto tidak dapat menentukan kebutuhan jahitan. Luka dalam atau menganga, perdarahan yang tidak berhenti, mati rasa, atau gangguan gerak memerlukan penilaian segera.",
    None,
    False,
)

_OPEN_WOUND_CLOSING: _StepSpec = (
    "Tutup dengan Plester / Balutan Steril",
    "Oleskan antiseptik povidone iodine di sekitar tepi luar luka, lalu tutup dengan plester cepat atau kassa steril kering. Ganti setiap kali basah.",
    None,
    False,
)

_NOT_WOUND_STEPS: Tuple[_StepSpec, ...] = (
    (
        "Ambil Ulang Foto atau Pilih Pemindaian yang Sesuai",
        "Tidak tampak luka terbuka yang cukup jelas. Atur ulang area fokus dan ambil foto terang dari jarak dekat. Bila keluhan berupa ruam, benjolan, atau perubahan tahi lalat, gunakan pemeriksaan kulit atau konsultasi langsung.",
        None,
        False,
    ),
)

_PUNCTURE_STEPS: Tuple[_StepSpec, ...] = (
    (
        "Bilas Bersih Tanpa Menutup Rapat",
        "Cuci lubang luka tusuk dengan air sabun lembut dan air mengalir deras untuk membilas kotoran anaerobik keluar.",
        None,
        False,
    ),
    (
        "Minta Penilaian Luka dan Riwayat Vaksin Tetanus",
        "Luka tusuk atau kotor perlu dinilai tenaga kesehatan. Kebutuhan vaksin atau imunoglobulin ditentukan oleh kondisi luka dan riwayat imunisasi; foto tidak dapat menentukannya.",
        "Periksakan luka secepatnya, terutama bila kotor, dalam, atau terdapat benda asing.",
        False,
    ),
)

_INFECTION_STEP: _StepSpec = (
    "⚠️ Evaluasi Tanda Infeksi Bakteri ke Dokter",
    "Model melihat tanda yang dapat sesuai infeksi, tetapi foto tidak dapat memastikan diagnosis atau kebutuhan antibiotik. Minta tenaga kesehatan menilai luka, terutama bila kemerahan meluas, demam, atau nyeri memburuk.",
    "Jangan memencet atau menekan nanah secara paksa agar infeksi tidak menyebar ke aliran darah.",
    False,
)

_ANTI_MYTH_STEP: _StepSpec = (
    "Patuhi Protokol Anti-Mitos Medis Kemenkes",
    "Hasil klasifikasi foto adalah perkiraan, bukan diagnosis. Hindari mengoleskan bahan rumah tangga; cari pertolongan jika kondisi memburuk atau Anda khawatir.",
    None,
    True,
)


def _category_step_specs(wound_key: str) -> Tuple[_StepSpec, ...]:
    """Pilih tabel langkah berdasarkan kategori kunci luka (urutan cabang dipertahankan)."""
    if "burn" in wound_key:
        return (_BURN_COOLING,) + _BURN_FOLLOW_UP.get(wound_key, _BURN_SEVERE_FOLLOW_UP)
    if "cut" in wound_key or wound_key in {"abrasion", "minor_wound"}:
        closing = _CUT_DEEP_CLOSING if wound_key == "cut_deep" else _OPEN_WOUND_CLOSING
        return _OPEN_WOUND_COMMON + (closing,)
    if wound_key == "not_wound":
        return _NOT_WOUND_STEPS
    if wound_key == "puncture_wound":
        return _PUNCTURE_STEPS
    return ()


def _numbered(spec: _StepSpec, number: int) -> FirstAidStep:
    title, instruction, warning, is_do_not = spec
    return FirstAidStep(
        step_number=number, title=title, instruction=instruction, warning=warning, is_do_not=is_do_not
    )


def generate_first_aid_steps(wound_key: str, infection_signs: bool = False, tetanus_risk: bool = False) -> List[FirstAidStep]:
    """Menghasilkan langkah pertolongan pertama (First Aid) terstruktur berbasis panduan Kemenkes RI & WHO."""
    specs = list(_category_step_specs(wound_key))
    if infection_signs or wound_key == "infected_wound":
        specs.append(_INFECTION_STEP)
    specs.append(_ANTI_MYTH_STEP)
    return [_numbered(spec, number) for number, spec in enumerate(specs, start=1)]
