"""Konten akun demo juri BantuSehat (pasien utama, dokter utama, komunitas).

Hanya data. Logika penulisan ada di scripts/seed_demo_accounts.py.
Waktu ditulis relatif terhadap saat seed dijalankan (``days_ago`` + jam WIB),
sehingga riwayat selalu tampak segar setiap kali seed diulang.
"""

PATIENT_EMAIL = "pasien-demo@example.com"
DOCTOR_EMAIL = "dokter-demo@example.com"

PATIENT = {
    "full_name": "Sari Wulandari",
    "username": "sari_wulandari",
    "bio": "Ibu dua anak di Bandung. Sedang belajar mengontrol tensi dan pola makan. Akun demo BantuSehat.",
    "profile": {
        "full_name": "Sari Wulandari",
        "birth_date": "1990-04-12",
        "gender": "female",
        "address": "Jl. Cihampelas No. 12, Coblong, Kota Bandung, Jawa Barat",
        "phone": "081200001234",
        "emergency_contact": "Dimas Prasetyo (suami) — 081200005678",
        "allergies": ["Amoksisilin (ruam gatal di kulit)"],
        "chronic_conditions": ["Hipertensi stadium 1", "Gastritis (maag) berulang"],
        "regular_medications": ["Amlodipin 5 mg, 1x sehari pagi"],
    },
}

DOCTOR = {
    "full_name": "dr. Laras Pramesti, Sp.PD",
    "username": "dr_laras_pramesti",
    "specialty": "Penyakit Dalam",
    "license_reference": "STR 33.1.1.401.2.26.000042 (data demo)",
    "bio": (
        "Dokter spesialis penyakit dalam. Fokus pada hipertensi, diabetes, dan kesehatan "
        "pencernaan. Praktik daring dan di Klinik BantuSehat Bandung. Akun demo BantuSehat."
    ),
}

# Pasien demo lain milik seed komunitas (scripts/seed_community_demo_data.sql).
OTHER = {
    "nadia": "10000000-0000-4000-8000-000000000001",
    "reza": "10000000-0000-4000-8000-000000000002",
    "aulia": "10000000-0000-4000-8000-000000000003",
    "hendra_dr": "10000000-0000-4000-8000-000000000004",
    "clara": "10000000-0000-4000-8000-000000000005",
    "fajar": "10000000-0000-4000-8000-000000000006",
    "rina": "10000000-0000-4000-8000-000000000011",
    "budi": "10000000-0000-4000-8000-000000000012",
    "siti": "10000000-0000-4000-8000-000000000013",
    "agus": "10000000-0000-4000-8000-000000000014",
    "dewi": "10000000-0000-4000-8000-000000000015",
    "hendra": "10000000-0000-4000-8000-000000000016",
    "putri": "10000000-0000-4000-8000-000000000017",
    "rizky": "10000000-0000-4000-8000-000000000018",
    "novi": "10000000-0000-4000-8000-000000000019",
    "dedi": "10000000-0000-4000-8000-000000000020",
}

# Profil medis pasien lain yang SOAP-nya disimpan dokter demo.
OTHER_PROFILES = {
    "budi": {
        "full_name": "Budi Santoso", "birth_date": "1971-08-03", "gender": "male",
        "allergies": [], "chronic_conditions": ["Hipertensi", "Dislipidemia"],
        "regular_medications": ["Amlodipin 10 mg 1x sehari", "Simvastatin 20 mg malam"],
    },
    "rina": {
        "full_name": "Rina Marlina", "birth_date": "1982-02-17", "gender": "female",
        "allergies": ["Sulfa"], "chronic_conditions": ["Diabetes melitus tipe 2"],
        "regular_medications": ["Metformin 500 mg 2x sehari"],
    },
    "siti": {
        "full_name": "Siti Nurhaliza", "birth_date": "1995-11-26", "gender": "female",
        "allergies": [], "chronic_conditions": [], "regular_medications": [],
    },
}

