from typing import Dict, Any, List
from app.domain.entities.wound_record import WoundHealingPhase, FirstAidStep

WOUND_TAXONOMY: Dict[str, Dict[str, Any]] = {
    "burn_degree_1": {
        "key": "burn_degree_1",
        "name": "Luka Bakar Derajat 1 (Superficial)",
        "healing_phase": WoundHealingPhase.INFLAMMATORY,
        "min_days": 3,
        "max_days": 7,
        "emergency_level": "green",
        "tetanus_risk": False,
        "description": "Luka bakar mengenai lapisan terluar kulit (epidermis); tampak kemerahan (eritema), kering, dan terasa nyeri tanpa lepuhan."
    },
    "burn_degree_2": {
        "key": "burn_degree_2",
        "name": "Luka Bakar Derajat 2 (Partial Thickness)",
        "healing_phase": WoundHealingPhase.PROLIFERATIVE,
        "min_days": 14,
        "max_days": 21,
        "emergency_level": "yellow",
        "tetanus_risk": False,
        "description": "Luka bakar mencapai lapisan dermis; timbul bula / lepuhan berair, dasar luka merah basah, dan nyeri hebat."
    },
    "burn_degree_3": {
        "key": "burn_degree_3",
        "name": "Luka Bakar Derajat 3 (Full Thickness)",
        "healing_phase": WoundHealingPhase.INFLAMMATORY,
        "min_days": 30,
        "max_days": 90,
        "emergency_level": "red",
        "tetanus_risk": True,
        "description": "Luka bakar menembus seluruh lapisan kulit hingga subkutan; kulit pucat lilin atau hangus hitam (eschar), kaku, dan baal / mati rasa."
    },
    "cut_superficial": {
        "key": "cut_superficial",
        "name": "Luka Sayat Dangkal (Incisional)",
        "healing_phase": WoundHealingPhase.PROLIFERATIVE,
        "min_days": 5,
        "max_days": 10,
        "emergency_level": "green",
        "tetanus_risk": False,
        "description": "Luka sayatan benda tajam bersih dengan tepi rata dan kedalaman terbatas pada epidermis."
    },
    "cut_deep": {
        "key": "cut_deep",
        "name": "Luka Sayat Dalam / Menganga",
        "healing_phase": WoundHealingPhase.INFLAMMATORY,
        "min_days": 10,
        "max_days": 20,
        "emergency_level": "yellow",
        "tetanus_risk": True,
        "description": "Luka sayat menembus dermis/lemak bawah kulit (>0.5 cm menganga) yang membutuhkan penjahitan (hecting) di faskes dalam <6 jam."
    },
    "puncture_wound": {
        "key": "puncture_wound",
        "name": "Luka Tusuk (Puncture Wound)",
        "healing_phase": WoundHealingPhase.INFLAMMATORY,
        "min_days": 7,
        "max_days": 14,
        "emergency_level": "yellow",
        "tetanus_risk": True,
        "description": "Luka penetrasi sempit namun dalam (paku, kawat, jarum berkarat) dengan risiko infeksi anaerobik Clostridium tetani."
    },
    "infected_wound": {
        "key": "infected_wound",
        "name": "Luka Terinfeksi Bakteri (Purulen / Pus)",
        "healing_phase": WoundHealingPhase.INFLAMMATORY,
        "min_days": 14,
        "max_days": 30,
        "emergency_level": "yellow",
        "tetanus_risk": True,
        "description": "Luka dengan komplikasi infeksi bakteri; terdapat cairan nanah kuning kehijauan, bau menyengat, dan bengkak kemerahan meluas."
    },
    "diabetic_ulcer": {
        "key": "diabetic_ulcer",
        "name": "Ulkus Kaki Diabetikum (Diabetic Ulcer)",
        "healing_phase": WoundHealingPhase.INFLAMMATORY,
        "min_days": 30,
        "max_days": 120,
        "emergency_level": "red",
        "tetanus_risk": True,
        "description": "Luka borok kronis pada ekstremitas bawah akibat neuropati dan angiopati diabetes; memerlukan perawatan luka modern (moist wound healing)."
    }
}

ANTI_MYTH_WARNINGS: List[str] = [
    "🚫 DILARANG KERAS mengoleskan pasta gigi (odol), mentega, minyak goreng, atau margarin pada luka bakar! Zat kimia dan lemak memerangkap panas di dalam jaringan dan memicu infeksi berat.",
    "🚫 DILARANG menaburkan serbuk kopi, tepung, abu dapur, atau ramuan dedaunan mentah ke dalam luka terbuka karena dapat menyuntikkan spora tetanus mematikan.",
    "🚫 DILARANG menggunakan es batu langsung pada luka bakar karena suhu beku ekstrem menyebabkan vasokonstriksi mendadak dan kematian jaringan (frostbite sekunder).",
    "🚫 JANGAN memecahkan lepuhan (bula/blister) luka bakar derajat 2 secara sengaja! Kulit lepuh adalah perban biologis steril alami tubuh."
]

