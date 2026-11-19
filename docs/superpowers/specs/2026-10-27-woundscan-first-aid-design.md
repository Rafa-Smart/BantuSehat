# Spesifikasi Desain: Fitur 4 — WoundScan (Analisis Foto Luka Bakar, Luka Sayat, Deteksi Infeksi & Panduan Pertolongan Pertama Kemenkes RI)

**Tanggal:** 27 Oktober 2026  
**Status:** Validated & Approved  
**Standar Arsitektur:** Clean Architecture & Ponytail Architecture (Fat Use Cases, Thin Controllers <40 baris, Pure Python Domain)  
**Kepatuhan Regulasi:** UU Perlindungan Data Pribadi (UU PDP No. 27/2022) & UU Kesehatan No. 17/2023  
**Standar Medis:** Pedoman pertolongan luka bakar WHO/Kemenkes dan penilaian profilaksis tetanus berdasarkan kondisi luka serta riwayat imunisasi. Detail terbaru: [WoundScan safety sources](../../woundscan-safety-sources.md).

---

## 1. Ringkasan Eksekutif & Ruang Lingkup Klinis

**WoundScan** adalah sistem analisis visual terotomasi untuk mengidentifikasi klasifikasi luka akut dan kronis, menentukan derajat keparahan, mengestimasi fase penyembuhan, mendeteksi tanda-tanda infeksi bakteri sekunder, memberikan peringatan kedaruratan tetanus, serta menghasilkan panduan pertolongan pertama (*first aid*) berbasis bukti medis yang membasmi mitos-mitos berbahaya di masyarakat Indonesia (seperti pemakaian pasta gigi, mentega, kecap, atau kopi bubuk pada luka bakar).

---

## 2. Perkiraan Pola Visual Luka

### A. Klasifikasi Jenis Luka
1. **Luka Bakar (*Burns*):**
   - **Derajat/pola 1–3:** Model hanya mengusulkan pola yang tampak; foto tidak menetapkan kedalaman, luas, diagnosis, atau keputusan triase final. Luka berat/luas perlu penilaian langsung.
2. **Luka Sayat (*Incisional / Cut*):**
   - Tepi lurus yang tampak seperti luka sayat; foto tidak menentukan kebutuhan jahitan.
3. **Luka Robek (*Laceration*):**
   - Tepi compang-camping yang tampak seperti luka robek; perlu pemeriksaan bila dalam atau perdarahan tidak berhenti.
4. **Luka Tusuk (*Puncture*):**
   - Luka tusuk atau luka kotor memicu anjuran penilaian tenaga kesehatan; aplikasi tidak menetapkan kebutuhan vaksin/imunoglobulin atau batas waktu dari foto.
5. **Pola luka kronis/ulkus:** Foto tidak dapat menetapkan diabetes atau penyebab luka; perlu penilaian riwayat dan pemeriksaan tenaga kesehatan.

### B. Fase penyembuhan dan waktu pemulihan

WoundScan tidak mengeluarkan fase penyembuhan atau rentang hari pemulihan dari satu foto. Kolom historis di database bersifat nullable dan dikosongkan melalui `migration_wound_healing_estimates_unknown.sql`, karena nilai model sebelumnya belum divalidasi.

---

## 3. Deteksi Tanda Infeksi (*Infection Signs*) & Risiko Tetanus

1. **Infection Signs Flag (`infection_signs: bool`):**
   - Terdeteksi cairan eksudat purulen (pus/nanah kuning kehijauan).
   - Eritema meluas >2 cm dari batas lesi luka.
   - Bengkak hebat (*calor, rubor, dolor, tumor*) disertai bau tidak sedap.
2. **Tetanus Alert Flag (`tetanus_risk: bool`):**
   - Dipicu jika luka berjenis tusuk (*puncture*), luka akibat benda logam berkarat, atau luka terkontaminasi tanah/kotoran hewan.
   - Menjelaskan bahwa tenaga kesehatan menentukan kebutuhan vaksin atau imunoglobulin dari kondisi luka dan riwayat imunisasi.