# ─── Chat AI pasien utama ─────────────────────────────────────────────────────
# Setiap konsultasi: keluhan utama, urgensi, durasi, nyeri, pesan bergantian user/ai.
CONSULTATIONS = [
    {
        "key": "demam",
        "days_ago": 41, "hour": 19,
        "chief_complaint": "Demam 3 hari, badan pegal dan nyeri sendi",
        "urgency": "yellow", "duration_days": 3, "pain_scale": 5,
        "messages": [
            ("user", "Halo, sudah 3 hari saya demam naik turun, paling tinggi 38,9°C. Badan pegal semua, sendi lutut dan pergelangan ngilu. Di kompleks saya ada tetangga yang kena DBD."),
            ("ai", "Terima kasih sudah bercerita, Bu Sari. Demam 3 hari dengan nyeri otot dan sendi, ditambah ada kasus DBD di sekitar rumah, memang perlu dipantau dengan cermat.\n\n**Yang perlu saya tanyakan:**\n1. Apakah ada bintik merah di kulit, mimisan, atau gusi berdarah?\n2. Apakah ada nyeri perut hebat, muntah terus-menerus, atau sangat lemas?\n3. Berapa banyak Ibu minum dalam sehari, dan apakah buang air kecil masih lancar?\n\nSementara itu, minum cukup (sekitar 2–2,5 liter per hari bila tidak ada larangan dokter) dan gunakan parasetamol untuk demam. Hindari ibuprofen atau aspirin sampai DBD bisa disingkirkan."),
            ("user", "Tidak ada bintik merah atau mimisan. Perut tidak sakit, cuma mual sedikit. Minum sekitar 1,5 liter, pipis masih normal."),
            ("ai", "Baik, itu informasi yang menenangkan: belum ada tanda perdarahan maupun tanda bahaya. Namun hari ke-3 sampai ke-5 demam adalah masa yang perlu diwaspadai pada DBD karena demam bisa turun tetapi justru masuk fase kritis.\n\n**Saran saya:**\n- Tambah minum menjadi 2–2,5 liter per hari (air putih, oralit, jus, sup).\n- Lakukan pemeriksaan darah lengkap (Hb, hematokrit, trombosit) hari ini atau besok di puskesmas/klinik.\n- Isi skrining DBD di menu Wawancara agar perkembangannya tercatat.\n\n**Segera ke IGD bila muncul:** nyeri perut hebat, muntah terus, perdarahan (mimisan, gusi, BAB hitam), sangat lemas/gelisah, atau tangan-kaki dingin."),
            ("user", "Oke dok, besok pagi saya cek darah di klinik dekat rumah."),
            ("ai", "Bagus, Bu. Setelah hasil lab keluar, Ibu bisa memindainya di menu Pindai → Hasil Lab, lalu kita bahas bersama. Semoga lekas pulih, dan jangan ragu kembali ke sini bila ada keluhan baru."),
        ],
        "follow_up_questions": ["Apakah ada bintik merah atau perdarahan?", "Berapa suhu tertinggi hari ini?"],
    },
    {
        "key": "tensi",
        "days_ago": 29, "hour": 20,
        "chief_complaint": "Sakit kepala bagian tengkuk, tensi 152/96",
        "urgency": "yellow", "duration_days": 5, "pain_scale": 4,
        "messages": [
            ("user", "Dok, sudah 5 hari tengkuk saya berat dan pusing kalau sore. Tadi cek tensi di apotek 152/96. Ayah saya punya darah tinggi dan pernah stroke ringan."),
            ("ai", "Terima kasih, Bu Sari. Tensi 152/96 mmHg termasuk kategori **hipertensi derajat 1** bila nilainya menetap pada beberapa kali pengukuran di hari berbeda. Riwayat ayah dengan hipertensi dan stroke membuat pemantauan Ibu makin penting.\n\n**Pertanyaan penting:**\n1. Apakah ada nyeri dada, sesak, pandangan kabur mendadak, wajah mencong, atau lengan lemah sebelah? (Bila ya, segera ke IGD.)\n2. Apakah Ibu sedang hamil atau menyusui?\n3. Bagaimana pola makan asin, kopi, tidur, dan stres belakangan ini?"),
            ("user", "Tidak ada nyeri dada atau lemah. Tidak hamil. Memang lagi banyak kerjaan, tidur cuma 5 jam, dan suka makan gorengan + mie instan."),
            ("ai", "Tidak ada tanda bahaya, itu baik. Kombinasi kurang tidur, stres, dan makanan tinggi garam sering membuat tensi naik.\n\n**Rencana yang saya sarankan:**\n- **Ukur tensi di rumah** 2x sehari (pagi sebelum minum obat/kopi dan malam), duduk tenang 5 menit, 2 kali ukur selang 1 menit. Catat di menu Deteksi Dini → Log Tekanan Darah selama 7 hari.\n- **Kurangi garam** < 1 sendok teh per hari; batasi mie instan, ikan asin, kerupuk, dan saus kemasan.\n- **Tidur 7–8 jam**, jalan kaki cepat 30 menit, 5 hari per minggu.\n- **Konsultasikan ke dokter** dengan membawa catatan tensi 7 hari tersebut. Keputusan memulai obat ada di tangan dokter.\n\nSaya juga sarankan mengisi skrining hipertensi di menu Wawancara."),
            ("user", "Siap dok, mulai besok saya catat. Saya juga sudah booking konsultasi dengan dr. Laras."),
            ("ai", "Langkah yang tepat, Bu. Bawa catatan tensi dan bagikan SOAP ini ke dr. Laras saat konsultasi agar beliau melihat riwayat lengkap. Bila tensi ≥ 180/120 atau muncul nyeri dada, sesak, atau gejala stroke, langsung ke IGD."),
        ],
        "follow_up_questions": ["Berapa hasil tensi pagi ini?", "Apakah ada riwayat penyakit ginjal?"],
    },
    {
        "key": "maag",
        "days_ago": 21, "hour": 7,
        "chief_complaint": "Nyeri ulu hati dan perut kembung setelah telat makan",
        "urgency": "green", "duration_days": 2, "pain_scale": 4,
        "messages": [
            ("user", "Pagi dok, dari kemarin ulu hati perih dan kembung, mual juga. Kemarin saya telat makan siang dan minum kopi 3 gelas karena lembur."),
            ("ai", "Selamat pagi, Bu Sari. Keluhan perih ulu hati, kembung, dan mual setelah telat makan dan banyak kopi sesuai dengan **dispepsia/maag** yang kambuh, apalagi Ibu punya riwayat gastritis.\n\n**Pastikan dulu tidak ada tanda bahaya:** muntah darah atau seperti kopi, BAB hitam, berat badan turun tanpa sebab, sulit menelan, atau nyeri dada yang menjalar ke lengan/rahang. Apakah ada salah satunya?"),
            ("user", "Tidak ada semua dok. Cuma perih dan begah."),
            ("ai", "Baik, tidak ada tanda bahaya. Langkah yang bisa dilakukan:\n- Makan porsi kecil tapi sering, jangan sampai telat; hindari kopi, makanan pedas, asam, dan berlemak selama beberapa hari.\n- Jangan langsung berbaring 2–3 jam setelah makan.\n- Antasida bisa membantu meredakan gejala. Bila dokter sudah pernah meresepkan omeprazol, gunakan sesuai anjuran resep sebelumnya.\n- Hindari obat antinyeri golongan NSAID (ibuprofen, asam mefenamat) karena bisa memperparah lambung.\n\nBila keluhan tidak membaik dalam 1–2 minggu atau sering kambuh, periksakan ke dokter. Saya sarankan isi skrining dispepsia agar polanya tercatat."),
            ("user", "Terima kasih dok, saya pasang pengingat omeprazol sebelum sarapan ya."),
            ("ai", "Ide bagus, Bu. Pengingat obat bisa diatur di menu Pengingat. Semoga lekas membaik!"),
        ],
        "follow_up_questions": ["Apakah keluhan muncul saat perut kosong?", "Sudah berapa kali kambuh bulan ini?"],
    },
    {
        "key": "luka_bakar",
        "days_ago": 15, "hour": 18,
        "chief_complaint": "Luka bakar kecil di punggung tangan terkena minyak panas",
        "urgency": "green", "duration_days": 0, "pain_scale": 5,
        "messages": [
            ("user", "Dok, barusan tangan saya kecipratan minyak panas waktu goreng ikan. Merah, perih, ada lepuh kecil seukuran kuku."),
            ("ai", "Segera lakukan ini, Bu:\n1. **Aliri air sejuk mengalir** (bukan es) selama sekitar 20 menit.\n2. Lepaskan cincin atau gelang di tangan tersebut sebelum bengkak.\n3. **Jangan pecahkan lepuh**, jangan oles pasta gigi, mentega, kecap, atau minyak.\n4. Tutup longgar dengan kasa steril yang tidak lengket.\n\nLuka bakar kecil (lebih kecil dari telapak tangan) yang tidak mengenai wajah, sendi, atau kelamin biasanya bisa dirawat di rumah. Ibu bisa memotret luka di menu Pindai → Luka setelah didinginkan agar tercatat."),
            ("user", "Sudah saya aliri air 20 menit. Sudah saya foto juga di menu luka."),
            ("ai", "Bagus sekali, Bu. Hasil pindai menunjukkan luka bakar derajat 2 superfisial yang kecil. Rawat dengan:\n- Ganti balutan 1–2x sehari, bersihkan lembut dengan air bersih.\n- Parasetamol bila nyeri.\n- **Periksa ke dokter** bila muncul tanda infeksi: kemerahan meluas, bengkak, bernanah, berbau, atau demam.\n\nKarena Ibu alergi amoksisilin, sampaikan hal ini bila dokter mempertimbangkan antibiotik. Saya bisa bantu membuat pengingat perawatan luka pagi dan malam."),
        ],
        "follow_up_questions": ["Seberapa luas kemerahannya?", "Apakah status imunisasi tetanus lengkap?"],
    },
    {
        "key": "kolesterol",
        "days_ago": 2, "hour": 21,
        "chief_complaint": "Tanya hasil lab kolesterol dan pola makan sehat",
        "urgency": "green", "duration_days": None, "pain_scale": 0,
        "messages": [
            ("user", "Dok, hasil lab saya kemarin kolesterol total 228 dan LDL 148. Gula puasa 96. Bahaya tidak? Apa yang harus saya ubah dari makanan?"),
            ("ai", "Terima kasih sudah membagikan hasilnya, Bu Sari.\n\n**Arti hasil Ibu:**\n- Gula darah puasa 96 mg/dL: **normal** (< 100 mg/dL).\n- Kolesterol total 228 mg/dL dan LDL 148 mg/dL: **di atas nilai yang diharapkan**. Dengan hipertensi dan riwayat keluarga stroke, pengendalian LDL menjadi lebih penting.\n\n**Perubahan pola makan yang paling berpengaruh:**\n- Ganti gorengan dengan makanan dikukus, direbus, atau dipanggang.\n- Perbanyak serat: sayur 3 porsi dan buah 2 porsi per hari, oat, kacang-kacangan.\n- Batasi santan kental, jeroan, kulit ayam, dan daging berlemak.\n- Pilih ikan 2–3x per minggu.\n- Tetap aktif bergerak 150 menit per minggu.\n\nKeputusan perlu tidaknya obat penurun kolesterol sebaiknya dibicarakan dengan dr. Laras pada jadwal kontrol Ibu, dengan mempertimbangkan risiko kardiovaskular secara keseluruhan."),
            ("user", "Baik dok, nanti saya tanyakan juga ke dr. Laras saat kontrol."),
            ("ai", "Tepat, Bu. Ibu bisa membagikan hasil lab dan SOAP ke sesi konsultasi agar dr. Laras melihat semuanya sebelum bertemu. Semangat menjalani pola hidup sehat!"),
        ],
        "follow_up_questions": ["Berapa kali seminggu Ibu makan gorengan?", "Apakah sudah rutin olahraga?"],
    },
]

