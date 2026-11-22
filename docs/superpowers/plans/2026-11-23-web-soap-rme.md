# Plan 9: Layar Catatan RME, SOAP & Ekspor Dokumen Medis (/app/catatan)

## Ringkasan Eksekutif & Tujuan
Mengimplementasikan layar **Catatan Rekam Medis Elektronik (RME) S-O-A-P & Ekspor Dokumen Medis (`/app/catatan`)** pada subsistem Web HEALTY (MediCore AI) untuk kompetisi Traspac 2027 (Target Skor 95-98/100 Juara 1 Mutlak).
Layar ini menyediakan sintesis klinis komprehensif berstandar **Permenkes No. 24/2022** dan perlindungan privasi **UU PDP No. 27/2022** dengan paritas 1:1 visual & fungsional terhadap Flutter mobile client (`mobile/lib/presentation/screens/soap_rme_screen.dart`):
1. **Sintesis Medis Terpadu 4 Dimensi S-O-A-P**:
   - **Subjective (S)**: Keluhan utama (*Chief Complaint*), durasi keluhan dalam hari (*Duration*), skala nyeri numerik (*Pain Scale 1-10*), dan riwayat penyakit saat ini / ringkasan anamnesis.
   - **Objective (O)**: Temuan hasil tes laboratorium darah (*LabScan LOINC*), temuan lesi kulit (*DermaScan ABCDE & visual*), temuan observasi luka (*WoundScan tanda infeksi & tetanus*), dan ringkasan tanda vital / pemeriksaan fisik.
   - **Assessment (A)**: Diagnosa primer / dugaan klinis model terakreditasi (*Primary Diagnoses*), pemetaan kode ICD-10 Kemenkes, dan impresi klinis terpadu (*Clinical Impression*).
   - **Plan (P)**: Rekomendasi rujukan medis (*Referral Recommendation*), fasilitas rujukan terdekat (*Nearest Referral Facility*), saran obat simtomatik (*Suggested Medications*), dan tindakan pertolongan pertama / perawatan lanjutan (*First Aid Action*).
2. **Integritas Kriptografis & Keamanan PDP**:
   - Masking NIK otomatis (*Masked NIK* e.g. `3171**********01`) sesuai UU PDP No. 27/2022.
   - Stempel digital hash kriptografis SHA-256 64-karakter anti-tampering untuk menjamin keaslian data rekam medis elektronik.
   - Nomor Rekam Medis resmi (*Record Number*) dan waktu penerbitan terformat lokal Indonesia.
   - Tautan verifikasi QR resmi dan klausul disclaimer hukum UU Kesehatan No. 17/2023.
3. **Aksi Cepat & Ekspor Dokumen**:
   - Tombol *Salin Ringkasan SOAP* ke clipboard satu sentuhan.
   - Tombol *Ekspor Dokumen HTML Resmi* (`POST /api/healty/soap/export`) dengan kop resmi rumah sakit/faskes, pratinjau dokumen interaktif, dan tombol cetak (`window.print()`).
4. **Integrasi Rute & Shell**:
   - Navigasi adaptif desktop dan mobile floating dock terhubung ke `/app/catatan` (index 4).

---

## Arsitektur & Prinsip Desain
- **Framework**: Next.js 16 (App Router), React 19, TypeScript strict mode, Tailwind CSS v4.
- **Ponytail Architecture**: Zero external UI/component libraries.
- **Clean Architecture Layers**:
  - `domain/entities/soap.ts`: Entitas murni `PatientProfile`, `SoapSubjective`, `SoapObjective`, `SoapAssessment`, `SoapPlan`, `SoapRecord`, `ExportedDocument`, formatters & validators.
  - `domain/repositories/soap-repository.ts`: Kontrak repository `ISoapRepository`.
  - `domain/usecases/get-soap-preview.ts`: Fat use case validasi koordinat dan pengambilan pratinjau lembar SOAP.
  - `domain/usecases/export-soap-document.ts`: Fat use case validasi ID record dan format ekspor HTML.
  - `data/soap/`:
    - `soap-mappers.ts`: Strict response parser dengan validasi hash SHA-256 64-hex dan struktur 4 bagian SOAP.
    - `soap-client.ts`: Client HTTP berbasis `fetch` ke BFF endpoint (`POST /api/healty/soap/preview`, `POST /api/healty/soap/export`).
    - `soap-repository-impl.ts`: Implementasi repository dengan penanganan error ramah pengguna dalam Bahasa Indonesia.
  - `presentation/soap/`:
    - Komponen modular: Header (`SoapHeader`), Profil & Metadata Pasien (`PatientMetaBanner`), Stempel Integritas SHA-256 (`IntegritySealCard`), Kartu Bagian S-O-A-P (`SoapSubjectiveCard`, `SoapObjectiveCard`, `SoapAssessmentCard`, `SoapPlanCard`), Action Toolbar (`SoapActionToolbar`), Modal Ekspor Dokumen Cetak (`SoapExportModal`), dan Master Screen (`SoapScreen`).
  - `app/app/catatan/page.tsx`: Halaman Next.js App Router terintegrasi dalam `AppShell`.

---

## Rincian Tugas & Rencana Eksekusi

