# 📊 MediCore AI — Task Progress & Milestone Tracker
> **Status Pelaksanaan Proyek (Live Tracker)**  
> **Standar Arsitektur:** 100% Clean Architecture & Ponytail Architecture ([docs/CODING_STANDARDS.md](CODING_STANDARDS.md))  
> **Target:** Traspac Competition 2027 (Solo Developer / ~68 Hari)

---

## 📌 Ringkasan Status Keseluruhan

| Metrik | Status |
| :--- | :--- |
| **Fase Berjalan** | **Fase 01 & 02: Fondasi, Database, & Provenance Data** |
| **Status Database** | ✅ **100% LIVE** (Supabase pgvector HNSW + RLS UU PDP) |
| **Status AI Provider** | ✅ **100% VALID** (Google AI Studio Gemini 2.0/2.5 Flash) |
| **Kepatuhan Arsitektur**| ✅ **Strict Clean Architecture & Ponytail Enforced** |
| **Target Scope Freeze** | **17 Desember 2026** |

---

## 🗺️ Roadmap & Checklist Tugas Terperinci

---

### FASE 01: Verifikasi Riset, Kredensial & Tooling (M1, P0)
*Fokus: Memastikan fondasi hukum, lisensi, akun, dan lingkungan kerja lokal siap.*

- [x] **T1.0 — Inisialisasi Git Repo & Aturan Keamanan:**
  - *Detail:* Setup Git monorepo, konfigurasi `.gitignore` ketat (mencegah kebocoran `.env`, private key, dan model besar), branch `main`.
  - *Layer:* Project Root
- [x] **T1.1 — Pembuatan Master Coding Standards:**
  - *Detail:* Dokumentasi panduan Clean Architecture 100% no-excuse & Ponytail di [docs/CODING_STANDARDS.md](CODING_STANDARDS.md) dan [docs/superpowers/specs/](superpowers/specs/).
  - *Layer:* Cross-Layer Governance
- [x] **T1.2 — Setup Akun Supabase Cloud & Google AI Studio:**
  - *Detail:* Registrasi Supabase PostgreSQL (`qiykgqushzfmkhxjzqbb`), perolehan URL, anon key, service_role key, serta Gemini API Key.
  - *Layer:* Infrastructure / Auth
- [x] **T1.3 — Verifikasi Tooling & Environment Lokal:**
  - *Detail:* Terverifikasi Python 3.14, Node.js v26, dan Flutter SDK di PC lokal.
  - *Layer:* Tooling
- [x] **T1.4 — Skrip Uji Konektivitas Otomatis (`scripts/verify_connections.py`):**
  - *Detail:* Menguji REST API Supabase dan endpoint Gemini tanpa library pihak ketiga (Pure Python).
  - *Layer:* Infrastructure / Automation

---

### FASE 02: Database Skema, Provenance Data & RAG (M1–M2, P0)
*Fokus: Struktur data PostgreSQL pgvector, seeding katalog obat resmi berlisensi, dan ingest KMK 1186.*

- [x] **T2.1 — Implementasi Skema PostgreSQL Supabase (`scripts/setup_supabase_db.sql`):**
  - *Detail:* 8 tabel inti (`profiles`, `consultations`, `consultation_messages`, `lab_records`, `skin_records`, `wound_records`, `medicines`, `medical_knowledge`), 5 Custom Enums, dan Stored Procedure `match_medical_guidelines`.
  - *Layer:* Infrastructure / Database
- [x] **T2.2 — Indeks Kinerja Tinggi ("Secepat Kilat" <10ms):**
  - *Detail:* Indeks HNSW (`vector_cosine_ops`, `m=16`, `ef_construction=64`), GIN Trigram untuk pencarian obat/penyakit, dan Composite B-Tree di FK.
  - *Layer:* Infrastructure / Performance
- [x] **T2.3 — Keamanan Row Level Security (RLS) & UU PDP No. 27/2022:**
  - *Detail:* Isolasi data rekam medis per user, signed URL 60 detik untuk foto scan luka/kulit, dan bucket privat `medical-scans`.
  - *Layer:* Infrastructure / Security
