# 03 — Backend FastAPI & Multi-Model Engine (M2–M5, P0)

Dokumen ini mengatur arsitektur server FastAPI, orkestrasi multi-model (On-Device TFLite, Server Vision, Multimodal LLM Gemini, Local Fallback), sistem triage Red Flag deterministik, ekstraksi lab, analisis foto luka, dan kompilasi rekam medis SOAP.

---

## A. Fondasi & Multi-Model Adapter Framework
- [ ] **T3.1** Struktur modular: `backend/app/{api/v1, core, models, services, adapters, data}`.
  - Skema Pydantic v2 untuk seluruh request/response dengan validasi tipe ketat.
  - Konfigurasi terpusat via `core/config.py` (membaca `.env` tanpa hardcode).
  - Endpoint kesehatan sistem: `GET /health` (cek koneksi DB Supabase, latency AI Provider).
- [ ] **T3.2** Arsitektur `ModelRegistry` & `VisionModelAdapter` (Plug-in Model Hub):
  - Sistem modular agar pengembang dapat mengganti/memasukkan berbagai model tanpa merombak API:
    ```python
    class VisionModelAdapter(ABC):
        @abstractmethod
        async def predict(self, image_bytes: bytes) -> Dict[str, Any]:
            pass

    class SkinLesionTFLiteAdapter(VisionModelAdapter): ... # 7-Class HAM10000
    class WoundAssessmentGeminiAdapter(VisionModelAdapter): ... # Wound healing & P3K
    class LocalOllamaAdapter(VisionModelAdapter): ... # Fallback saat offline
    ```
- [ ] **T3.3** Keamanan & Autentikasi:
  - Verifikasi token JWT Supabase (`core/security.py`) pada setiap rute privat.
  - Rate limiting per IP dan user (mencegah DoS / pembobolan kuota Gemini).
  - CORS terbatas pada domain Web client resmi.

---

## B. Wawancara Klinis & Triage Engine (`/api/v1/triage`)
- [ ] **T3.4** Red-Flag Engine Deterministik (Aturan Darurat Pre-LLM):
  - Berjalan **sebelum** LLM dipanggil untuk mendeteksi kegawatdaruratan (nyeri dada tembus punggung, penurunan kesadaran, sesak napas berat, perdarahan hebat, stroke FAST).
  - Jika terpicu: langsung mengembalikan status `EMERGENCY_RED_FLAG`, nomor ambulans 119, dan instruksi penanganan darurat. LLM dilarang menimpa respons ini.
- [ ] **T3.5** Anamnesis Bertahap (Multi-Turn Clinical Interview):
  - Alur percakapan terpandu: Onset (kapan mulai) -> Lokasi -> Karakteristik -> Keparahan (skala 1-10) -> Faktor peringan/pemberat -> Gejala penyerta.
  - Batasan: maksimal 1–2 pertanyaan per giliran agar pasien tidak kebingungan.
- [ ] **T3.6** Pipeline RAG Berbasis Sitasi Transparan:
  - Query gejala di-embed (`text-embedding-004`) -> dipanggilkan RPC `match_medical_guidelines` di Supabase.
  - Prompt LLM dikunci dengan *system instruction*: dilarang memberikan diagnosis pasti (gunakan istilah *diferensial diagnosis* atau *kemungkinan kondisi klinis*).
  - Format output JSON wajib melampirkan metadata sitasi: `[source_title, source_chapter, page_number]`.
- [ ] **T3.7** Fallback "Tidak Cukup Bukti": Jika kemiripan cosinus RAG < 0.65, AI secara jujur menjawab belum memiliki rujukan yang memadai dan menganjurkan periksa langsung ke dokter FKTP.

---

## C. Analisis Foto Medis & Estimasi Sembuh (`/api/v1/vision`)
- [ ] **T3.8** Quality Gate Citra Medis:
  - Pemeriksaan resolusi minimum (≥ 224x224), deteksi keburaman (*Laplacian blur variance*), dan intensitas pencahayaan sebelum citra diproses.
  - Jika tidak memenuhi standar: tolak dengan instruksi jelas ("Foto terlalu gelap/buram, silakan ambil ulang dengan pencahayaan cukup").