# Konsultasi pasien lain (sumber SOAP yang disimpan dokter demo).
OTHER_CONSULTATIONS = [
    {
        "key": "budi_tensi", "owner": "budi", "days_ago": 23, "hour": 10,
        "chief_complaint": "Kontrol tensi dan kolesterol, kadang kesemutan di kaki",
        "urgency": "yellow", "duration_days": 30, "pain_scale": 2,
        "messages": [
            ("user", "Dok, tensi saya di rumah rata-rata 148/92 padahal sudah minum amlodipin 10 mg. Kolesterol kemarin 245. Kadang kaki kesemutan."),
            ("ai", "Terima kasih, Pak Budi. Tensi 148/92 mmHg dengan amlodipin 10 mg menandakan target tensi belum tercapai, dan kolesterol 245 mg/dL juga di atas target. Kesemutan di kaki perlu dievaluasi, termasuk pemeriksaan gula darah. Sebaiknya kontrol ke dokter penyakit dalam membawa catatan tensi 1–2 minggu dan hasil lab terbaru agar penyesuaian obat dapat dipertimbangkan."),
        ],
    },
    {
        "key": "rina_gula", "owner": "rina", "days_ago": 12, "hour": 9,
        "chief_complaint": "Gula darah puasa 168 walau sudah minum metformin",
        "urgency": "yellow", "duration_days": 14, "pain_scale": 0,
        "messages": [
            ("user", "Dok, gula puasa saya 2 minggu ini 160-an, kemarin 168. Saya rutin metformin 2x500 mg. Sering haus dan pipis malam."),
            ("ai", "Terima kasih, Bu Rina. Gula darah puasa 168 mg/dL dengan keluhan sering haus dan buang air kecil malam menunjukkan kontrol gula belum optimal. Periksa HbA1c bila 3 bulan terakhir belum, catat gula darah di menu Log Gula Darah, dan kontrol ke dokter untuk evaluasi dosis obat serta pola makan. Segera ke IGD bila muncul muntah terus, napas cepat-dalam, atau penurunan kesadaran."),
        ],
    },
    {
        "key": "siti_gatal", "owner": "siti", "days_ago": 9, "hour": 16,
        "chief_complaint": "Gatal dan bentol-bentol di lengan setelah makan udang",
        "urgency": "green", "duration_days": 1, "pain_scale": 2,
        "messages": [
            ("user", "Dok, setelah makan udang tadi siang muncul bentol merah gatal di lengan dan leher. Tidak sesak."),
            ("ai", "Terima kasih, Bu Siti. Bentol merah gatal setelah makan udang tanpa sesak sesuai dengan urtikaria (biduran) akibat alergi makanan. Hindari udang dan seafood serupa, kompres dingin, dan antihistamin generik dapat membantu. Segera ke IGD bila bibir/lidah bengkak, sesak, suara serak, atau pusing hebat karena itu tanda anafilaksis."),
        ],
    },
]

# ─── Skrining (wawancara) pasien utama: dinilai oleh mesin skrining aplikasi ───
SCREENINGS = [
    {"key": "dengue", "module": "dengue", "days_ago": 41, "hour": 19, "answers": {
        "fever_day": 3, "fever_onset_pattern": "sudden_high", "headache_retro_orbital": "yes",
        "musculoskeletal_rash": ["myalgia_arthralgia", "nausea_anorexia"], "endemic_cluster_exposure": "yes",
        "bleeding_signs": ["none"], "who_warning_signs": ["none"], "critical_phase_warning": "no",
        "shock_signs": "no", "vulnerable_host": "no", "has_lab_hematology": "no"}},
    {"key": "hipertensi", "module": "hypertension", "days_ago": 29, "hour": 20, "answers": {
        "age_bracket": "under_40", "last_bp_reading": "stage1_140_159", "known_hypertension_meds": "no",
        "family_hypertension_cvd": "yes", "sodium_smoking_lifestyle": ["high_salt_diet", "chronic_stress_poor_sleep"],
        "metabolic_comorbidities": ["none"], "target_organ_warning_symptoms": ["none"],
        "hypertensive_emergency_signs": "no", "home_bp_monitor_access": "yes", "has_lab_metabolic": "no"}},
    {"key": "dispepsia", "module": "dyspepsia", "days_ago": 21, "hour": 7, "answers": {
        "pain_location": "epigastric", "symptom_characteristics": ["epigastric_pain_burn", "nausea_bloating"],
        "trigger_pattern": "irregular_meals_spicy", "nsaid_substance_exposure": "none",
        "dyspepsia_duration_response": "recurrent_weeks", "age_new_onset": "no", "alarm_signs_bleeding": "no",
        "pgi_alarm_signs_other": ["none"], "chest_pain_differentiation": "no",
        "sleep_quality_impact": "1_to_2_days", "has_prior_endoscopy_or_lab": "no"}},
    {"key": "sakit_kepala", "module": "tension_headache", "days_ago": 6, "hour": 22, "answers": {
        "headache_pattern": "bilateral_band", "migraine_associated_signs": ["none"],
        "headache_frequency_duration": "occasional", "analgesic_overuse_moh": "rare_under_5",
        "fatigue_triggers": "yes_lifestyle", "neck_shoulder_tightness": "yes_muscle_tight",
        "snoop10_secondary_risks": ["none"], "head_trauma_history": "no", "red_flag_neuro_signs": "no",
        "blood_pressure_check_status": "normal_or_unknown"}},
]

# ─── Hasil lab (dua panel) ─────────────────────────────────────────────────────
LABS = [
    # Panel darah saat demam (hari ke-4).
    {"key": "hb", "days_ago": 40, "test_name": "Hemoglobin", "loinc": "718-7", "value": 12.6, "unit": "g/dL", "min": 12.0, "max": 15.5, "status": "normal"},
    {"key": "ht", "days_ago": 40, "test_name": "Hematokrit", "loinc": "4544-3", "value": 38.0, "unit": "%", "min": 36.0, "max": 46.0, "status": "normal"},
    {"key": "trombosit", "days_ago": 40, "test_name": "Trombosit", "loinc": "777-3", "value": 172000, "unit": "/µL", "min": 150000, "max": 400000, "status": "normal"},
    {"key": "leukosit", "days_ago": 40, "test_name": "Leukosit", "loinc": "6690-2", "value": 3900, "unit": "/µL", "min": 4000, "max": 11000, "status": "low"},
    # Panel metabolik kontrol.
    {"key": "gdp", "days_ago": 3, "test_name": "Glukosa Darah Puasa", "loinc": "1558-6", "value": 96, "unit": "mg/dL", "min": 70, "max": 99, "status": "normal"},
    {"key": "kol_total", "days_ago": 3, "test_name": "Kolesterol Total", "loinc": "2093-3", "value": 228, "unit": "mg/dL", "min": 0, "max": 200, "status": "high"},
    {"key": "ldl", "days_ago": 3, "test_name": "Kolesterol LDL", "loinc": "13457-7", "value": 148, "unit": "mg/dL", "min": 0, "max": 130, "status": "high"},
    {"key": "hdl", "days_ago": 3, "test_name": "Kolesterol HDL", "loinc": "2085-9", "value": 52, "unit": "mg/dL", "min": 40, "max": 200, "status": "normal"},
    {"key": "tg", "days_ago": 3, "test_name": "Trigliserida", "loinc": "2571-8", "value": 142, "unit": "mg/dL", "min": 0, "max": 150, "status": "normal"},
    {"key": "kreatinin", "days_ago": 3, "test_name": "Kreatinin", "loinc": "2160-0", "value": 0.8, "unit": "mg/dL", "min": 0.5, "max": 1.1, "status": "normal"},
]

# ─── Tekanan darah rumahan: turun bertahap setelah pola hidup + amlodipin ──────
BP_LOGS = [
    # (hari_lalu, jam, sistolik, diastolik, nadi)
    (28, 6, 154, 97, 84), (28, 20, 150, 95, 82), (27, 6, 152, 96, 80), (27, 20, 148, 94, 81),
    (26, 6, 149, 95, 79), (25, 6, 151, 94, 83), (24, 6, 147, 93, 78), (23, 6, 146, 92, 80),
    (21, 6, 142, 90, 77), (19, 6, 140, 89, 76), (17, 6, 138, 88, 75), (14, 6, 136, 86, 74),
    (12, 6, 134, 86, 76), (10, 6, 133, 85, 73), (8, 6, 131, 84, 72), (6, 6, 130, 83, 74),
    (4, 6, 128, 82, 71), (2, 6, 129, 83, 72), (1, 6, 127, 81, 70),
]