### Task 1: Domain Entities, Repositories & Use Cases
- Buat `web/src/domain/entities/soap.ts`:
  - `PatientProfile`: `fullName`, `maskedNik`, `gender`, `ageYears?`.
  - `SoapSubjective`: `chiefComplaint`, `durationDays?`, `painScale?`, `consultationSummary?`.
  - `SoapObjective`: `labFindings`, `skinFindings`, `woundFindings`, `summary`.
  - `SoapAssessment`: `primaryDiagnoses`, `icd10Codes`, `clinicalImpression`.
  - `SoapPlan`: `referralRecommendation`, `nearestReferralFacility?`, `suggestedMedications`, `firstAidAction`.
  - `SoapRecord`: `recordId`, `recordNumber`, `createdAt`, `patient`, `subjective`, `objective`, `assessment`, `plan`, `digitalSignatureSha256`, `verificationQrUrl`, `legalDisclaimer`.
  - `ExportedDocument`: `recordId`, `content`, `mimeType`, `filename`.
  - Helpers: `formatSoapDateIndonesian`, `formatSoapFullText`, `formatMaskedNik`, `isSha256Valid`.
- Buat `web/src/domain/repositories/soap-repository.ts`:
  - Interface `ISoapRepository`.
- Buat `web/src/domain/usecases/get-soap-preview.ts`:
  - `GetSoapPreviewUseCase`: validasi koordinat lat/long pair.
- Buat `web/src/domain/usecases/export-soap-document.ts`:
  - `ExportSoapDocumentUseCase`: validasi non-empty `recordId` dan format `html`.
- Buat tes unit:
  - `web/tests/unit/soap/soap-entities.test.ts`
  - `web/tests/unit/soap/soap-usecases.test.ts`
- Commit & push: `feat(soap): implement domain entities, repository contracts, and use cases`.

### Task 2: Data Layer — Strict Contract Mappers, Client & Repository
- Buat `web/src/data/soap/soap-mappers.ts`:
  - `parseSoapPreviewResponse`: validasi integritas SHA-256 regex 64-hex, parsing 4 section, perumusan temuan lab/kulit/luka.
  - `parseSoapExportResponse`: validasi MIME type `text/html`, prefix `<!doctype html`, filename.
- Buat `web/src/data/soap/soap-client.ts`:
  - `DefaultSoapClient` calling `/api/healty/soap/preview` and `/api/healty/soap/export`.
- Buat `web/src/data/soap/soap-repository-impl.ts`:
  - Implementasi `ISoapRepository`.
- Buat tes unit & kontrak:
  - `web/tests/unit/soap/soap-mappers.test.ts`
  - `web/tests/contract/soap-contract.test.ts`
- Commit & push: `feat(soap): implement data mappers, client, and repository with contract validation`.

### Task 3: Presentational Components — Header, Patient Meta Banner & Integrity Seal
- Buat `web/src/presentation/soap/soap-header.tsx`: Header rekam medis elektronik.
- Buat `web/src/presentation/soap/patient-meta-banner.tsx`: Kartu profil pasien terproteksi NIK dan nomor rekam medis.
- Buat `web/src/presentation/soap/integrity-seal-card.tsx`: Kartu stempel digital SHA-256 dan disclaimer hukum.
- Buat tes unit:
  - `web/tests/unit/soap/soap-header.test.tsx`
  - `web/tests/unit/soap/patient-meta-banner.test.tsx`
  - `web/tests/unit/soap/integrity-seal-card.test.tsx`
- Commit & push: `feat(soap): implement soap header, patient meta banner, and integrity seal components`.

### Task 4: Presentational Components — S-O-A-P Interactive Cards
- Buat `web/src/presentation/soap/soap-subjective-card.tsx`: Keluhan utama, skala nyeri, durasi, ringkasan.
- Buat `web/src/presentation/soap/soap-objective-card.tsx`: Temuan LabScan, DermaScan, WoundScan, dan fisik.
- Buat `web/src/presentation/soap/soap-assessment-card.tsx`: Diagnosa primer, kode ICD-10, impresi klinis.
- Buat `web/src/presentation/soap/soap-plan-card.tsx`: Rekomendasi rujukan, faskes, obat, dan pertolongan pertama.
- Buat tes unit:
  - `web/tests/unit/soap/soap-section-cards.test.tsx`
- Commit & push: `feat(soap): implement subjective, objective, assessment, and plan interactive cards`.

### Task 5: Presentational Components — Document Export Modal & Action Toolbar
- Buat `web/src/presentation/soap/soap-export-modal.tsx`: Modal pratinjau dokumen kop resmi rumah sakit dan tombol cetak.
- Buat `web/src/presentation/soap/soap-action-toolbar.tsx`: Toolbar aksi cepat salin teks SOAP dan ekspor dokumen.
- Buat tes unit:
  - `web/tests/unit/soap/soap-export-modal.test.tsx`
  - `web/tests/unit/soap/soap-action-toolbar.test.tsx`
- Commit & push: `feat(soap): implement document export modal, print preview, and action toolbar`.

### Task 6: Master Soap Screen & Route Integration (/app/catatan)
- Buat `web/src/presentation/soap/soap-screen.tsx`: Stateful master screen mengelola pemuatan pratinjau, salin clipboard, modal ekspor, skeleton loading, dan error states.
- Buat `web/src/app/app/catatan/page.tsx`: Halaman Next.js App Router dibungkus dalam `AppShell` (`currentPath="/app/catatan"`).
- Buat tes unit:
  - `web/tests/unit/soap/soap-screen.test.tsx`
- Commit & push: `feat(soap): implement SoapScreen and /app/catatan route integration`.

### Task 7: Full Pipeline Verification & Remote Push
- Jalankan verifikasi lengkap:
  - `npm run verify` di direktori `web/` (`tokens:check`, `arch:check`, `lint`, `typecheck`, `test`).
  - `npm run build` di direktori `web/` (memastikan 24/24 static route ter-prerender tanpa error).
- Perbarui `docs/PROGRESS.md`.
- Merge `feature/web-soap-rme` ke `main` dan push commit-by-commit ke `origin/main`.