---

## 4. Modul Pertolongan Pertama (*First Aid*) & Edukasi Anti-Mitos Kemenkes

Sistem menghasilkan array instruksi JSONB `first_aid_steps`:
- **Langkah 1: Penghentian Perdarahan (Hemostasis)** — Tekan langsung dengan kassa steril.
- **Langkah 2: Pembersihan Luka (Irigasi)** — Guyur air mengalir bersih atau cairan infus fisiologis (NaCl 0.9%). Larangan penggunaan alkohol langsung di dasar luka terbuka.
- **Langkah 3: Pendinginan Luka Bakar** — Aliri air suhu ruang selama 15–20 menit. Hindari es batu karena memicu vasokonstriksi iskemia jaringan.
- **Langkah 4: Penutupan Luka & Balutan** — Kassa steril lembap (*moist dressing*).
- **Langkah 5: Anti-Mitos Rakyat (DO NOTS)** — Larangan keras mengoleskan pasta gigi, mentega, minyak goreng, tepung, kecap, atau serbuk kopi.
- **Langkah 6: Kriteria Rujukan Kedaruratan Medis (Red Flags)** — Tanda kapan pasien wajib segera ke IGD.

---

## 5. Arsitektur Komponen Perangkat Lunak (Ponytail Standard)

```
backend/app/
├── domain/
│   ├── entities/
│   │   └── wound_record.py                    # WoundHealingPhase, FirstAidStep, WoundScanRecord, WoundAnalysisResult
│   └── repositories/
│       ├── base_wound_repository.py           # Interface persistensi public.wound_records
│       └── base_wound_classifier_gateway.py   # Interface inferensi vision untuk luka
├── application/
│   ├── dtos/
│   │   └── wound_dtos.py                      # WoundScanInput & WoundScanOutput
│   └── use_cases/
│       └── analyze_wound.py                   # Fat Use Case (Quality Gate -> Vision -> First Aid -> RAG -> DB)
├── infrastructure/
│   ├── standards/
│   │   └── wound_taxonomy.py                  # Kamus jenis luka, fase penyembuhan, dan protokol First Aid Kemenkes
│   ├── vision/
│   │   └── gemini_wound_classifier.py         # Google Gemini Multimodal Vision Gateway + Mock Fallback
│   └── database/
│       └── supabase_wound_repository.py       # Implementasi SupabaseClient untuk public.wound_records
└── presentation/
    ├── api/v1/schemas/
    │   └── wound_schemas.py                   # Pydantic v2 schemas
    └── api/v1/routers/
        └── wound_router.py                    # Thin Controller (<40 lines)
```

---

## 6. Dataset Sampel Pengujian (`data/sample_woundscan/`)

5 berkas gambar sampel representatif dan file `manifest.json`:
1. `sample_burn_degree1.jpg` (Luka Bakar Derajat 1 - Superficial)
2. `sample_burn_degree2.jpg` (Luka Bakar Derajat 2 - Bula / Blister)
3. `sample_burn_degree3.jpg` (Luka Bakar Derajat 3 - Full Thickness / Eschar)
4. `sample_cut_superficial.jpg` (Luka Sayat Bersih)
5. `sample_infected_wound.jpg` (Luka Bernanah / Pus / Infeksi Bakteri)

---

## 7. RAG Kemenkes: Pengetahuan Manajemen Luka

Akan di-seed ke tabel `public.medical_knowledge` (Vektor 768-D Supabase):
- Panduan Tata Laksana Luka Bakar Akut Kemenkes RI.
- Alur penilaian luka kotor/tusuk dan riwayat imunisasi oleh tenaga kesehatan; tanpa resep profilaksis otomatis.
- Prinsip *Moist Wound Healing* dan Perawatan Luka Modern.
- Mitos dan Fakta Penanganan Luka Bakar di Masyarakat Indonesia.
