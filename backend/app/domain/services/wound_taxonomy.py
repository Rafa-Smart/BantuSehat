from typing import Dict, Any, List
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
        "name": "Luka Terinfeksi Bakteri (Purulen / Pus)",
        "emergency_level": "yellow",
        "tetanus_risk": True,
        "description": "Luka dengan komplikasi infeksi bakteri; terdapat cairan nanah kuning kehijauan, bau menyengat, dan bengkak kemerahan meluas."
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

def generate_first_aid_steps(wound_key: str, infection_signs: bool = False, tetanus_risk: bool = False) -> List[FirstAidStep]:
    """Menghasilkan langkah pertolongan pertama (First Aid) terstruktur berbasis panduan Kemenkes RI & WHO."""
    steps: List[FirstAidStep] = []

    # 1. Langkah Luka Bakar
    if "burn" in wound_key:
        steps.append(FirstAidStep(
            step_number=1,
            title="Dinginkan Luka Bakar dengan Aman",
            instruction="Hentikan paparan panas bila aman. Aliri luka bakar termal dengan air sejuk mengalir sekitar 20 menit bila aman dilakukan; jaga bagian tubuh lain tetap hangat dan jangan menunda pertolongan darurat.",
            warning="Jangan gunakan es. Luka bakar luas atau berat perlu pertolongan segera; hindari mendinginkan seluruh tubuh."
        ))
        if wound_key == "burn_degree_1":
            steps.append(FirstAidStep(
                step_number=2,
                title="Lindungi Area yang Terbakar",
                instruction="Setelah pendinginan, tutup longgar dengan balutan bersih yang tidak melekat. Cari pemeriksaan bila luka luas, dalam, sangat nyeri, atau mengenai wajah, tangan, kaki, maupun area genital."
            ))
        elif wound_key == "burn_degree_2":
            steps.append(FirstAidStep(
                step_number=2,
                title="Tutup dengan Balutan Bersih",
                instruction="Jangan pecahkan lepuh atau mengoleskan obat dari hasil foto. Tutup longgar dengan balutan bersih yang tidak melekat dan minta tenaga kesehatan menilai luka serta perawatannya."
            ))
            steps.append(FirstAidStep(
                step_number=3,
                title="Minta Penilaian Tenaga Kesehatan",
                instruction="Foto tidak dapat memastikan kedalaman atau luas luka bakar. Cari pertolongan segera untuk luka dalam, luas, listrik/kimia, atau pada wajah, tangan, kaki, maupun area genital."
            ))
        else: # burn_degree_3
            steps.append(FirstAidStep(
                step_number=2,
                title="🚨 HUBUNGI AMBULANS 119 / BAWA KE IGD SEGERA",
                instruction="Model tidak dapat memastikan derajat luka. Jika luka tampak dalam/luas atau disebabkan listrik/bahan kimia, hubungi layanan darurat atau menuju IGD. Tutup longgar dengan kain bersih dan jaga tubuh tetap hangat.",
                warning="Jangan menunda pertolongan untuk menunggu hasil aplikasi."
            ))

    # 2. Langkah Luka Sayat / Terbuka
    elif "cut" in wound_key or wound_key in {"abrasion", "minor_wound"}:
        steps.append(FirstAidStep(
            step_number=1,
            title="Hentikan Perdarahan (Direct Pressure)",
            instruction="Tekan area luka sayat menggunakan kassa steril atau kain bersih selama 5–10 menit tanpa membuka-buka balutan.",
            warning="Jika darah membasahi kassa, tambahkan kassa baru di atasnya tanpa melepas kassa pertama."
        ))
        steps.append(FirstAidStep(
            step_number=2,
            title="Bilas Luka dengan Air Bersih",
            instruction="Bilas luka terbuka dengan air bersih mengalir. Luka yang dalam, menganga, kotor, atau masih mengandung benda asing perlu dinilai tenaga kesehatan."
        ))
        if wound_key == "cut_deep":
            steps.append(FirstAidStep(
                step_number=3,
                title="Periksakan Luka Dalam",
                instruction="Foto tidak dapat menentukan kebutuhan jahitan. Luka dalam atau menganga, perdarahan yang tidak berhenti, mati rasa, atau gangguan gerak memerlukan penilaian segera."
            ))
        else:
            steps.append(FirstAidStep(
                step_number=3,
                title="Tutup dengan Plester / Balutan Steril",
                instruction="Oleskan antiseptik povidone iodine di sekitar tepi luar luka, lalu tutup dengan plester cepat atau kassa steril kering. Ganti setiap kali basah."
            ))

    elif wound_key == "not_wound":
        steps.append(FirstAidStep(
            step_number=1,
            title="Ambil Ulang Foto atau Pilih Pemindaian yang Sesuai",
            instruction="Tidak tampak luka terbuka yang cukup jelas. Atur ulang area fokus dan ambil foto terang dari jarak dekat. Bila keluhan berupa ruam, benjolan, atau perubahan tahi lalat, gunakan pemeriksaan kulit atau konsultasi langsung."
        ))

    # 3. Langkah Luka Tusuk
    elif wound_key == "puncture_wound":
        steps.append(FirstAidStep(
            step_number=1,
            title="Bilas Bersih Tanpa Menutup Rapat",
            instruction="Cuci lubang luka tusuk dengan air sabun lembut dan air mengalir deras untuk membilas kotoran anaerobik keluar."
        ))
        steps.append(FirstAidStep(
            step_number=2,
            title="Minta Penilaian Luka dan Riwayat Vaksin Tetanus",
            instruction="Luka tusuk atau kotor perlu dinilai tenaga kesehatan. Kebutuhan vaksin atau imunoglobulin ditentukan oleh kondisi luka dan riwayat imunisasi; foto tidak dapat menentukannya.",
            warning="Periksakan luka secepatnya, terutama bila kotor, dalam, atau terdapat benda asing."
        ))

    # 4. Penanganan Tambahan untuk Tanda Infeksi
    if infection_signs or wound_key == "infected_wound":
        steps.append(FirstAidStep(
            step_number=len(steps) + 1,
            title="⚠️ Evaluasi Tanda Infeksi Bakteri ke Dokter",
            instruction="Model melihat tanda yang dapat sesuai infeksi, tetapi foto tidak dapat memastikan diagnosis atau kebutuhan antibiotik. Minta tenaga kesehatan menilai luka, terutama bila kemerahan meluas, demam, atau nyeri memburuk.",
            warning="Jangan memencet atau menekan nanah secara paksa agar infeksi tidak menyebar ke aliran darah."
        ))

    # Tambahkan langkah Anti-Mitos sebagai penutup
    steps.append(FirstAidStep(
        step_number=len(steps) + 1,
        title="Patuhi Protokol Anti-Mitos Medis Kemenkes",
        instruction="Hasil klasifikasi foto adalah perkiraan, bukan diagnosis. Hindari mengoleskan bahan rumah tangga; cari pertolongan jika kondisi memburuk atau Anda khawatir.",
        is_do_not=True
    ))

    return steps