# ─── Tes deteksi dini lain (nilai dalam batas validator aplikasi) ─────────────
MEASUREMENTS = [
    {"key": "hr_kamera", "days_ago": 3, "hour": 7, "instrument_id": "heart_rate_ppg", "source_type": "camera_ppg",
     "protocol_version": "ppg-1", "algorithm_version": "ppg-dart-1", "quality_status": "good",
     "result": {"bpm": 76}, "metadata": {"platform": "android", "quality_score": 0.86, "sample_count": 600}},
    {"key": "hr_manual", "days_ago": 18, "hour": 8, "instrument_id": "heart_rate_ppg", "source_type": "manual",
     "protocol_version": "manual-entry-1", "algorithm_version": "none", "quality_status": "manual",
     "result": {"bpm": 82}, "metadata": {"platform": "web"}},
    {"key": "visus", "days_ago": 10, "hour": 19, "instrument_id": "visual_acuity", "source_type": "tumbling_e_response",
     "protocol_version": "visual-acuity-staircase-2.0", "algorithm_version": "peek-1up2down-logmar-2.0", "quality_status": "indicative",
     "result": {"right_trials": 16, "right_correct": 13, "right_snellen": "6/7.5", "right_reversals": 3, "right_logmar_estimate": 0.1,
                "left_trials": 18, "left_correct": 13, "left_snellen": "6/9.5", "left_reversals": 4, "left_logmar_estimate": 0.2,
                "test_distance_mm": 2000, "uses_corrective_lens": False},
     "metadata": {"optotype": "tumbling_e", "platform": "web", "crowding_bars": True, "pixels_per_mm": 3.89,
                  "protocol_note": "Adaptive staircase 1-up 2-down; hasil indikatif non-diagnostik.", "reliability_grade": "high",
                  "display_calibration_mm": 85.6}},
    {"key": "warna", "days_ago": 10, "hour": 19, "instrument_id": "color_vision", "source_type": "color_plate_response",
     "protocol_version": "color-plates-12-2.0", "algorithm_version": "color-multiaxis-2.0", "quality_status": "indicative",
     "result": {"plates_total": 12, "plates_correct": 12, "control_passed": True}, "metadata": {"platform": "web"}},
    {"key": "dengar", "days_ago": 9, "hour": 20, "instrument_id": "hearing_screening", "source_type": "pure_tone_response",
     "protocol_version": "hughson-westlake-uncalibrated-2.0", "algorithm_version": "hw-adaptive-2.0", "quality_status": "indicative",
     "result": {"right_heard_hz": [500, 1000, 2000, 4000, 8000], "left_heard_hz": [500, 1000, 2000, 4000, 8000],
                "calibrated": False, "false_positive_rate": 0.0}, "metadata": {"platform": "android", "headphones": True}},
    {"key": "antropometri", "days_ago": 3, "hour": 7, "instrument_id": "anthropometry", "source_type": "manual",
     "protocol_version": "who-wpro-1", "algorithm_version": "kemenkes-1", "quality_status": "manual",
     "result": {"weight_kg": 63.5, "height_cm": 158.0, "bmi": 25.4, "waist_cm": 84.0}, "metadata": {"platform": "web"}},
    {"key": "gula_puasa", "days_ago": 3, "hour": 6, "instrument_id": "glucose_log", "source_type": "manual",
     "protocol_version": "perkeni-1", "algorithm_version": "perkeni-ada-1", "quality_status": "manual",
     "result": {"context": "fasting", "glucose_mg_dl": 96}, "metadata": {"platform": "web"}},
]

WOUND = {
    "days_ago": 15, "hour": 18,
    "wound_type": "Luka Bakar Derajat 2 (Partial Thickness)",
    "healing_phase": "inflammatory", "min_days": 10, "max_days": 21,
    "infection_signs": False, "tetanus_risk": False, "emergency_level": "green",
    "clinical_summary": "Luka bakar kecil akibat cipratan minyak di punggung tangan kanan, sekitar 1,5 cm dengan satu lepuh utuh. Tidak ada tanda infeksi. Perawatan rumahan dengan balutan non-lekat; evaluasi tenaga kesehatan bila muncul tanda infeksi.",
    "first_aid_steps": [
        {"step_number": 1, "title": "Dinginkan Luka Bakar dengan Aman", "instruction": "Aliri dengan air sejuk mengalir sekitar 20 menit. Jangan gunakan es.", "warning": "Luka bakar luas atau di wajah, sendi, atau kelamin perlu pertolongan segera.", "is_do_not": False},
        {"step_number": 2, "title": "Jangan Pecahkan Lepuh", "instruction": "Biarkan lepuh utuh sebagai pelindung alami. Jangan oleskan pasta gigi, mentega, atau minyak.", "warning": None, "is_do_not": True},
        {"step_number": 3, "title": "Tutup dengan Balutan Bersih", "instruction": "Tutup longgar dengan kasa steril non-lekat dan ganti 1–2 kali sehari.", "warning": None, "is_do_not": False},
        {"step_number": 4, "title": "Pantau Tanda Infeksi", "instruction": "Periksa ke dokter bila kemerahan meluas, bengkak, bernanah, berbau, atau demam.", "warning": None, "is_do_not": False},
    ],
}

SKIN = {"days_ago": 11, "hour": 13, "predicted_class": "Tahi Lalat Jinak (Nevus Melanositik)", "confidence": 0.87, "risk_level": "low"}

# ─── Pengingat obat dan perawatan ─────────────────────────────────────────────
REMINDERS = [
    {"key": "amlodipin", "title": "Amlodipin 5 mg", "type": "medication", "dosage": "1 tablet setelah sarapan",
     "times": ["07:00"], "start_days_ago": 22, "end_days_ahead": 68, "active": True, "source": "manual",
     "skipped_days_ago": [16, 9]},
    {"key": "omeprazol", "title": "Omeprazol 20 mg", "type": "medication", "dosage": "1 kapsul 30 menit sebelum sarapan",
     "times": ["06:30"], "start_days_ago": 21, "end_days_ahead": -7, "active": False, "source": "triage_chat",
     "skipped_days_ago": [18]},
    {"key": "luka", "title": "Ganti balutan luka bakar", "type": "wound_care", "dosage": "Bersihkan lembut, ganti kasa non-lekat",
     "times": ["08:00", "20:00"], "start_days_ago": 15, "end_days_ahead": -5, "active": False, "source": "manual",
     "skipped_days_ago": []},
    {"key": "vitamin", "title": "Vitamin D3 1000 IU", "type": "medication", "dosage": "1 kapsul setelah makan siang",
     "times": ["12:30"], "start_days_ago": 6, "end_days_ahead": 54, "active": True, "source": "manual",
     "skipped_days_ago": [3]},
]

# ─── SOAP: dibuat oleh use case SaveToSoap aplikasi dari sumber nyata di atas ─
SOAPS = [
    {"key": "soap_demam", "days_ago": 40, "hour": 9, "title": "Demam 3 hari — evaluasi DBD",
     "consultation": "demam", "screening": "dengue", "labs": ["hb", "ht", "trombosit", "leukosit"], "group": "Infeksi & Demam",
     "note": "Demam hari ke-4, trombosit dan hematokrit masih normal. Lanjut pantau tanda bahaya dan minum cukup."},
    {"key": "soap_tensi", "days_ago": 28, "hour": 8, "title": "Hipertensi derajat 1 — pemantauan",
     "consultation": "tensi", "screening": "hipertensi", "bp_days": [28, 27, 26, 25, 24], "group": "Tekanan Darah",
     "note": "Rerata tensi rumah minggu pertama sekitar 150/95 mmHg. Konsultasi dr. Laras dijadwalkan."},
    {"key": "soap_maag", "days_ago": 21, "hour": 8, "title": "Dispepsia kambuh",
     "consultation": "maag", "screening": "dispepsia", "group": "Pencernaan",
     "note": "Dispepsia fungsional tanpa tanda bahaya, dipicu telat makan dan kopi."},
    {"key": "soap_luka", "days_ago": 15, "hour": 19, "title": "Luka bakar minyak di tangan kanan",
     "consultation": "luka_bakar", "wound": True, "group": "Luka & Kulit",
     "note": "Luka bakar derajat 2 superfisial kecil, perawatan rumahan."},
]

# Entri lanjutan yang ditambahkan ke SOAP yang sudah ada (mode append).
SOAP_APPENDS = [
    {"target": "soap_tensi", "days_ago": 7, "hour": 21, "bp_days": [10, 8], "measurements": ["hr_manual"],
     "note": "Setelah 3 minggu amlodipin 5 mg dan diet rendah garam, tensi rumah turun ke kisaran 131–133/84–85 mmHg."},
    {"target": "soap_tensi", "days_ago": 1, "hour": 20, "bp_days": [2, 1], "labs": ["gdp", "kol_total", "ldl", "hdl", "tg", "kreatinin"],
     "measurements": ["hr_kamera", "antropometri"],
     "note": "Kontrol: tensi 127–129/81–83 mmHg. Kolesterol total dan LDL di atas target; akan dibahas dengan dr. Laras."},
]

OTHER_SOAPS = [
    {"key": "soap_budi", "owner": "budi", "consultation": "budi_tensi", "days_ago": 23, "hour": 11,
     "note": "Tensi belum terkontrol dengan amlodipin 10 mg; kolesterol 245 mg/dL. Rujuk evaluasi penyesuaian terapi."},
    {"key": "soap_rina", "owner": "rina", "consultation": "rina_gula", "days_ago": 12, "hour": 10,
     "note": "GDP 160-an dengan metformin 2x500 mg; poliuria dan polidipsia. Rencana cek HbA1c."},
    {"key": "soap_siti", "owner": "siti", "consultation": "siti_gatal", "days_ago": 9, "hour": 17,
     "note": "Urtikaria akut pasca makan udang tanpa tanda anafilaksis."},
]

