# 📋 Spesifikasi & Rencana Implementasi: Fitur 2 LabScan (Two-Tier Hybrid OCR & LOINC Kemenkes)

> **Fitur:** LabScan — Normalisasi Hasil Laboratorium Darah & Kode LOINC Kemenkes RI  
> **Arsitektur:** Two-Tier Edge-to-Backend Hybrid (Microsoft MarkItDown + Deterministik LOINC Matcher + Minimal-Token AI)  
> **Standar Arsitektur:** 100% Clean Architecture & Ponytail Architecture (<40 lines controllers, pure Python first)  
> **Branch Kerja:** `feature/labscan-two-tier-ocr`

---

## 1. Latar Belakang & Filosofi Desain

Masyarakat awam seringkali bingung membaca kertas hasil laboratorium darah (Puskesmas, Prodia, Kimia Farma, Pramita). Mengirim gambar resolusi tinggi atau PDF mentah langsung ke LLM Multimodal sangat tidak efisien (boros token, latensi 3–8 detik, dan berisiko salah membaca angka vital).

**Filosofi Two-Tier Hybrid:**
1. **Tier 1 (Local Preprocessing & Normalization):**
   - Berkas PDF/DOCX/XLSX: Dikonversi secara lokal menjadi Markdown terstruktur menggunakan **Microsoft MarkItDown** (`markitdown`).
   - Teks dari Gambar/Foto HP: Diekstrak di aplikasi mobile via **Google ML Kit Text Recognition** (0 token, 0 biaya, <100ms) atau lokal OCR di server.
   - Deterministik Parser: Teks hasil ekstraksi dicocokkan ke **Kamus Standar LOINC Kemenkes RI** menggunakan ekspresi reguler (*regex*) dan pemetaan numerik pasti.
   - Status evaluasi matematis: `normal`, `low`, `high`, atau `panic` (nilai kritis darurat).
2. **Tier 2 (Minimal-Token Clinical Explanation):**
   - AI (Gemini Flash) **HANYA** menerima ringkasan nilai abnormal yang sudah terstruktur (<200 token), bukan gambar/PDF utuh.
   - AI menghasilkan penjelasan bahasa awam yang ramah, rekomendasi nutrisi/gaya hidup, serta tanda bahaya rujukan dokter.
3. **Audit Trail & Persistensi:**
   - Seluruh nilai tersimpan di tabel `public.lab_records` Supabase.

---

## 2. Struktur Modul & Clean Architecture

```
backend/app/
├── domain/
│   ├── entities/
│   │   └── lab_record.py               # LabValueStatus, LabTestItem, LabAnalysisResult
│   └── repositories/
│       └── base_lab_repository.py      # Pure Python repository contract
├── application/
│   ├── dtos/
│   │   └── lab_dtos.py                 # Pure dataclass DTOs
│   └── use_cases/
│       └── normalize_lab_report.py     # Fat Use Case (Parse -> LOINC Match -> Status -> Gemini Mini-Token -> DB)
├── infrastructure/
│   ├── ocr/
│   │   └── document_extractor.py       # Wrapper Microsoft MarkItDown CLI & Text Line Parser
│   ├── standards/
│   │   └── loinc_kemenkes_dictionary.py# Master data LOINC, rentang rujukan pria/wanita, nilai kritis (Panic)
│   └── database/
│       └── supabase_lab_repository.py  # Implementasi BaseLabRepository via SupabaseClient
└── presentation/
    ├── api/v1/schemas/
    │   └── lab_schemas.py              # Pydantic v2 schemas
    └── api/v1/routers/
        └── lab_router.py               # Thin Controllers (<40 lines)
```

---

## 3. Rencana Eksekusi Langkah Demi Langkah (Step-by-Step Tasks)

### Task 1: Domain Entities & Repository Contract
- Buat `backend/app/domain/entities/lab_record.py`
- Buat `backend/app/domain/repositories/base_lab_repository.py`

### Task 2: Kamus Standar LOINC & Nilai Rujukan Kemenkes RI
- Buat `backend/app/infrastructure/standards/loinc_kemenkes_dictionary.py`
  - 17 parameter tes rutin: Hb, Leukosit, Trombosit, Hematokrit, Eritrosit, GDP, GDS, HbA1c, Kolesterol Total, LDL, HDL, Trigliserida, Asam Urat, Ureum, Kreatinin, SGOT, SGPT.
  - Memuat kode LOINC resmi, unit baku, rentang rujukan normal pria vs wanita, dan batas nilai kritis (*panic values*).

### Task 3: Infrastructure — Document Extractor (MarkItDown) & Supabase Lab Repository
- Buat `backend/app/infrastructure/ocr/document_extractor.py` memanggil `markitdown` CLI dan parser regex tabular.
- Buat `backend/app/infrastructure/database/supabase_lab_repository.py` menyimpan batch records ke tabel `lab_records`.

### Task 4: Application — DTOs & NormalizeLabReportUseCase (Fat Use Case)
- Buat `backend/app/application/dtos/lab_dtos.py`
- Buat `backend/app/application/use_cases/normalize_lab_report.py`
  - Ekstraksi teks (MarkItDown jika input berkas, atau raw text jika dari ML Kit mobile).
  - Normalisasi nilai lab dan penentuan status ('low', 'normal', 'high', 'panic').
  - Panggilan AI hemat token (Gemini Flash) hanya bila ada nilai abnormal.

### Task 5: Presentation — Schemas, Router, & Dependency Injection
- Buat `backend/app/presentation/api/v1/schemas/lab_schemas.py`
- Buat `backend/app/presentation/api/v1/routers/lab_router.py` (Thin controllers <40 lines)
- Daftarkan `lab_router` di `backend/app/main.py` dan wire dependencies di `backend/app/presentation/dependencies.py`.

### Task 6: Unit Testing & Verifikasi End-to-End
- Update `backend/tests/run_tests.py` dengan pengujian:
  - Uji ekstraksi nilai normal, tinggi, dan kritis (*panic value* trombosit < 20.000).
  - Uji konversi MarkItDown pada dokumen lab.
  - Uji isolasi data lab ke Supabase.

---

## 4. Kriteria Keberhasilan (Definition of Done)
1. MarkItDown berhasil mengekstrak teks dari berkas lab lokal.
2. Parser LOINC mengenali parameter tes darah utama secara deterministik 100%.
3. Nilai kritis (*panic value*) memicu peringatan darurat medis secara otomatis.
4. Konsumsi token ke Gemini terpangkas >90% karena hanya mengirim ringkasan abnormal.
5. Seluruh unit tests lulus tanpa error.
6. Kode ter-commit dan ter-push ke branch `feature/labscan-two-tier-ocr`.
