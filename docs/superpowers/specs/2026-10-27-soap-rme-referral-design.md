# Spesifikasi Desain: Fitur 6 — Auto-Generated Lembar RME & SOAP Permenkes No. 24/2022, Interactive Preview & Generator Surat Rujukan Medis PDF

**Tanggal:** 27 Oktober 2026  
**Status:** In Review (Awaiting User Sign-off)  
**Standar Arsitektur:** Clean Architecture & Ponytail Architecture (Fat Use Cases, Thin Controllers <40 baris, Pure Python Domain)  
**Kepatuhan Regulasi:** Permenkes RI No. 24 Tahun 2022 tentang Rekam Medis Elektronik (RME), UU Kesehatan RI No. 17/2023, UU PDP No. 27/2022, dan KMK No. HK.01.07/MENKES/1186/2022  
**Platform Target:** Backend FastAPI, Web Interactive Preview Modal, & Mobile Client (Flutter Android / PDF Export)  

---

## 1. Ringkasan Eksekutif & Nilai Tambah

**Fitur 6 (Auto-Generated RME & SOAP Document Generator)** adalah pilar sintesis klinis tertinggi di MediCore AI / Healty. Fitur ini menyatukan seluruh jejak digital dari 5 fitur sebelumnya:
1. **Chatbot Klinis:** Keluhan utama, anamnesis, riwayat penyakit, dan triase red-flag.
2. **LabScan:** Hasil kuantitatif tes darah LOINC, rentang rujukan, dan penanda panic values.
3. **DermaScan:** Klasifikasi lesi kulit 7-kelas HAM10000, skor morfologi ABCDE, dan visualisasi XAI Grad-CAM.
4. **WoundScan:** Tipe luka, derajat luka bakar, fase penyembuhan, infeksi pus, dan risiko tetanus.
5. **Radar Faskes:** Rumah sakit/Puskesmas rujukan terdekat, IGD 24 Jam, dan panduan obat BPOM.

### Kebijakan Interaksi Pengguna:
Sesuai arahan spesifik pengguna: **Sistem TIDAK langsung menghasilkan berkas PDF kaku secara otomatis**, melainkan:
1. **Tahap 1: Interactive Preview Modal (`/api/v1/soap/preview`)**  
   Menampilkan pratinjau digital interaktif berformat **SOAP (Subjective, Objective, Assessment, Plan)** yang dapat diperiksa, divalidasi, dan ditinjau ulang oleh pasien atau dokter.
2. **Tahap 2: Ekspor PDF & Surat Rujukan Resmi (`/api/v1/soap/export`)**  
   Setelah pratinjau disetujui, sistem menerbitkan **Lembar Rujukan Medis Resmi** ber-Kop Surat Faskes, tabel rekapitulasi klinis, stempel digital, tanda tangan elektronik, serta **QR Code Verifikasi Integritas SHA-256** berstandar **Permenkes No. 24/2022**.

---

## 2. Struktur Data SOAP Medis Standar Nasional

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│              LEMBAR REKAM MEDIS ELEKTRONIK (RME) - FORMAT S.O.A.P               │
├─────────────────────────────────────────────────────────────────────────────────┤
│ [S] SUBJECTIVE (Anamnesis Pasien)                                               │
│  - Keluhan Utama (Chief Complaint): "Nyeri perut kanan bawah dan demam 3 hari"   │
│  - Riwayat Penyakit Sekarang (HPI): Onset akut, mual (+), muntah (+)             │
│  - Riwayat Penyakit Dahulu & Komorbid: Hipertensi, Diabetes Mellitus Tipe 2     │
│  - Riwayat Alergi Obat: Alergi Penisilin / Amoxicillin                           │
├─────────────────────────────────────────────────────────────────────────────────┤
│ [O] OBJECTIVE (Hasil Pemeriksaan Fisik & Diagnostik Terukur)                    │
│  - Hasil Tes Darah LabScan (LOINC):                                             │
│    • Leukosit: 14.500 /uL [HIGH / Panic] (LOINC: 6690-2)                        │
│    • Hemoglobin: 13.8 g/dL [NORMAL] (LOINC: 718-7)                              │
│    • Trombosit: 210.000 /uL [NORMAL] (LOINC: 777-3)                             │
│  - Pemeriksaan Kulit DermaScan:                                                 │
│    • Temuan: Lesi Nevi Pigmentasi, Risiko Rendah, ABCDE: Simetris, Border Rata  │
│  - Pemeriksaan Luka WoundScan:                                                  │
│    • Temuan: Pola luka sayat; fase pemulihan belum dinilai; status infeksi/tetanus tidak ditetapkan dari foto │
├─────────────────────────────────────────────────────────────────────────────────┤
│ [A] ASSESSMENT (Sintesis Klinis & Diagnosis Banding ICD-10)                     │
│  - Diagnosis Kerja Utama: Appendicitis Akut Suspek (ICD-10: K35.80)             │
│  - Diagnosis Banding: Gastroenteritis Akut (ICD-10: A09)                        │
│  - Tingkat Kegawatan Triase: KUNING / MODERATE (Prioritas Faskes <2 Jam)        │
│  - Rujukan Pedoman: KMK No. HK.01.07/MENKES/1186/2022 Hal. 142                  │
├─────────────────────────────────────────────────────────────────────────────────┤
│ [P] PLAN (Rencana Tata Laksana, Terapi Obat BPOM & Rujukan Faskes)              │
│  - Farmakoterapi BPOM:                                                          │
│    • Parasetamol 500 mg 3x1 tablet (Obat Bebas - Boleh beli daring / apotek)    │
│    • Larangan Amoxicillin mandiri (Wajib resep & evaluasi bedah dokter)         │
│  - Tindakan Non-Farmakologi: Puasakan makan padat, kompres suhu ruang            │
│  - Faskes Rujukan Terdekat (Radar GPS):                                         │
│    • RSUD Tarakan Jakarta (IGD 24 Jam) - 1.8 km (Estimasi 6 menit berkendara)   │
│    • Tautan Rute Navigasi: Google Maps Live Navigation                          │
│    • Tombol Darurat: Call IGD (021-3503003)                                     │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Fitur Keamanan, QR Code Verifikasi & Kepatuhan UU PDP