- [ ] **T3.9** Endpoint Foto Luka & Estimasi Sembuh (`POST /api/v1/vision/wound`):
  - Menerima foto luka (sayat, lecet, bakar ringan, luka jahit, ulkus).
  - Mengembalikan analisis terstruktur:
    1. *Jenis Luka:* Sayat superficial, luka lecet (abrasi), luka bakar derajat 1, dsb.
    2. *Fase Penyembuhan Saat Ini:* Fase Inflamasi (kemerahan/bengkak), Fase Proliferasi (pembentukan jaringan granulasi merah), atau Fase Maturasi/Epitelisasi.
    3. *Estimasi Durasi Sembuh:* Perkiraan rentang hari penyembuhan (misal: "3–7 hari dengan perawatan steril").
    4. *Panduan P3K & Perawatan:* Langkah pembersihan (larutan saline steril/air mengalir), antiseptik tanpa alkohol perih, penutupan kassa steril.
    5. *Peringatan Infeksi / Red Flag Luka:* Deteksi nanah (pus), bau tidak sedap, demam sistemik, atau pembengkakan yang meluas (indikasi segera ke Puskesmas/RS).
- [ ] **T3.10** Endpoint Skrining Lesi Kulit (`POST /api/v1/vision/skin`):
  - Klasifikasi 7 kategori lesi ISIC/HAM10000: *Melanocytic Nevi, Melanoma, Benign Keratosis, Basal Cell Carcinoma, Actinic Keratosis, Vascular Lesions, Dermatofibroma*.
  - Generator Grad-CAM Heatmap opsional: menghasilkan peta panas area atensi model untuk explainability.
  - Penafian wajib: *Alat bantu skrining awal, bukan pengganti biopsi histopatologi dokter spesialis dermatologi.*

---

## D. Ekstraksi Dokumen Lab Darah (`/api/v1/lab`)
- [ ] **T3.11** Parsing Teks Hasil Lab (dari OCR Mobile/Web):
  - Menerima teks hasil foto kertas tes darah lengkap.
  - Regex parser deterministik untuk mengekstrak parameter darah: Hemoglobin (Hb), Leukosit (WBC), Trombosit (PLT), Hematokrit (Ht), Eritrosit, Gula Darah Sewaktu/Puasa.
- [ ] **T3.12** Normalisasi & Mapping LOINC:
  - Menyamakan berbagai variasi penulisan ("HGB", "Hb", "Hemoglobin") ke kode standar LOINC.
  - Prioritaskan rentang rujukan yang tercetak pada lembar kertas lab pasien; gunakan kamus default Kemenkes hanya jika kertas tidak mencantumkan nilai normal.
- [ ] **T3.13** Penandaan Kategori: Rendah, Normal, Tinggi, atau Kritis (Panic Values yang memicu Red Flag).

---

## E. Kompilasi Terpadu & Rekam Medis SOAP (`/api/v1/report`)
- [ ] **T3.14** Endpoint Kompilasi Rekomendasi Terpadu (`POST /api/v1/report/consolidate`):
  - Menggabungkan temuan Wawancara Chatbot + Hasil Lab + Analisis Kulit/Luka.
  - Menghasilkan rekomendasi obat BPOM (obat bebas dengan link beli online resmi, obat keras sebagai draf resep dokter).
  - Menampilkan daftar Faskes (Puskesmas / Rumah Sakit / Apotek) terdekat.
- [ ] **T3.15** Generator Dokumen SOAP Standar FKTP:
  - **S (Subjective):** Keluhan utama, riwayat penyakit sekarang, riwayat alergi.
  - **O (Objective):** Nilai abnormal lab darah terekstrak + temuan visual lesi/luka.
  - **A (Assessment):** Diferensial diagnosis ICD-10 dengan sitasi resmi KMK 1186/2022.
  - **P (Plan):** Tatalaksana mandiri, hidrasi, jadwal kontrol, draf obat untuk dokter Puskesmas.
  - DoD: Unit test lolos untuk 20 variasi kasus sintetis; dokumentasi Swagger UI (`/docs`) interaktif dan rapi.