def generate_first_aid_steps(wound_key: str, infection_signs: bool = False, tetanus_risk: bool = False) -> List[FirstAidStep]:
    """Menghasilkan langkah pertolongan pertama (First Aid) terstruktur berbasis panduan Kemenkes RI & WHO."""
    steps: List[FirstAidStep] = []

    # 1. Langkah Luka Bakar
    if "burn" in wound_key:
        steps.append(FirstAidStep(
            step_number=1,
            title="Dinginkan dengan Air Mengalir Suhu Ruang",
            instruction="Segera aliri area luka bakar dengan air bersih mengalir (bukan air es) selama 15–20 menit untuk menghentikan proses perusakan termal jaringan.",
            warning="Jangan merendam luka bakar luas dalam air dingin untuk mencegah hipotermia."
        ))
        if wound_key == "burn_degree_1":
            steps.append(FirstAidStep(
                step_number=2,
                title="Oleskan Pelembap Penyejuk Steril",
                instruction="Oleskan gel lidah buaya murni (aloe vera) atau pelembap berbahan dasar air secara lembut untuk meredakan nyeri dan menjaga kelembapan kulit."
            ))
            steps.append(FirstAidStep(
                step_number=3,
                title="Minum Air Putih yang Cukup",
                instruction="Konsumsi cairan oral ekstra untuk mencegah dehidrasi ringan akibat penguapan kulit."
            ))
        elif wound_key == "burn_degree_2":
            steps.append(FirstAidStep(
                step_number=2,
                title="Lindungi Lepuhan & Gunakan Kasa Lembap",
                instruction="Biarkan lepuhan utuh. Oleskan salep antibiotik luka bakar (misal Silver Sulfadiazine) dan tutup longgar dengan kasa steril yang dibasahi cairan infus NaCl 0.9%."
            ))
            steps.append(FirstAidStep(
                step_number=3,
                title="Kunjungi Puskesmas atau Faskes Primer",
                instruction="Lakukan pemeriksaan ke dokter dalam 24 jam untuk evaluasi luas permukaan luka bakar dan penggantian perban steril berkala."
            ))
        else: # burn_degree_3
            steps.append(FirstAidStep(
                step_number=2,
                title="🚨 HUBUNGI AMBULANS 119 / BAWA KE IGD SEGERA",
                instruction="Luka bakar derajat 3 adalah kondisi gawat darurat. Tutup area luka dengan kain bersih kering dan segera bawa ke IGD Rumah Sakit terdekat.",
                warning="Jangan memberi makanan atau minuman oral jika pasien gelisah atau hendak menjalani operasi darurat."
            ))

    # 2. Langkah Luka Sayat / Terbuka
    elif "cut" in wound_key:
        steps.append(FirstAidStep(
            step_number=1,
            title="Hentikan Perdarahan (Direct Pressure)",
            instruction="Tekan area luka sayat menggunakan kassa steril atau kain bersih selama 5–10 menit tanpa membuka-buka balutan.",
            warning="Jika darah membasahi kassa, tambahkan kassa baru di atasnya tanpa melepas kassa pertama."
        ))
        steps.append(FirstAidStep(
            step_number=2,
            title="Irigasi dan Bersihkan Luka",
            instruction="Bilas luka dengan air matang mengalir atau cairan infus steril (NaCl 0.9%) untuk membersihkan kotoran. Hindari alkohol langsung pada luka terbuka."
        ))
        if wound_key == "cut_deep":
            steps.append(FirstAidStep(
                step_number=3,
                title="Kunjungi Faskes untuk Penjahitan (Hecting)",
                instruction="Luka yang menganga lebih dari 0.5 cm wajib dijahit di Faskes dalam rentang waktu emas (golden period) maksimal 6 jam pasca kejadian."
            ))
        else:
            steps.append(FirstAidStep(
                step_number=3,
                title="Tutup dengan Plester / Balutan Steril",
                instruction="Oleskan antiseptik povidone iodine di sekitar tepi luar luka, lalu tutup dengan plester cepat atau kassa steril kering. Ganti setiap kali basah."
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
            title="🚨 WAJIB SUNTIK ATS / TT DALAM <24 JAM",
            instruction="Segera ke Puskesmas atau IGD untuk evaluasi vaksinasi tetanus toxoid (TT) dan imunoglobulin Anti-Tetanus Serum (ATS), terutama jika tertusuk benda berkarat atau kotor.",
            warning="Bakteri tetanus berkembang biak dalam luka tusuk tertutup tanpa oksigen."
        ))

    # 4. Penanganan Tambahan untuk Tanda Infeksi
    if infection_signs or wound_key == "infected_wound":
        steps.append(FirstAidStep(
            step_number=len(steps) + 1,
            title="⚠️ Evaluasi Tanda Infeksi Bakteri ke Dokter",
            instruction="Terdeteksi eksudat bernanah atau pembengkakan berlebih. Membutuhkan evaluasi dokter untuk pembersihan jaringan (wound toileting) dan antibiotik resep resmi.",
            warning="Jangan memencet atau menekan nanah secara paksa agar infeksi tidak menyebar ke aliran darah."
        ))

    # Tambahkan langkah Anti-Mitos sebagai penutup
    steps.append(FirstAidStep(
        step_number=len(steps) + 1,
        title="Patuhi Protokol Anti-Mitos Medis Kemenkes",
        instruction="Hindari mengoleskan bahan dapur atau zat non-medis. Segera hubungi fasilitas kesehatan jika timbul demam, nanah, atau nyeri yang memberat.",
        is_do_not=True
    ))

    return steps
