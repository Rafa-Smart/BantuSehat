# docs/ — Indeks & Panduan Kerja MediCore AI

Dokumen ini adalah pusat kendali dan rencana kerja teknis untuk pengembangan **MediCore AI** (Platform Layanan Kesehatan Terpadu untuk Traspac Competition 2027).

**Blueprint Arsitektur:** [../README.md](../README.md)  
**Design System Master & Glassmorphism:** [design/components.html](design/components.html)  
**Paritas fitur web ↔ Flutter (sumber kebenaran):** [FEATURE-PARITY.md](FEATURE-PARITY.md)  
**Cek paritas otomatis:** `python3 scripts/check-parity.py`  
**Target Pengembang:** Solo Developer (SMK) | **Durasi Pengerjaan:** ~68 Hari (Scope Freeze: 17 Des 2026)

---

## 1. Daftar Fase & Roadmap Pengerjaan

| # | Dokumen Spesifikasi | Fokus & Modul Utama | Target | Prioritas |
|---|---|---|:---:|:---:|
| 00 | [00-roadmap.md](tasks/00-roadmap.md) | Timeline 9,7 minggu, aturan scope freeze, mitigasi risiko | - | P0 |
| 01 | [01-verification-setup.md](tasks/01-verification-setup.md) | Verifikasi lisensi dataset, kuota Gemini, aturan Traspac | M1 | P0 |
| 02 | [02-database-rag.md](tasks/02-database-rag.md) | Supabase pgvector, skema DB, ingest ratusan/ribuan dokumen RAG | M1–M2 | P0 |
| 03 | [03-backend-fastapi.md](tasks/03-backend-fastapi.md) | FastAPI, Multi-Model Hub, Triage Red Flag, Foto Luka, SOAP | M2–M5 | P0 |
| 04 | [04-mobile-flutter.md](tasks/04-mobile-flutter.md) | Flutter, On-Device TFLite, OCR ML Kit, Glassmorphism 1:1 | M3–M7 | P0 |
| 05 | [05-web-react.md](tasks/05-web-react.md) | Web React Vite, dashboard upload & pengujian juri | M6–M8 | P1 |
| 06 | [06-pharmacy-maps.md](tasks/06-pharmacy-maps.md) | Rekomendasi Obat BPOM, link online/offline, radar Faskes/RS/Apotek | M6–M8 | P1 |
| 07 | [07-safety-security-eval.md](tasks/07-safety-security-eval.md) | Kepatuhan UU PDP & UU 17/2023, anti-halusinasi, uji adversarial | M2–M9 | P0 |
| 08 | [08-demo-submission.md](tasks/08-demo-submission.md) | Video presentasi, pitch deck, GitHub release, APK demo | M9–M10 | P0 |
| 09 | [09-sample-scans-and-datasets.md](tasks/09-sample-scans-and-datasets.md) | Dataset sampel foto medis riil (kanker, luka, lab), alur scan, galeri demo juri | M1–M4 | P0 |

---

## 2. Cakupan Fitur Utama (The Complete Healthcare Loop)

1. **Wawancara Klinis & Chatbot AI RAG**:
   - Anamnesis bertahap (onset, lokasi, durasi, keparahan, gejala penyerta).
   - *Red Flag Engine* deterministik: mendeteksi kegawatdaruratan sebelum LLM dan langsung menghubungkan ke ambulans 119.
   - Mengambil referensi dari ratusan/ribuan chunk resmi: **KMK No. HK.01.07/MENKES/1186/2022** (Panduan Praktik Klinis Dokter di FKTP) dengan sitasi transparan (nama dokumen, bab, halaman asli).
2. **Scan Dokumen Medis (OCR Hasil Lab)**:
   - Pemindaian kertas tes darah lengkap on-device via ML Kit (offline).
   - Ekstraksi dan normalisasi LOINC otomatis (Hb, Leukosit, Trombosit, Gula Darah).
   - Tabel review interaktif yang dapat dikoreksi langsung oleh pasien.
3. **Analisis Foto Medis Multimodal (Vision AI)**:
   - **Foto Luka & Estimasi Sembuh (Wound Assessment):** Deteksi jenis luka (sayat, lecet, bakar ringan), penentuan fase penyembuhan (inflamasi, proliferasi, maturasi), estimasi rentang hari sembuh, panduan langkah P3K mandiri, dan deteksi tanda bahaya infeksi (nanah/bau).
   - **Skrining Lesi Kulit (DermaScan):** Analisis gambar berbantuan Gemini di backend dengan anotasi kotak perkiraan fokus. Bukan inferensi TFLite offline atau Grad-CAM; akurasi model belum tervalidasi klinis independen.
4. **Sistem Farmasi, Apotek & Faskes Terdekat**:
   - Pemisahan tegas regulasi BPOM:
     * *Obat Bebas (Hijau):* Aturan pakai aman + tautan beli online resmi (K24Klik, GoApotik, Halodoc).
     * *Obat Keras (Merah K):* Pembelian online dikunci permanen; dicantumkan sebagai draf resep untuk dokter FKTP.
   - Radar Faskes GPS (OpenStreetMap & Google Maps): Pencarian otomatis dalam radius 500m – 5km untuk Apotek, Klinik Pratama, Puskesmas, dan Rumah Sakit/IGD dengan tombol rute langsung.
5. **Multi-Model Orchestration (Plug-in Model Hub)**:
   - Arsitektur antarmuka `VisionModelAdapter` yang memungkinkan penukaran/penambahan model dengan mudah (On-Device TFLite, Cloud Gemini Flash, dan Local Fallback).
6. **Dokumen Rekam Medis Standar SOAP**:
   - Kompilasi otomatis seluruh temuan menjadi lembar rekam medis standar (Subjective, Objective, Assessment, Plan) yang siap diekspor ke PDF untuk ditunjukkan kepada dokter Puskesmas.

---

## 3. Aturan Pelaksanaan & Quality Gate
1. **P0 Selesai Terlebih Dahulu:** Modul P0 (Backend, Mobile, Database, Safety) harus berfungsi penuh sebelum menyentuh modul P1 (Web/Peta lanjutan).
2. **Kepatuhan Hukum:** Mengacu pada **UU Kesehatan No. 17/2023** (aplikasi berposisi sebagai asisten edukasi/pra-konsultasi tanpa diagnosis definitif) dan **UU PDP No. 27/2022** (enkripsi data kesehatan sensitif & hak penghapusan akun).
3. **Traceability:** Setiap klaim akurasi wajib tercatat dalam laporan pengujian `docs/eval/REPORT.md`.