1. **Integritas Dokumen dengan Hash SHA-256:**
   - Seluruh teks isi dokumen SOAP dihitung nilai hash kriptografisnya (`sha256(patient_id + timestamp + soap_content)`).
   - Nilai hash dicantumkan pada footer dokumen untuk mencegah pemalsuan resume medis.
2. **QR Code Verifikasi Resmi:**
   - QR Code memuat tautan verifikasi keaslian dokumen medis:
     `https://healty.id/verify-rme?id={soap_id}&hash={sha256_hash_first_16}`
   - Ketika dipindai oleh dokter di Puskesmas/RS menggunakan HP, akan terbuka halaman konfirmasi resmi bahwa dokumen diterbitkan oleh sistem terdaftar Kemenkes.
3. **Penyembunyian Data Sensitif (Privacy-Preserving Display):**
   - NIK dan Nomor Telepon disamarkan secara otomatis di pratinjau publik (*masking* cth: `317101******0005`).

---

## 4. Arsitektur Komponen Perangkat Lunak (Clean Architecture & Ponytail)

```
backend/app/
├── domain/
│   ├── entities/
│   │   └── soap_record.py                      # SubjectiveData, ObjectiveData, AssessmentData, PlanData, SoapMedicalRecord
│   └── repositories/
│       └── base_soap_repository.py              # Interface penyusunan SOAP & persistensi
├── application/
│   ├── dtos/
│   │   └── soap_dtos.py                        # GenerateSoapInput, SoapPreviewDTO, ExportSoapPdfInput, ExportSoapPdfOutput
│   └── use_cases/
│       ├── generate_soap_preview.py            # Fat Use Case: Kompilasi Multimoda -> Sintesis SOAP -> Hash SHA-256 -> Preview DTO
│       └── render_soap_document.py             # Fat Use Case: Render Dokumen HTML/PDF Berkop Medis & QR Code
├── infrastructure/
│   ├── document/
│   │   └── medical_document_renderer.py        # Template Engine Dokumen Cetak Resep & Rujukan Medis
│   └── database/
│       └── supabase_soap_repository.py         # Mengambil data lintas tabel (profiles, consultations, lab, skin, wound)
└── presentation/
    ├── api/v1/schemas/
    │   └── soap_schemas.py                     # Pydantic v2 schemas untuk request/response pratinjau & ekspor
    └── api/v1/routers/
        └── soap_router.py                      # Thin Controller (<40 baris)
```

### Thin Controller Contract (`soap_router.py` < 40 baris):
1. `POST /api/v1/soap/preview`: Mengembalikan JSON pratinjau lengkap SOAP untuk ditampilkan di UI.
2. `POST /api/v1/soap/export`: Menerima konfirmasi dan mengembalikan payload HTML cetak atau dokumen PDF siap unduh.

---

## 5. Rencana Pengujian Terotomasi (Comprehensive Test Suite)

1. **Unit Test SOAP Compilation:** Memastikan sintesis data dari 5 modul berhasil masuk ke blok S, O, A, dan P secara tepat.
2. **Unit Test Integritas Kriptografis:** Memverifikasi hash SHA-256 dan generator URL QR Code berjalan deterministik.
3. **Unit Test Document Renderer:** Memastikan generator dokumen menghasilkan HTML/PDF berkop medis dengan tabel nilai lab dan instruksi rujukan.
4. **Integration Test Live FastAPI Endpoint:** Menguji request `POST /api/v1/soap/preview` dan `POST /api/v1/soap/export` berstatus HTTP 200 dengan validasi schema Pydantic.
