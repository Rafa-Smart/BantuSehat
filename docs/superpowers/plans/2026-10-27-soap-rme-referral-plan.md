# 📋 Rencana Implementasi: Fitur 6 Auto-Generated Lembar RME & SOAP Permenkes No. 24/2022, Interactive Preview & Generator Surat Rujukan Medis PDF

> **Fitur:** Auto-Generated Lembar Rekam Medis Elektronik (RME) Format SOAP, Interactive Preview Modal, dan Generator Surat Rujukan PDF ber-QR Code  
> **Arsitektur:** Clean Architecture & Ponytail Architecture (Fat Use Cases, Thin Controller <40 baris, Pure Python Domain)  
> **Kepatuhan Medis & Regulasi:** Permenkes RI No. 24/2022 (RME), KMK 1186/2022, UU Kesehatan No. 17/2023, UU PDP No. 27/2022  
> **Branch Kerja:** `feature/soap-rme-referral-generator`  

---

## 1. Komponen & Struktur Modul Baru

```
backend/app/
├── domain/
│   ├── entities/
│   │   └── soap_record.py                      # SubjectiveData, ObjectiveData, AssessmentData, PlanData, SoapMedicalRecord
│   └── repositories/
│       └── base_soap_repository.py              # Interface penyusunan SOAP & query multimoda
├── application/
│   ├── dtos/
│   │   └── soap_dtos.py                        # GenerateSoapInput, SoapPreviewDTO, ExportSoapDocumentInput, ExportSoapDocumentOutput
│   └── use_cases/
│       ├── generate_soap_preview.py            # Fat Use Case: Kompilasi Multimoda -> Sintesis SOAP -> Hash SHA-256 -> Preview DTO
│       └── render_soap_document.py             # Fat Use Case: Render Dokumen Berkop Medis & QR Code
├── infrastructure/
│   ├── document/
│   │   └── medical_document_renderer.py        # Template Engine Dokumen Cetak RME & Surat Rujukan Medis
│   └── database/
│       └── supabase_soap_repository.py         # Mengambil data lintas tabel (profiles, consultations, lab, skin, wound)
└── presentation/
    ├── api/v1/schemas/
    │   └── soap_schemas.py                     # Pydantic v2 schemas untuk request/response pratinjau & ekspor
    └── api/v1/routers/
        └── soap_router.py                      # Thin Controller (<40 baris)
```

---

## 2. Rencana Tahapan Eksekusi (TDD: Red-Green-Refactor)

- [ ] **Task 1: Buat Git Branch Isolasi (`feature/soap-rme-referral-generator`)**
- [ ] **Task 2: Domain Entities & Repository Interfaces**
  - Buat `app/domain/entities/soap_record.py` (SubjectiveData, ObjectiveData, AssessmentData, PlanData, SoapMedicalRecord, UrgencyLevel).
  - Buat `app/domain/repositories/base_soap_repository.py` (Interface abstraksi ekstraksi multimoda dan penyimpanan SOAP).
- [ ] **Task 3: Supabase SOAP Repository Implementation**
  - Buat `app/infrastructure/database/supabase_soap_repository.py` untuk mengumpulkan data riwayat profil pasien, chat triase, lab darah, skin scan, dan wound scan dari database atau in-memory fallback.
- [ ] **Task 4: Medical Document Renderer (HTML Print & PDF Ready Engine)**
  - Buat `app/infrastructure/document/medical_document_renderer.py` untuk menghasilkan template rekam medis profesional berstandar Kemenkes RI, dilengkapi:
    - Kop Surat Fasilitas Layanan Kesehatan / MediCore AI
    - Nomor Rekam Medis (RM) & Tanggal Pemeriksaan
    - Tabel Komponen S-O-A-P
    - Ringkasan Hasil Lab Darah LOINC & Alarm Panic
    - Hasil Analisis Visual (DermaScan & WoundScan)
    - Rekomendasi Terapi Obat BPOM & Faskes Radar
    - Generator QR Code SVG Verifikasi Integritas SHA-256
    - Stempel Pengesahan & Legal Disclaimer UU Kesehatan RI No. 17/2023
- [ ] **Task 5: Application DTOs & Fat Use Cases**
  - Buat `app/application/dtos/soap_dtos.py`.
  - Buat `app/application/use_cases/generate_soap_preview.py`:
    - Mengumpulkan data dari repositori multimoda.
    - Menghitung nilai hash kriptografis SHA-256 (`patient_id + timestamp + content`).
    - Membuat URL verifikasi QR code.
    - Menyamarkan data pribadi sensitif (NIK masking: `317101******0005`).
    - Mengembalikan DTO Pratinjau Interaktif (Preview).
  - Buat `app/application/use_cases/render_soap_document.py`:
    - Memanggil Document Renderer untuk menghasilkan dokumen final siap cetak / PDF.
- [ ] **Task 6: Thin API Controller (`soap_router.py`) & Route Registration**
  - Buat `app/presentation/api/v1/schemas/soap_schemas.py`.
  - Buat `app/presentation/api/v1/routers/soap_router.py` (<40 baris).
  - Daftarkan router di `backend/app/main.py` dan inject dependencies di `backend/app/presentation/dependencies.py`.
- [ ] **Task 7: Pengujian Otomatis Menyeluruh (Comprehensive Test Suite)**
  - Tambahkan unit tests dan integration tests di `backend/tests/run_tests.py`:
    - Test kompilasi data multimoda ke blok S-O-A-P.
    - Test kalkulasi hash SHA-256 dan generator QR URL.
    - Test renderer dokumen cetak HTML/PDF berkop medis.
    - Test live FastAPI ASGI endpoints `POST /api/v1/soap/preview` dan `POST /api/v1/soap/export`.
- [ ] **Task 8: Verifikasi Akhir & Lolos Semua Uji (28+ Tests)**
- [ ] **Task 9: Commit, Merge ke `main` & Dokumentasi di `PROGRESS.md`**
