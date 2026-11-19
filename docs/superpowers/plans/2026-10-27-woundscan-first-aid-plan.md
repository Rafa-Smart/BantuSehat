# 📋 Rencana Implementasi: Fitur 4 WoundScan (Analisis Foto Luka Bakar, Luka Sayat, Deteksi Infeksi & Panduan First Aid Kemenkes RI)

> **Fitur:** WoundScan — Klasifikasi Luka, Estimasi Fase Penyembuhan, Deteksi Infeksi, dan Pertolongan Pertama Medis  
> **Arsitektur:** Clean Architecture & Ponytail Architecture (Fat Use Cases, Thin Controller <40 baris, Pure Python Domain)  
> **Kepatuhan:** UU Perlindungan Data Pribadi (UU PDP No. 27/2022) & UU Kesehatan No. 17/2023  
> **Standar Medis:** Pedoman luka bakar WHO/Kemenkes dan penilaian tetanus yang memperhitungkan jenis luka serta riwayat imunisasi. Persyaratan awal yang memerintahkan ATS/TT otomatis digantikan oleh [batas keselamatan WoundScan](../specs/2026-10-27-woundscan-first-aid-design.md).
> **Branch Kerja:** `feature/woundscan-first-aid-engine`  

---

## 1. Komponen & Struktur Modul Baru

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

## 2. Rencana Tahapan Eksekusi (TDD: Red-Green-Refactor)

- **Task 1: Domain Entities & Repository Interfaces**
  - Buat `wound_record.py`, `base_wound_repository.py`, `base_wound_classifier_gateway.py`.
- **Task 2: Master Taksonomi Luka & Protokol First Aid Kemenkes**
  - Buat `wound_taxonomy.py` (Luka Bakar 1-3, sayat, tusuk tetanus, infeksi pus, fase inflamasi-proliferasi-maturasi, anti-mitos).
- **Task 3: Multimodal Vision Gateway & Mock Fallback**
  - Buat `gemini_wound_classifier.py` dengan skema JSON terstruktur dan mock deterministik.
- **Task 4: Supabase Wound Repository Persistence**
  - Buat `supabase_wound_repository.py` untuk persistensi ke `public.wound_records`.
- **Task 5: Application DTOs & Fat Use Case (`AnalyzeWoundUseCase`)**
  - Buat `wound_dtos.py` dan `analyze_wound.py`.
- **Task 6: Thin API Controller & Route Registration**
  - Buat `wound_schemas.py`, `wound_router.py` (<40 baris), mount di `app/main.py` dan `dependencies.py`.
- **Task 7: Dataset Sampel Pengujian Standar**
  - Buat 5 citra sampel di `data/sample_woundscan/` dan `manifest.json`.
- **Task 8: Seeding RAG Kemenkes Manajemen Luka ke Supabase**
  - Buat `scripts/seed_wound_guidelines.py` dan eksekusi pengunggahan 5 chunk PNPK Luka Bakar & Akut.
- **Task 9: Pengujian Otomatis Menyeluruh (Testing Suite)**
  - Tambahkan 5 test methods di `backend/tests/run_tests.py` dan verifikasi semua tests lulus.
- **Task 10: Commit, Merge ke Main & Update PROGRESS.md**