- [x] **T2.4 — Sumber & Seeding Katalog Obat Resmi BPOM & Fornas Kemenkes:**
  - *Detail:* Menyusun dataset 45+ obat esensial primer Indonesia lengkap dengan klasifikasi resmi BPOM (Bebas, Terbatas, Keras), merk dagang terdaftar, indikasi klinis Fornas, dosis standar, dan tautan e-pharmacy resmi. Full-Text Search (FTS) & Trigger aktif.
  - *Layer:* Infrastructure / Seed Data
  - *File Selesai:* `data/seed_medicines.json` & `scripts/seed_medicines.py` & `scripts/migration_medicines_hybrid_search.sql`
- [x] **T2.5 — Ingest Korpus RAG KMK 1186, PNPK Kemenkes, BPOM PIONAS, WHO & MedlinePlus:**
  - *Detail:* 67 chunk pengetahuan klinis mendalam (Faskes Primer KMK 1186, Pedoman Spesialistik PNPK, Monografi Farmakologi Obat BPOM, Panduan WHO, dan Ensiklopedia NIH MedlinePlus) dengan sitasi bab & halaman resmi + vektor embedding 768 dimensi Gemini di Supabase pgvector.
  - *Layer:* Infrastructure / AI Knowledge
  - *File Selesai:* `data/seed_medical_knowledge.json`, `data/seed_multisource_medical_knowledge.json`, `data/seed_extended_medical_knowledge.json`, skrip seeding, dan migrasi SQL hybrid search.

---

### FASE 03: Backend FastAPI & Multi-Model Engine (M2–M5, P0)
*Fokus: Server API performa tinggi, Clean Architecture 4-Layer, Red-Flag Triage Engine, Normalisasi Lab LOINC.*

- [x] **T3.1 — Kerangka Backend Clean Architecture (`backend/`):**
  - *Detail:* Struktur 4 lapis (Domain, Application, Infrastructure, Presentation), Thin Controllers (<40 baris), Fat Use Cases, Pure standard library.
  - *Layer:* Clean Architecture Foundation
- [x] **T3.2 — Red-Flag Emergency Triage Engine (Pre-LLM):**
  - *Detail:* Deteksi kondisi gawat darurat vital (nyeri dada menjalar, sesak napas berat, perdarahan masif, kejang) secara deterministik mengarahkan langsung ke Ambulans 119 sebelum LLM.
  - *Layer:* Application / Use Case
- [x] **T3.3 — Wawancara Klinis RAG Berbasis Sitasi Transparan:**
  - *Detail:* Endpoint `POST /api/v1/triage/chat` terintegrasi dengan RPC Supabase `match_medical_guidelines` + Gemini Flash dengan sitasi transparan `[KMK 1186/2022, Bab ..., Hal. ...]`.
  - *Layer:* Application & Infrastructure
- [x] **T3.4 — Normalisasi Hasil Lab Darah & Fuzzy Matching LOINC (LabScan):**
  - *Detail:* Arsitektur Two-Tier Edge-to-Backend Hybrid. Ekstraksi dokumen (PDF/DOCX/Excel) lokal via Microsoft MarkItDown tanpa token waste, pemetaan 17 tes darah kamus LOINC Kemenkes RI, evaluasi nilai normal/low/high/panic. Diintegrasikan langsung dengan Semantic RAG 11 chunk Pedoman Interpretasi Data Klinik (PIDK) Kemenkes RI & KMK 1186, interpretasi ringkas Gemini Flash (<200 token) dengan sitasi resmi hyperlink, serta 4 berkas sampel lab uji demo di `data/sample_scans/`.
  - *Layer:* Infrastructure, Application & Presentation
