# 📋 Spesifikasi & Rencana Implementasi: Ekspansi Korpus RAG Multi-Sumber Medis

> **Fitur:** Chatbot Klinis Multi-Otoritas & Provenance Tautan Resmi  
> **Target:** Traspac Competition 2027 (Kategori Web/Mobile)  
> **Standar Arsitektur:** 100% Clean Architecture & Ponytail Architecture  
> **Branch Kerja:** `feature/multi-source-rag-expansion`

---

## 1. Latar Belakang & Tujuan

Saat ini korpus RAG MediCore AI telah memiliki 37 chunk pengetahuan klinis primer berbasis KMK No. HK.01.07/MENKES/1186/2022. Untuk membuat AI benar-benar pintar, berwawasan mendalam, dan mampu menjawab berbagai kasus kompleks (penyakit kronis rujukan, monografi farmakologi BPOM, interaksi obat berbahaya, hingga standar kesehatan global), sistem akan diperluas dengan **arsitektur multi-sumber resmi (multi-authority provenance)**.

Setiap jawaban AI diwajibkan menyertakan **sitasi resmi berupa tautan aktif (clickable markdown link)** yang mengarah ke portal Kemenkes, BPOM, WHO, atau NIH MedlinePlus.

---

## 2. Matriks Sumber Data & Taksonomi Otoritas

| Otoritas Sumber | Tipe Dokumen | Topik & Cakupan Data | Format Tautan Sitasi Resmi |
| :--- | :--- | :--- | :--- |
| **Kemenkes RI (KMK 1186/2022)** | Regulasi Faskes Primer | 144 Penyakit Primer, Triase Red Flags, Tata Laksana FKTP | `[KMK 1186/2022: Bab X, Hal. Y](https://jdih.kemkes.go.id/peraturan/detail/kmk-1186-2022-panduan-praktik-klinis-dokter-fktp)` |
| **Kemenkes RI (PNPK)** | Pedoman Spesialistik Rujukan | Penyakit Kronis/Rujukan: Stroke Akut, Tuberkulosis Paru & MDR, Gagal Jantung, Kanker Payudara, Penyakit Ginjal Kronik | `[PNPK Kemenkes RI: Bab X](https://yankes.kemkes.go.id)` |
| **BPOM RI (PIONAS)** | Monografi Obat Nasional | Dosis resmi, Kontraindikasi, Kategori Kehamilan FDA (A/B/C/D/X), Interaksi Obat Berbahaya, Efek Samping | `[PIONAS BPOM: Monografi Obat](https://pionas.pom.go.id)` |
| **Kemenkes (Fornas / KFA)** | Formularium & Apotek Resmi | Restriksi penggunaan obat faskes, kode KFA resmi, status peresepan | `[SATUSEHAT KFA](https://satusehat.kemkes.go.id/kfa)` |
| **WHO Guidelines** | Standar Kesehatan Global | Eliminasi Malaria ACT, Manajemen Terpadu Balita Sakit (MTBS/IMCI), Kolera, Trombositopenia Tropis | `[WHO Guidelines](https://www.who.int/publications)` |
| **NIH MedlinePlus (Public Domain)** | Ensiklopedia Medis Komprehensif | Gangguan Tiroid, Autoimun, Kesehatan Mental, Fatty Liver (NASH), Prosedur Diagnosis | `[NIH MedlinePlus](https://medlineplus.gov)` |

---

## 3. Rencana Eksekusi Langkah Demi Langkah (Step-by-Step Tasks)

### Task 1: Penyusunan Dataset Multi-Sumber (`data/seed_multisource_medical_knowledge.json`)
- Menyusun korpus terstruktur meliputi:
  - 10+ Monografi obat resmi BPOM (Parasetamol, Ibuprofen, Asam Mefenamat, Amoksisilin, Ciprofloxacin, Metformin, Amlodipin, Kaptopril, Omeprazole, Salbutamol) dengan fokus pada interaksi obat & peringatan kehamilan.
  - 8+ Panduan Penyakit Spesialistik PNPK Kemenkes (Stroke Akut protokol FAST, TB MDR, Gagal Jantung Kongestif, Penyakit Ginjal Kronik stadium 1-5).
  - 6+ Standar Terapi WHO & Panduan MedlinePlus NIH (Hepatitis B/C, Gangguan Tiroid, Depresi & Ansietas, Terapi Rehidrasi Global).
- Setiap chunk memuat field: `disease_name`, `icd_10_code`, `topic_category`, `content_chunk`, `source_title`, `source_chapter`, `page_number`, `source_url`, `authority`.

### Task 2: Skrip Seeding Otomatis Multi-Sumber (`scripts/seed_multisource_knowledge.py`)
- Membaca dataset baru.
- Menghitung SHA-256 `content_hash` untuk memastikan idempoten (anti-duplikasi).
- Menghasilkan vektor embedding 768 dimensi via Gemini `gemini-embedding-001` dengan `outputDimensionality: 768`.
- Mengunggah batch data ke tabel Supabase `medical_knowledge`.
- Verifikasi hasil penyimpanan di Supabase.

### Task 3: Pembaruan Layanan AI & Prompt Sitasi Hyperlink
- Memperbarui `GeminiClinicalService` (`backend/app/infrastructure/ai/gemini_clinical_service.py`):
  - Sistem prompt diperkaya agar memahami multi-otoritas (Kemenkes, BPOM, WHO, MedlinePlus).
  - Memformat setiap rujukan langsung menjadi clickable markdown link: `[Nama Sumber: Bab ..., Hal. ...](URL)`.
  - Mempertegas deteksi interaksi obat berbahaya dan peringatan kehamilan.

### Task 4: Pembaruan Router & Endpoint FastAPI
- Memperbarui `backend/app/presentation/api/v1/routers/triage_router.py`:
  - Endpoint `GET /api/v1/triage/guidelines/sources` memuat seluruh 6 otoritas lengkap.
  - Endpoint `POST /api/v1/triage/chat` mengembalikan sitasi dengan metadata otoritas (`authority`) dan URL aktif.

### Task 5: Pengujian Unit & Verifikasi End-to-End
- Menjalankan `backend/tests/run_tests.py` dengan penambahan test cases:
  - Uji pencarian monografi obat BPOM (interaksi obat & kategori kehamilan).
  - Uji jawaban klinis ber-hyperlink resmi.
  - Uji non-duplikasi data di Supabase.

---

## 4. Kriteria Keberhasilan (Definition of Done)
1. Seluruh data baru ter-seed di Supabase `medical_knowledge` dengan status HTTP 201 dan vektor 768 dimensi.
2. Pengujian RPC `match_medical_guidelines` berhasil mengembalikan data dari berbagai otoritas (Kemenkes, BPOM, WHO, MedlinePlus).
3. Chatbot FastAPI menghasilkan jawaban yang memuat link rujukan markdown yang valid.
4. Seluruh unit test lulus 100% tanpa error dalam waktu < 0.1 detik.
5. Perubahan di-commit ke branch `feature/multi-source-rag-expansion` dan di-push ke GitHub.