# ─── Jadwal dan konsultasi dengan dokter ──────────────────────────────────────
# offset_days: negatif = lampau, positif = mendatang. hour dalam WIB.
APPOINTMENTS = [
    {"key": "sari_kontrol1", "doctor": "D", "patient": "P", "offset_days": -27, "hour": 19, "status": "completed",
     "kind": "video", "note": "Tensi 150/95 seminggu terakhir, ayah riwayat stroke. Mohon evaluasi.",
     "doctor_note": "Hipertensi derajat 1 terkonfirmasi dari catatan tensi rumah 7 hari (rerata 150/95). Tidak ada tanda kerusakan organ target. Mulai amlodipin 5 mg 1x sehari pagi, diet rendah garam (<5 g/hari), tidur 7–8 jam, aktivitas fisik 150 menit/minggu. Lanjut pantau tensi pagi. Kontrol 4 minggu dengan lab profil lipid, GDP, kreatinin.",
     "share_soap": "soap_tensi"},
    {"key": "sari_gizi", "doctor": "clara", "patient": "P", "offset_days": -13, "hour": 10, "status": "completed",
     "kind": "video", "note": "Ingin konsultasi pola makan rendah garam dan maag.",
     "doctor_note": "Edukasi diet DASH modifikasi untuk maag: porsi kecil teratur, kurangi gorengan dan santan, garam <1 sdt/hari, perbanyak sayur dan buah. Target turun BB 3 kg dalam 3 bulan."},
    {"key": "sari_kontrol2", "doctor": "D", "patient": "P", "offset_days": 2, "hour": 19, "status": "confirmed",
     "kind": "video", "note": "Kontrol 4 minggu: bawa hasil lab kolesterol dan catatan tensi.", "doctor_note": "",
     "share_soap": "soap_tensi"},
    {"key": "sari_kulit", "doctor": "hendra_dr", "patient": "P", "offset_days": 6, "hour": 15, "status": "requested",
     "kind": "video", "note": "Ingin memastikan tahi lalat di lengan kiri jinak (sudah dipindai DermaScan).", "doctor_note": ""},
    {"key": "budi_kontrol", "doctor": "D", "patient": "budi", "offset_days": -21, "hour": 9, "status": "completed",
     "kind": "in_person", "note": "Tensi belum turun dengan amlodipin 10 mg, kolesterol 245.",
     "doctor_note": "Tensi klinik 150/94. Tambah kandesartan 8 mg pagi, lanjut amlodipin 10 mg. Mulai atorvastatin 20 mg malam menggantikan simvastatin. Cek ulang profil lipid dan fungsi ginjal 6 minggu.",
     "share_soap": "soap_budi"},
    {"key": "siti_alergi", "doctor": "D", "patient": "siti", "offset_days": -8, "hour": 13, "status": "completed",
     "kind": "video", "note": "Biduran setelah makan udang.",
     "doctor_note": "Urtikaria akut alergi makanan. Cetirizin 10 mg 1x malam selama 5 hari bila gatal. Hindari udang. Edukasi tanda anafilaksis.",
     "share_soap": "soap_siti"},
    {"key": "hendra_batal", "doctor": "D", "patient": "hendra", "offset_days": -4, "hour": 16, "status": "cancelled",
     "kind": "video", "note": "Nyeri lutut saat naik tangga.", "doctor_note": ""},
    {"key": "rina_gula", "doctor": "D", "patient": "rina", "offset_days": 1, "hour": 10, "status": "confirmed",
     "kind": "video", "note": "Gula puasa 160-an walau sudah metformin.", "doctor_note": "",
     "share_soap": "soap_rina"},
    {"key": "agus_baru", "doctor": "D", "patient": "agus", "offset_days": 3, "hour": 9, "status": "requested",
     "kind": "in_person", "note": "Perut sering perih malam hari dan sering bersendawa, sudah 3 minggu.", "doctor_note": ""},
    {"key": "dewi_baru", "doctor": "D", "patient": "dewi", "offset_days": 4, "hour": 20, "status": "requested",
     "kind": "video", "note": "Hasil cek kesehatan kantor: asam urat 8,1 dan sering nyeri jempol kaki.", "doctor_note": ""},
    {"key": "putri_tolak", "doctor": "D", "patient": "putri", "offset_days": -2, "hour": 11, "status": "declined",
     "kind": "video", "note": "Konsultasi jerawat.", "doctor_note": "Mohon konsultasi ke dokter spesialis kulit (dr. Hendra) agar penanganan lebih tepat."},
]

# Slot terbuka dokter utama ke depan: (offset_days, hour, minute, kind)
OPEN_SLOTS = [
    (1, 19, 0, "video"), (1, 19, 30, "video"), (2, 9, 0, "in_person"), (2, 9, 30, "in_person"),
    (3, 19, 30, "video"), (4, 10, 0, "video"), (5, 9, 0, "in_person"), (5, 9, 30, "in_person"),
    (7, 19, 0, "video"), (7, 19, 30, "video"), (8, 13, 0, "video"), (9, 9, 0, "in_person"),
]
CLINIC_LOCATION = "Klinik BantuSehat, Jl. Dago No. 88, Bandung"

# ─── Pesan langsung (DM) ──────────────────────────────────────────────────────
# (pengirim, menit_sejak_awal, isi). Pengirim: kunci di OTHER, atau "P"/"D".
DM_THREADS = [
    {"key": "sari_laras", "a": "P", "b": "D", "requested_by": "P", "status": "active", "days_ago": 26, "unread_for": "D",
     "messages": [
         ("P", 0, "Selamat malam dr. Laras, terima kasih konsultasinya tadi. Amlodipin diminum pagi sebelum atau sesudah makan ya dok?"),
         ("D", 25, "Malam Bu Sari. Amlodipin boleh sebelum atau sesudah makan, yang penting di jam yang sama setiap pagi. Bila muncul bengkak di pergelangan kaki, kabari saya ya."),
         ("P", 30, "Baik dok, terima kasih 🙏"),
         ("P", 14 * 1440, "Dok, update tensi minggu ini pagi rata-rata 136/86. Sudah lebih baik dari sebelumnya."),
         ("D", 14 * 1440 + 90, "Bagus sekali Bu, penurunannya sesuai harapan. Pertahankan diet rendah garam dan jalan kakinya. Jangan lupa cek profil lipid dan gula puasa sebelum kontrol."),
         ("P", 23 * 1440, "Dok, hasil lab sudah keluar. Kolesterol total 228, LDL 148. Sudah saya simpan ke SOAP dan saya bagikan ke sesi kontrol kita."),
         ("D", 23 * 1440 + 40, "Terima kasih Bu, sudah saya lihat SOAP-nya. Kita bahas lengkap saat kontrol lusa, termasuk perlu tidaknya obat kolesterol."),
         ("P", 24 * 1440 + 15, "Siap dok, sampai ketemu lusa jam 19.00."),
     ]},
    {"key": "sari_nadia", "a": "P", "b": "nadia", "requested_by": "P", "status": "active", "days_ago": 38, "unread_for": None,
     "messages": [
         ("P", 0, "Dok Nadia, saya baca postingan dokter soal DBD. Trombosit saya 172 ribu hari ke-4 demam, perlu cek ulang?"),
         ("nadia", 60, "Halo Bu Sari. Trombosit 172 ribu masih normal. Bila masih demam atau masuk hari ke-5, ulangi cek darah besok untuk melihat tren trombosit dan hematokrit. Tetap minum cukup ya."),
         ("P", 75, "Baik dok, terima kasih banyak."),
     ]},
    {"key": "laras_rina", "a": "D", "b": "rina", "requested_by": "rina", "status": "active", "days_ago": 11, "unread_for": "D",
     "messages": [
         ("rina", 0, "Dok Laras, saya sudah booking jadwal. Apa perlu puasa sebelum cek HbA1c?"),
         ("D", 35, "Halo Bu Rina. HbA1c tidak perlu puasa. Kalau sekalian cek gula puasa dan profil lipid, puasa 10–12 jam ya (air putih boleh)."),
         ("rina", 50, "Baik dok. Saya juga catat gula darah tiap pagi di aplikasi."),
         ("D", 70, "Sangat membantu Bu. Bawa juga daftar obat yang diminum saat konsultasi."),
         ("rina", 10 * 1440, "Dok, gula puasa tadi pagi 158. Besok jadi konsultasi jam 10 ya."),
     ]},
    {"key": "laras_budi", "a": "D", "b": "budi", "requested_by": "D", "status": "active", "days_ago": 20, "unread_for": None,
     "messages": [
         ("D", 0, "Pak Budi, ini ringkasan dari konsultasi tadi: lanjut amlodipin 10 mg, tambah kandesartan 8 mg pagi, ganti simvastatin ke atorvastatin 20 mg malam."),
         ("budi", 120, "Terima kasih dok. Kandesartan diminum bareng amlodipin boleh?"),
         ("D", 150, "Boleh Pak, keduanya pagi. Ukur tensi 2x sehari dan kabari bila sering pusing saat berdiri."),
         ("budi", 7 * 1440, "Dok, tensi seminggu ini 132/84 rata-rata. Tidak ada pusing."),
         ("D", 7 * 1440 + 30, "Hasil yang bagus, Pak. Lanjutkan, dan jadwalkan cek lipid 6 minggu setelah mulai atorvastatin."),
     ]},
    {"key": "laras_siti", "a": "D", "b": "siti", "requested_by": "siti", "status": "active", "days_ago": 8, "unread_for": None,
     "messages": [
         ("siti", 0, "Dok, biduran saya sudah hilang setelah 2 hari minum cetirizin. Perlu tes alergi?"),
         ("D", 45, "Syukurlah Bu Siti. Tes alergi bisa dipertimbangkan bila reaksi berulang atau berat. Untuk sekarang cukup hindari udang dan baca label makanan olahan seafood."),
     ]},
    {"key": "laras_agus", "a": "D", "b": "agus", "requested_by": "agus", "status": "pending", "days_ago": 1, "unread_for": "D",
     "messages": [
         ("agus", 0, "Selamat siang dok, saya Agus. Sudah request jadwal hari Kamis. Boleh tanya dulu, perut perih tiap malam itu bahaya tidak ya?"),
     ]},
]