- [x] **T3.5 — Skrining Kanker & Lesi Kulit AI dengan Explainable AI Grad-CAM (DermaScan):**
  - *Detail:* Sistem penapisan awal 7-kelas HAM10000/ISIC (Melanoma, BCC, AKIEC, Nevi, Benign Keratosis, Dermatofibroma, Vascular). Dilengkapi Image Quality Gatekeeper, sanitasi EXIF privasi (UU PDP No. 27/2022), formula scoring morfologi ABCDE resmi PERDOSKI/Kemenkes, dan generator visualisasi Explainable AI (Grad-CAM) ringan berbasis Jet Colormap (<50ms via Pillow murni tanpa GPU). Terintegrasi dengan 5 chunk RAG PNPK Kanker Kulit Kemenkes RI di Supabase `public.medical_knowledge`, persistensi ke `public.skin_records`, stempel legal disclaimer UU Kesehatan No. 17/2023, serta 5 dataset sampel uji klinis di `data/sample_dermascan/`.
  - *Layer:* Infrastructure, Domain, Application & Presentation
- [x] **T3.6 — Analisis Foto Luka & Panduan Pertolongan Pertama Medis (WoundScan):**
  - *Detail:* Klasifikasi 8 tipe luka klinis (Luka Bakar Derajat 1-3, luka sayat dangkal vs dalam, luka tusuk, ulkus kaki diabetikum, dan luka terinfeksi). Dilengkapi estimasi 3 fase penyembuhan (inflamasi, proliferasi, maturasi), deteksi tanda infeksi bakteri sekunder (pus/nanah kuning kehijauan), alarm risiko tetanus (ATS/TT <24 jam), serta langkah first aid terstruktur dan edukasi anti-mitos Kemenkes (melarang pasta gigi, mentega, kecap, es batu). Terintegrasi dengan 5 chunk RAG PNPK Luka Bakar Kemenkes RI di Supabase `public.medical_knowledge`, persistensi ke `public.wound_records`, stempel legal disclaimer UU Kesehatan No. 17/2023, serta 5 dataset sampel uji klinis di `data/sample_woundscan/`.
  - *Layer:* Infrastructure, Domain, Application & Presentation

- [x] **T3.7 — Kompilasi Dokumen Rekam Medis Standar SOAP (Permenkes No. 24/2022) & Surat Rujukan:**
  - *Detail:* Sintesis terpadu seluruh temuan multimoda (Chatbot keluhan utama, LabScan nilai LOINC, DermaScan ABCDE, WoundScan tanda infeksi/tetanus, dan Radar faskes rujukan) ke format S-O-A-P. Dilengkapi pratinjau interaktif dua tahap (Interactive Preview -> Cetak/Ekspor Dokumen), sanitasi privasi NIK (UU PDP No. 27/2022), QR Code verifikasi integritas, stempel digital hash kriptografis SHA-256, template cetak berkop faskes resmi, dan disclaimer hukum UU Kesehatan No. 17/2023. Teruji dengan 4 unit & integration tests (28/28 tests lulus).
  - *Layer:* Domain, Application, Infrastructure (Document Renderer) & Presentation (Thin Controller <40 baris)


---

### FASE 04: Mobile Client Flutter On-Device AI (M3–M7, P0)
*Fokus: Aplikasi Android, On-Device TFLite (<100ms), ML Kit OCR Offline, Glassmorphism Medis 1:1.*

- [x] **T4.1 — Setup Flutter Clean Architecture & Glassmorphic Design Token:**
  - *Detail:* Implementasi arsitektur Clean Architecture & Ponytail di `mobile/` dengan Master Design System 100% presisi sesuai `docs/design/components.html` dan `docs/design/design.jpg`: Double-Bezel nested architecture (`FrostedGlassCard` dengan outer shell + inner core `BackdropFilter(blur: 24.0)`), Island CTA Button-in-Button (`ButtonInButton`), Bento Grid micro-press (`BentoTile`), Floating Frosted Glass Bottom Dock (`FloatingNavDock`), typografi Plus Jakarta Sans, haptic tactile feedback (`HapticFeedback.lightImpact()`), dan `BouncingScrollPhysics` di seluruh layar.
  - *Layer:* Mobile Core & Presentation
- [x] **T4.2 — Integrasi Kamera Fisik & Galeri HP:**
  - *Detail:* Pemindaian manual via Kamera Fisik (`image_picker`), Galeri Foto HP biasa, dan pemilih berkas PDF/Dokumen Laboratorium (`file_picker`) tanpa tombol mock demo gallery (sesuai instruksi ketat user).
  - *Layer:* Mobile Presentation & Data
