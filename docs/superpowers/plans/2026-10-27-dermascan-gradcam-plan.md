# 📋 Rencana Implementasi: Fitur 3 DermaScan (Skrining Kanker & Lesi Kulit AI dengan Explainable AI Grad-CAM)

> **Fitur:** DermaScan — Skrining Kanker Kulit AI, Kriteria ABCDE, & Explainable AI Grad-CAM  
> **Arsitektur:** Clean Architecture & Ponytail Architecture (Fat Use Case, Thin Controller <40 lines, Pure Python Domain)  
> **Kepatuhan:** UU Perlindungan Data Pribadi (UU PDP No. 27/2022) & UU Kesehatan No. 17/2023  
> **Standar Medis:** PERDOSKI, Taksonomi 7-Kelas HAM10000 / ISIC, dan Panduan Praktik Klinis Kemenkes RI  
> **Branch Kerja:** `feature/dermascan-gradcam-xai`  

---

## 1. Komponen & Struktur Modul Baru

```
backend/app/
├── domain/
│   ├── entities/
│   │   └── skin_record.py                    # LesionRiskLevel, ABCDEAssessment, GradCAMResult, SkinScanRecord
│   └── repositories/
│       ├── base_skin_repository.py           # Kontrak persistensi Supabase public.skin_records
│       └── base_skin_classifier_gateway.py   # Kontrak inferensi vision & koordinat lesi
├── application/
│   ├── dtos/
│   │   └── skin_dtos.py                      # Data Transfer Objects untuk input & output
│   └── use_cases/
│       └── analyze_skin_lesion.py            # Fat Use Case (Quality Gate -> Vision -> ABCDE -> Grad-CAM -> RAG -> DB)
├── infrastructure/
│   ├── standards/
│   │   └── dermascan_taxonomy.py             # Kamus 7-Kelas HAM10000 & Formula Skoring ABCDE PERDOSKI
│   ├── vision/
│   │   ├── heatmap_generator.py              # Generator Grad-CAM Jet colormap murni Pillow (<50ms, 0 GPU)
│   │   └── gemini_skin_classifier.py         # Google Gemini Vision Gateway + Mock Fallback
│   └── database/
│       └── supabase_skin_repository.py       # Implementasi BaseSkinRepository via SupabaseClient
└── presentation/
    ├── api/v1/schemas/
    │   └── skin_schemas.py                   # Pydantic v2 schemas untuk request & response
    └── api/v1/routers/
        └── skin_router.py                    # Thin Controller (<40 lines)
```

---

## 2. Rencana Tahapan Eksekusi (TDD: Red-Green-Refactor)

### Task 1: Domain Entities & Repository Interfaces
- **Target:** `backend/app/domain/entities/skin_record.py`, `backend/app/domain/repositories/base_skin_repository.py`, `backend/app/domain/repositories/base_skin_classifier_gateway.py`
- **Tujuan:** Mendefinisikan model domain murni (zero-dependency) untuk lesi kulit, risiko, ABCDE, dan Grad-CAM.

### Task 2: Master Taksonomi HAM10000 & Rule-Based ABCDE Evaluator
- **Target:** `backend/app/infrastructure/standards/dermascan_taxonomy.py`
- **Tujuan:** Kamus patologis 7 kelas resmi (`mel`, `nv`, `bcc`, `akiec`, `bkl`, `df`, `vasc`), penentuan risiko (`low`, `moderate`, `high`), dan kalkulator deterministik kriteria ABCDE PERDOSKI/Kemenkes.

### Task 3: Lightweight Grad-CAM Visualizer & Image Quality Gate
- **Target:** `backend/app/infrastructure/vision/heatmap_generator.py`
- **Tujuan:** 
  1. Hapus metadata privasi EXIF (UU PDP).
  2. Filter kualitas citra (tolak foto gelap <30 luminance / resolusi kecil).
  3. Generate 2D Gaussian attention map di area lesi.
  4. Konversi ke Jet Colormap & alpha blending transparan (0.45) pada citra asli dalam waktu <50 milidetik menggunakan Pillow.

### Task 4: Multimodal Vision Gateway & Mock Fallback
- **Target:** `backend/app/infrastructure/vision/gemini_skin_classifier.py`
- **Tujuan:** Menghubungkan analisis ke model multimodal Gemini Vision dengan skema JSON terstruktur, serta menyediakan deterministik mock adapter untuk pengujian offline tanpa kuota API.

### Task 5: Supabase Skin Repository Persistence
- **Target:** `backend/app/infrastructure/database/supabase_skin_repository.py`
- **Tujuan:** Menyimpan rekam medis skrining ke tabel `public.skin_records` dan mengunggah gambar ke storage `medical-scans` dengan signed URL TTL 60 detik.

### Task 6: Application DTOs & Fat Use Case (`AnalyzeSkinLesionUseCase`)
- **Target:** `backend/app/application/dtos/skin_dtos.py`, `backend/app/application/use_cases/analyze_skin_lesion.py`
- **Tujuan:** Orkestrasi alur lengkap: Quality Gate -> Vision Inference -> ABCDE Rule Engine -> Grad-CAM Overlay -> RAG Kemenkes Retrieval -> Supabase Storage/DB -> Return Report with Legal Disclaimer.

### Task 7: Thin API Controller & Route Registration
- **Target:** `backend/app/presentation/api/v1/schemas/skin_schemas.py`, `backend/app/presentation/api/v1/routers/skin_router.py`, `backend/app/main.py`
- **Tujuan:** Controller tipis (<40 baris) mengekspos endpoint `POST /api/v1/skin/analyze`.

### Task 8: Dataset Sampel Pengujian Standar ISIC/HAM10000
- **Target:** `data/sample_dermascan/`
- **Tujuan:** Menyiapkan 5 citra sampel representatif (Melanoma, BCC, AKIEC, Nevi, Benign Keratosis) beserta `manifest.json` ground truth untuk verifikasi otomatis.

### Task 9: Pengujian Otomatis Menyeluruh (Testing Suite)
- **Target:** `backend/tests/run_tests.py`
- **Tujuan:** Menambahkan test cases komprehensif untuk pengujian unit & integrasi end-to-end dengan verifikasi semua test case lulus 100%.

### Task 10: Seeding RAG Kemenkes & PERDOSKI Kanker Kulit
- **Target:** `scripts/seed_skin_knowledge.py`
- **Tujuan:** Menambahkan chunk dokumen resmi Panduan Praktik Klinis Kanker Kulit Kemenkes RI & PERDOSKI ke tabel `public.medical_knowledge` di Supabase.