# ─── Komunitas: postingan baru yang relevan, ditulis anggota demo ──────────────
# author: kunci OTHER, "P", atau "D". comments: (id_lokal, parent_lokal|None, author, isi, menit_setelah_post)
COMMUNITY_POSTS = [
    {"key": "laras_tensi_rumah", "author": "D", "days_ago": 18, "hour": 19, "anonymous": False,
     "caption": "Cara mengukur tensi di rumah supaya hasilnya akurat 🩺\n\n1. Duduk tenang 5 menit, punggung bersandar, kaki menapak lantai.\n2. Jangan merokok, minum kopi, atau olahraga 30 menit sebelumnya.\n3. Manset setinggi jantung, di lengan atas tanpa baju tebal.\n4. Ukur 2 kali selang 1 menit, catat rata-ratanya.\n5. Lakukan pagi (sebelum obat) dan malam selama 7 hari sebelum kontrol.\n\nCatatan tensi rumah sering lebih bermanfaat daripada satu kali ukur di klinik. Di BantuSehat bisa dicatat lewat Log Tekanan Darah lalu dibagikan ke dokter.",
     "comments": [
         ("c1", None, "budi", "Wah pantas tensi saya beda-beda, ternyata saya ukur habis ngopi dok 😅", 40),
         ("c2", "c1", "D", "Betul Pak Budi, kafein bisa menaikkan tensi sementara. Coba ukur sebelum ngopi ya.", 75),
         ("c3", None, "P", "Sejak rutin catat 2x sehari, kelihatan banget trennya turun. Terima kasih dok!", 180),
         ("c4", None, "novi", "Kalau tensi lengan kanan dan kiri beda, pakai yang mana dok?", 300),
         ("c5", "c4", "D", "Saat pertama kali, ukur kedua lengan. Selanjutnya gunakan lengan dengan nilai lebih tinggi. Selisih >15 mmHg perlu diperiksakan.", 340),
     ]},
    {"key": "sari_cerita_garam", "author": "P", "days_ago": 9, "hour": 12, "anonymous": False,
     "caption": "Berbagi cerita: 3 minggu lalu tensi saya 152/96 dan pusing tiap sore. Setelah konsultasi, saya kurangi mie instan dan gorengan, tidur lebih teratur, jalan kaki 30 menit, dan minum obat sesuai resep dokter. Sekarang tensi pagi saya 130-an/80-an.\n\nYang paling susah ternyata mengurangi garam 😂 Tips saya: masak sendiri, pakai bawang putih, jeruk nipis, dan rempah supaya tetap enak tanpa banyak garam. Ada yang punya resep rendah garam favorit?",
     "comments": [
         ("c1", None, "clara", "Hebat Bu Sari! Coba pepes ikan dengan kemangi dan tomat, atau sup bening sayur dengan kaldu tulang buatan sendiri tanpa penyedap.", 60),
         ("c2", "c1", "P", "Siap dok, pepes ikan kemangi wajib dicoba minggu ini 😍", 95),
         ("c3", None, "dewi", "Inspiratif banget kak. Saya juga lagi berusaha kurangi gorengan.", 140),
         ("c4", None, "rizky", "Saya pakai bubuk bawang putih + lada + perasan lemon buat ayam panggang. Enak!", 260),
     ]},
    {"key": "nadia_dbd_musim_hujan", "author": "nadia", "days_ago": 35, "hour": 8, "anonymous": False,
     "caption": "Musim hujan = musim DBD. Kenali fase demam berdarah:\n\n🌡️ Hari 1–3 (fase demam): demam tinggi mendadak, nyeri otot dan belakang mata.\n⚠️ Hari 4–6 (fase kritis): demam bisa turun, justru ini saat paling berbahaya.\n✅ Hari 7+ (fase pemulihan).\n\nTanda bahaya yang wajib ke IGD: nyeri perut hebat, muntah terus-menerus, perdarahan gusi/hidung, BAB hitam, lemas sekali, tangan-kaki dingin.\n\nLakukan 3M Plus: Menguras, Menutup, Mendaur ulang + cegah gigitan nyamuk.",
     "comments": [
         ("c1", None, "P", "Ini pas banget dengan yang saya alami minggu lalu. Untung cepat cek darah.", 120),
         ("c2", None, "putri", "Dok, kalau demam sudah turun di hari ke-4 berarti aman?", 200),
         ("c3", "c2", "nadia", "Belum tentu, Bu Putri. Justru di hari 4–6 perlu waspada tanda bahaya dan tetap minum cukup.", 230),
         ("c4", None, "dedi", "Tetangga saya kemarin dirawat karena telat ke RS. Terima kasih edukasinya dok.", 400),
     ]},
    {"key": "reza_nyeri_dada", "author": "reza", "days_ago": 30, "hour": 20, "anonymous": False,
     "caption": "Nyeri dada yang TIDAK boleh ditunda:\n• Terasa ditekan/diremas > 5 menit\n• Menjalar ke lengan kiri, rahang, atau punggung\n• Disertai keringat dingin, sesak, mual\n\nSegera hubungi 119 atau ke IGD terdekat. Jangan menyetir sendiri. Pada serangan jantung, setiap menit sangat berarti untuk menyelamatkan otot jantung.",
     "comments": [
         ("c1", None, "agus", "Kalau nyeri dadanya cuma sebentar pas tarik napas dalam, itu termasuk dok?", 90),
         ("c2", "c1", "reza", "Nyeri tajam saat tarik napas lebih sering dari otot/dinding dada, tetapi tetap perlu diperiksa bila berulang atau disertai sesak.", 150),
         ("c3", None, "budi", "Saya punya hipertensi dan kolesterol, jadi makin waspada. Terima kasih dok.", 300),
     ]},
    {"key": "clara_piring_sehat", "author": "clara", "days_ago": 25, "hour": 11, "anonymous": False,
     "caption": "Isi Piringku ala Kemenkes 🍽️\n½ piring: sayur dan buah (sayur lebih banyak)\n¼ piring: makanan pokok (nasi, kentang, ubi)\n¼ piring: lauk pauk (ikan, tempe, tahu, ayam tanpa kulit)\n\nBatasi gula 4 sdm, garam 1 sdt, minyak 5 sdm per hari. Cocok untuk yang sedang mengontrol tensi, gula, dan kolesterol.",
     "comments": [
         ("c1", None, "rina", "Dok, nasi merah lebih baik untuk diabetes?", 70),
         ("c2", "c1", "clara", "Nasi merah lebih tinggi serat, tapi porsinya tetap perlu dijaga ya Bu Rina. Kuncinya porsi dan kombinasi dengan sayur.", 110),
         ("c3", None, "P", "Sudah saya terapkan seminggu ini, ternyata kenyang lebih lama.", 500),
     ]},
    {"key": "rina_diabetes_cerita", "author": "rina", "days_ago": 14, "hour": 21, "anonymous": False,
     "caption": "Teman-teman yang juga diabetes, gimana cara kalian tetap semangat cek gula tiap hari? Saya kadang capek dan malas. Gula puasa saya masih 160-an walau sudah rutin obat 😔",
     "comments": [
         ("c1", None, "D", "Bu Rina, rasa lelah itu wajar. Coba fokus pada satu kebiasaan kecil dulu, misalnya cek gula pagi 3x seminggu. Kita evaluasi bersama saat konsultasi ya.", 50),
         ("c2", "c1", "rina", "Terima kasih dok, jadi lebih tenang.", 80),
         ("c3", None, "hendra", "Saya pasang pengingat di aplikasi, jadi tidak lupa. Semangat Bu!", 160),
         ("c4", None, "novi", "Mama saya juga diabetes, beliau terbantu ikut senam prolanis di puskesmas.", 260),
     ]},
    {"key": "aulia_demam_anak", "author": "aulia", "days_ago": 22, "hour": 9, "anonymous": False,
     "caption": "Anak demam, kapan harus ke dokter? 👶\n\nSegera periksa bila:\n• Bayi < 3 bulan dengan suhu ≥ 38°C\n• Demam > 3 hari\n• Kejang, sangat rewel atau sangat lemas\n• Tidak mau minum, jarang pipis\n• Ada ruam yang tidak memudar saat ditekan\n\nKompres air hangat, beri minum cukup, dan pakaian tipis. Parasetamol sesuai berat badan anak.",
     "comments": [
         ("c1", None, "putri", "Dok, kompres air dingin boleh tidak?", 45),
         ("c2", "c1", "aulia", "Lebih dianjurkan air hangat/suam, Bu. Air dingin bisa membuat anak menggigil.", 80),
         ("c3", None, "P", "Simpan dulu, anak saya sering demam kalau musim hujan.", 210),
     ]},
    {"key": "hendra_skin_sunscreen", "author": "hendra_dr", "days_ago": 16, "hour": 13, "anonymous": False,
     "caption": "Kenali tahi lalat yang perlu diperiksa dengan ABCDE:\nA — Asimetris\nB — Batas tidak rata\nC — Warna (Color) tidak seragam\nD — Diameter > 6 mm\nE — Berubah (Evolving) ukuran, bentuk, warna, atau berdarah\n\nFitur DermaScan di BantuSehat membantu pemantauan, tetapi bukan diagnosis. Bila ada salah satu tanda di atas, periksakan ke dokter kulit.",
     "comments": [
         ("c1", None, "P", "Saya sudah pindai tahi lalat di lengan, hasilnya jinak. Tapi tetap mau konsultasi untuk memastikan.", 100),
         ("c2", "c1", "hendra_dr", "Keputusan yang tepat, Bu Sari. Foto ulang tiap 3 bulan juga membantu melihat perubahan.", 150),
         ("c3", None, "rizky", "Sunscreen tiap hari perlu juga dok buat cowok?", 240),
         ("c4", "c3", "hendra_dr", "Perlu, Mas Rizky. SPF 30+ dan oles ulang tiap 2–3 jam bila banyak di luar.", 280),
     ]},
    {"key": "fajar_antibiotik", "author": "fajar", "days_ago": 27, "hour": 16, "anonymous": False,
     "caption": "Batuk pilek tidak selalu butuh antibiotik 💊\nSebagian besar batuk pilek disebabkan virus dan sembuh sendiri dalam 7–10 hari. Antibiotik tidak membunuh virus, dan pemakaian sembarangan memicu resistensi.\n\nYang membantu: istirahat, minum hangat, madu (untuk usia > 1 tahun), dan parasetamol bila demam. Ke dokter bila sesak, demam > 3 hari, atau dahak kehijauan disertai demam tinggi.",
     "comments": [
         ("c1", None, "dedi", "Selama ini saya selalu minta antibiotik ke apotek 😬 makasih dok.", 60),
         ("c2", None, "P", "Penting juga buat yang alergi antibiotik seperti saya, jangan sembarangan minum.", 120),
         ("c3", "c2", "fajar", "Betul Bu, selalu sampaikan riwayat alergi ke dokter dan apoteker.", 160),
     ]},
    {"key": "anon_cemas", "author": "novi", "days_ago": 12, "hour": 23, "anonymous": True,
     "caption": "Akhir-akhir ini saya sering susah tidur, jantung berdebar, dan khawatir berlebihan soal kerjaan. Malu mau cerita ke keluarga. Apa ini normal?",
     "comments": [
         ("c1", None, "fajar", "Terima kasih sudah berani bercerita. Gejala seperti ini bisa terkait kecemasan dan bisa ditangani. Coba isi skrining GAD-7 di menu Wawancara, lalu konsultasikan ke dokter atau psikolog.", 40),
         ("c2", None, "dewi", "Kamu tidak sendirian. Saya dulu juga begitu, membaik setelah konseling.", 90),
         ("c3", None, "D", "Bila sampai muncul pikiran menyakiti diri, segera hubungi layanan darurat 119 atau orang terdekat. Bantuan selalu ada.", 120),
     ]},
    {"key": "laras_kolesterol", "author": "D", "days_ago": 4, "hour": 20, "anonymous": False,
     "caption": "Kolesterol tinggi sering tanpa gejala. Siapa yang sebaiknya cek profil lipid?\n• Dewasa ≥ 40 tahun secara berkala\n• Punya hipertensi, diabetes, merokok, atau obesitas\n• Ada riwayat keluarga serangan jantung/stroke usia muda\n\nTarget LDL berbeda tiap orang sesuai risiko kardiovaskular. Jangan menghentikan atau memulai obat kolesterol tanpa konsultasi dokter.",
     "comments": [
         ("c1", None, "budi", "Setelah ganti obat dan diet, semoga LDL saya turun dok.", 60),
         ("c2", "c1", "D", "Aamiin Pak, kita cek ulang 6 minggu lagi ya.", 90),
         ("c3", None, "P", "Baru cek kemarin, LDL saya 148. Siap bahas saat kontrol 🙏", 140),
     ]},
    {"key": "budi_jalan_pagi", "author": "budi", "days_ago": 6, "hour": 6, "anonymous": False,
     "caption": "Hari ke-30 jalan pagi 5.000 langkah 🚶‍♂️ Tensi rata-rata turun dari 148/92 ke 132/84 setelah obat diatur ulang dr. Laras. Konsisten itu kuncinya!",
     "comments": [
         ("c1", None, "D", "Luar biasa Pak Budi! Pertahankan 👏", 30),
         ("c2", None, "P", "Keren pak! Saya juga lagi rutin jalan sore.", 70),
         ("c3", None, "agus", "Jadi termotivasi mulai besok.", 120),
     ]},
    {"key": "siti_alergi_cerita", "author": "siti", "days_ago": 7, "hour": 19, "anonymous": False,
     "caption": "Pengalaman pertama kena biduran setelah makan udang. Untung langsung tanya Chat AI di BantuSehat dan diarahkan konsultasi. Ternyata penting tahu tanda bahaya anafilaksis: bibir bengkak, sesak, suara serak. Semoga bermanfaat!",
     "comments": [
         ("c1", None, "hendra_dr", "Terima kasih sharing-nya Bu Siti. Simpan juga daftar alergi di profil medis supaya dokter selalu tahu.", 50),
         ("c2", None, "putri", "Anak saya juga alergi seafood, harus extra hati-hati.", 110),
     ]},
    {"key": "aulia_imunisasi", "author": "aulia", "days_ago": 33, "hour": 10, "anonymous": False,
     "caption": "Imunisasi dasar lengkap melindungi anak dari penyakit berbahaya seperti campak, polio, difteri, dan pneumonia. Jadwal terlewat? Tidak perlu mengulang dari awal, cukup kejar sesuai jadwal catch-up dari dokter atau puskesmas. Bawa buku KIA saat kunjungan ya!",
     "comments": [
         ("c1", None, "novi", "Anak saya telat imunisasi MR karena sakit. Masih bisa ya dok?", 90),
         ("c2", "c1", "aulia", "Masih bisa, Bu Novi. Silakan ke posyandu/puskesmas untuk dijadwalkan.", 130),
     ]},
    {"key": "clara_air_putih", "author": "clara", "days_ago": 3, "hour": 10, "anonymous": False,
     "caption": "Mitos: minum air dingin bikin gemuk. Faktanya air putih (dingin atau tidak) tidak mengandung kalori. Yang membuat berat badan naik adalah minuman manis. Satu gelas es teh manis bisa berisi 3–4 sdm gula!",
     "comments": [
         ("c1", None, "rizky", "Aduh es teh manis tiap siang 😭", 30),
         ("c2", None, "P", "Sudah ganti ke infused water lemon, lumayan segar.", 80),
     ]},
    {"key": "hendra_nyeri_lutut", "author": "hendra", "days_ago": 5, "hour": 17, "anonymous": False,
     "caption": "Usia 50-an, lutut sering nyeri kalau naik tangga dan pagi hari kaku sebentar. Ada yang pernah? Rencana konsultasi ke dokter minggu depan.",
     "comments": [
         ("c1", None, "fajar", "Keluhan seperti ini sering terkait pengapuran sendi (osteoartritis). Menurunkan berat badan dan latihan penguatan otot paha sangat membantu. Pastikan diperiksa dokter ya, Pak.", 60),
         ("c2", None, "dedi", "Bapak saya terbantu fisioterapi, Pak.", 150),
     ]},
    {"key": "laras_maag", "author": "D", "days_ago": 11, "hour": 7, "anonymous": False,
     "caption": "Maag kambuh terus? Cek kebiasaan ini:\n❌ Telat makan, porsi besar sekaligus\n❌ Kopi berlebihan saat perut kosong\n❌ Langsung tidur setelah makan\n❌ Obat antinyeri (ibuprofen, asam mefenamat) tanpa resep\n\nWaspadai tanda bahaya: muntah darah, BAB hitam, berat badan turun, sulit menelan, usia > 50 tahun dengan keluhan baru. Segera periksa bila ada.",
     "comments": [
         ("c1", None, "agus", "Saya sering perih malam hari dok, sudah request jadwal konsultasi.", 45),
         ("c2", "c1", "D", "Baik Pak Agus, sampai bertemu di jadwal ya. Catat juga kapan keluhan muncul.", 80),
         ("c3", None, "P", "Ini saya banget, telat makan + kopi. Sekarang sudah lebih teratur.", 130),
     ]},
    {"key": "dedi_rokok", "author": "dedi", "days_ago": 19, "hour": 21, "anonymous": False,
     "caption": "Hari ke-60 berhenti merokok 🎉 Batuk pagi sudah berkurang dan napas lebih lega naik tangga. Buat yang mau berhenti: buang semua rokok, hindari pemicu (kopi + nongkrong), dan cari teman dukungan.",
     "comments": [
         ("c1", None, "reza", "Selamat Pak Dedi! Berhenti merokok adalah investasi terbaik untuk jantung dan paru.", 40),
         ("c2", None, "rizky", "Mantap pak, saya masih berjuang 💪", 110),
         ("c3", "c2", "dedi", "Pasti bisa mas, pelan-pelan!", 150),
     ]},
    {"key": "putri_asi", "author": "putri", "days_ago": 24, "hour": 14, "anonymous": False,
     "caption": "Ibu-ibu menyusui, apa tips kalian supaya ASI tetap lancar walau kerja? Saya mulai masuk kantor minggu depan dan agak cemas.",
     "comments": [
         ("c1", None, "aulia", "Perah setiap 3 jam di kantor, cukup minum, dan simpan ASIP dengan benar. Semangat, Bu Putri!", 60),
         ("c2", None, "dewi", "Cari ruang laktasi dan bawa cooler bag. Saya dulu bisa sampai anak 2 tahun.", 120),
     ]},
    {"key": "fajar_tidur", "author": "fajar", "days_ago": 8, "hour": 22, "anonymous": False,
     "caption": "Susah tidur? Coba sleep hygiene:\n• Jam tidur dan bangun sama setiap hari\n• Matikan layar 1 jam sebelum tidur\n• Hindari kafein setelah jam 2 siang\n• Kamar gelap, sejuk, dan tenang\n\nBila insomnia lebih dari 3 bulan atau sering mendengkur keras dengan napas terhenti, periksakan ke dokter.",
     "comments": [
         ("c1", None, "novi", "Matikan HP sejam sebelum tidur itu tantangan terberat 😅", 40),
         ("c2", None, "P", "Tidur saya jadi lebih nyenyak sejak tidak ngopi sore. Tensi juga ikut membaik.", 100),
     ]},
    {"key": "dewi_asam_urat", "author": "dewi", "days_ago": 2, "hour": 19, "anonymous": False,
     "caption": "Hasil cek kesehatan kantor asam urat saya 8,1. Jempol kaki kadang nyeri bengkak. Sudah request konsultasi ke dr. Laras. Ada yang punya pengalaman diet asam urat?",
     "comments": [
         ("c1", None, "clara", "Batasi jeroan, seafood tertentu, daging merah, dan minuman manis tinggi fruktosa. Perbanyak air putih. Detailnya nanti dibahas dengan dokter ya, Bu Dewi.", 45),
         ("c2", None, "D", "Sudah saya terima permintaannya Bu Dewi. Bawa hasil lab lengkap saat konsultasi.", 90),
     ]},
    {"key": "anon_hiv_tes", "author": "rizky", "days_ago": 13, "hour": 23, "anonymous": True,
     "caption": "Mau tanya, tes HIV di puskesmas itu rahasia tidak ya? Takut ketahuan orang lain.",
     "comments": [
         ("c1", None, "fajar", "Tes HIV di layanan kesehatan bersifat rahasia dan didahului konseling. Hasil hanya diberikan kepada Anda. Banyak puskesmas melayani tanpa biaya.", 30),
         ("c2", None, "nadia", "Berani tes adalah langkah hebat. Pengobatan sekarang sangat efektif bila diketahui sejak awal.", 75),
     ]},
    {"key": "reza_olahraga_jantung", "author": "reza", "days_ago": 10, "hour": 6, "anonymous": False,
     "caption": "Olahraga untuk jantung sehat tidak harus berat. Targetnya 150 menit per minggu aktivitas sedang (jalan cepat, bersepeda santai, berenang) = 30 menit × 5 hari. Masih bisa ngobrol tapi tidak bisa bernyanyi, itu intensitas sedang yang pas.",
     "comments": [
         ("c1", None, "budi", "Sudah jalan tiap pagi 30 menit dok 💪", 30),
         ("c2", None, "P", "Tes ngobrol vs nyanyi ini gampang diingat, terima kasih dok!", 90),
     ]},
    {"key": "nadia_tbc", "author": "nadia", "days_ago": 17, "hour": 15, "anonymous": False,
     "caption": "Batuk > 2 minggu? Waspadai TBC. Gejala lain: demam ringan sore/malam, keringat malam, berat badan turun, nafsu makan berkurang. TBC bisa disembuhkan dengan minum obat teratur 6 bulan, gratis di puskesmas. Jangan berhenti minum obat walau sudah merasa enakan!",
     "comments": [
         ("c1", None, "dedi", "Kakak saya sedang pengobatan bulan ke-4, sudah jauh membaik.", 120),
         ("c2", "c1", "nadia", "Semangat untuk kakaknya, Pak Dedi. Pastikan keluarga serumah juga diperiksa.", 160),
     ]},
    {"key": "agus_tanya_lambung", "author": "agus", "days_ago": 1, "hour": 13, "anonymous": False,
     "caption": "Ada yang pernah endoskopi? Takut prosedurnya sakit. Sudah 3 minggu perut perih tiap malam.",
     "comments": [
         ("c1", None, "D", "Halo Pak Agus, endoskopi biasanya dilakukan dengan obat penenang sehingga nyaman. Perlu tidaknya endoskopi akan kita nilai dulu saat konsultasi ya.", 40),
     ]},
    {"key": "sari_luka_bakar", "author": "P", "days_ago": 13, "hour": 20, "anonymous": False,
     "caption": "Pelajaran dari dapur 🔥 Minggu lalu tangan saya kecipratan minyak panas. Saya langsung aliri air mengalir 20 menit (bukan pasta gigi!), tidak memecahkan lepuh, dan tutup kasa. Fitur pindai luka di BantuSehat bantu kasih langkah perawatan dan pengingat ganti balutan. Sekarang sudah hampir sembuh tanpa infeksi.",
     "comments": [
         ("c1", None, "fajar", "Pertolongan pertama yang tepat sekali, Bu Sari 👏", 50),
         ("c2", None, "putri", "Baru tahu pasta gigi malah tidak boleh. Makasih kak!", 120),
     ]},
]

# Tambahan suka/simpan/ikuti dari akun demo utama.
PATIENT_FOLLOWS = ["D", "nadia", "clara", "reza", "hendra_dr", "fajar", "budi"]
DOCTOR_FOLLOWS = ["nadia", "reza", "clara", "fajar", "aulia", "hendra_dr"]
FOLLOWERS_OF_DOCTOR = ["budi", "rina", "siti", "agus", "dewi", "hendra", "novi", "putri", "rizky", "dedi"]
PATIENT_SAVES = ["laras_tensi_rumah", "clara_piring_sehat", "nadia_dbd_musim_hujan", "hendra_skin_sunscreen", "laras_kolesterol"]
DOCTOR_SAVES = ["reza_nyeri_dada", "clara_piring_sehat", "nadia_tbc"]