- [x] **T4.3 — Skrining Kanker Kulit DermaScan & Explainable AI (XAI):**
  - *Detail:* Deteksi lesi kulit 7-kelas HAM10000, penilaian klinis 5 kriteria ABCDE, dan komponen interaktif `XaiComparisonSlider` untuk perbandingan langsung citra asli lesi dengan Grad-CAM saliency heatmap.
  - *Layer:* Mobile Core Widgets & Presentation
- [x] **T4.4 — Radar Faskes Terdekat & E-Farmasi BPOM:**
  - *Detail:* Integrasi live ke backend OpenStreetMap Overpass & katalog faskes: pendeteksian GPS koordinat, kartu sorotan IGD 24 Jam, tombol deep-link Google Maps rute instan, telepon langsung `tel:`, dan katalog obat BPOM dengan filter resep dokter.
  - *Layer:* Mobile Data & Presentation
- [x] **T4.5 — Lembar RME S-O-A-P (Permenkes No. 24/2022) & Cetak Surat Rujukan:**
  - *Detail:* Kartu interaktif S-O-A-P, stempel integritas kriptografis SHA-256 anti-manipulasi data, serta ekspor dokumen surat rujukan medis berstandar hukum (HTML). Teruji otomatis dengan `flutter test` dan `flutter analyze` (0 error, 0 warning).
  - *Layer:* Mobile State, Presentation & Testing

---

### FASE 05: Sistem Farmasi & Radar Faskes GPS (M6–M8, P1)
*Fokus: Deep-link e-pharmacy resmi, kunci obat keras, navigasi OpenStreetMap & Google Maps.*

- [x] **T5.1 — Modul Panduan Farmasi BPOM & E-Pharmacy Deep Links:**
  - *Detail:* Tautan pembelian daring resmi untuk Obat Bebas (Hijau) & Bebas Terbatas (Biru) langsung ke platform PSEF berizin (K24Klik & GoApotik). Penguncian total dan pemblokiran mandiri secara hukum untuk Obat Keras (Merah / Golongan G / Resep / Antibiotik / ATS) dengan label peringatan keras serta pengalihan navigasi ke faskes terdekat.
  - *Layer:* Domain, Application & Infrastructure
- [x] **T5.2 — Radar Faskes Terdekat (GPS & Spatial Hybrid Engine):**
  - *Detail:* Mesin spasial hybrid cerdas menggabungkan basis data terverifikasi Supabase (`public.healthcare_facilities`), katalog master faskes & apotek resmi Indonesia, dan query live OpenStreetMap Overpass API (`amenity=pharmacy|hospital|clinic`). Menggunakan kalkulasi presisi Pure Python Haversine Formula untuk jarak lurus (meter/km), estimasi durasi berkendara, pendeteksian IGD 24 Jam terdekat, rute navigasi instan Google Maps bebas kuota, panggilan darurat `tel:`, serta forward geocoder Nominatim untuk pencarian manual nama kota/kecamatan (dukungan penuh Web & Android/Flutter). Dilengkapi 5 unit & integration tests (24/24 tests lulus).
  - *Layer:* Infrastructure, Domain, Application & Presentation (Thin Controller <40 baris)


---

### FASE 06: Evaluasi, Pitching & Demo Submission (M9–M10, P0)
*Fokus: Pengujian akurasi, uji adversarial anti-halusinasi, video demo 1st place strategy.*

- [ ] **T6.1 — Laporan Evaluasi Terbuka (`docs/eval/REPORT.md`):**
  - *Detail:* Pengukuran nyata latensi, Hit@k RAG, dan akurasi OCR lab.
  - *Layer:* Evaluation
- [ ] **T6.2 — Video Pitching & Demo Skenario Juara 1 (2,5 Menit):**
  - *Detail:* Perekaman demo offline-first on-device di smartphone nyata.
  - *Layer:* Submission

---
*File ini akan diperbarui secara otomatis setiap kali sebuah task selesai dikerjakan.*
