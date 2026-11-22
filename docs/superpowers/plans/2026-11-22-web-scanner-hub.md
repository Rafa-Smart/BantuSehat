# Plan 7: Layar Scanner Hub 3-in-1 (/app/scan) — LabScan OCR, DermaScan Grad-CAM XAI & WoundScan

## Ringkasan Eksekutif & Tujuan
Mengimplementasikan layar **Scanner Hub 3-in-1 (`/app/scan`)** pada subsistem Web HEALTY (MediCore AI) untuk kompetisi Traspac 2027 (Target Skor 95-98/100 Juara 1 Mutlak).
Layar ini menyediakan 3 modul pemindaian klinis cerdas dengan paritas 1:1 visual & fungsional terhadap Flutter mobile client (`mobile/lib/presentation/screens/scanner_hub_screen.dart`):
1. **LabScan (OCR & LOINC Kemenkes)**: Unggah dokumen hasil lab (PDF, DOCX, XLSX, PNG, JPG <= 10MB), seleksi acuan jenis kelamin (`male`/`female`), ekstraksi nilai biomarker, deteksi nilai kritis (Panic Values) dengan peringatan darurat, dan pemetaan rentang rujukan.
2. **DermaScan (Grad-CAM XAI / Focus Box)**: Unggah foto lesi kulit, seleksi riwayat evolusi lesi (ABCDE - Evolving signs), slider interaktif perbandingan citra asli vs overlay kotak fokus (`FocusOverlayComparisonSlider`), penilaian kriteria visual ABCDE, dan distribusi probabilitas kelas HAM10000.
3. **WoundScan (Analisis Pola Luka & First Aid)**: Unggah foto luka, penilaian tingkat kegawatdaruratan (Hijau/Kuning/Merah), banner tombol darurat 119 jika triase merah, deteksi risiko tetanus, panduan pertolongan pertama terstruktur (*Do's & Don'ts* / Anti-Mitos), dan integrasi 1-tap penjadwalan pengingat perawatan luka.

---

## Arsitektur & Prinsip Desain
- **Framework**: Next.js 16 (App Router), React 19, TypeScript strict mode, Tailwind CSS v4.
- **Ponytail Architecture**: Zero external UI/component libraries. Seluruh interaksi menggunakan API standar browser (HTML5 Drag & Drop, FileReader, `<input type="file">`, Canvas/CSS clip-path, semantic HTML).
- **Clean Architecture Layers**:
  - `domain/entities/scanner.ts`: Entitas murni biomarker, hasil lab, ABCDE, probabilitas HAM, dan pertolongan pertama luka.
  - `domain/repositories/scanner-repository.ts`: Kontrak repository `IScannerRepository`.
  - `domain/usecases/scan-medical-document.ts`: Fat use cases validasi file (maks 10MB, ekstensi yang didukung, input parameter).
  - `data/scanner/`:
    - `scanner-mappers.ts`: Parser respons data dengan validasi mutlak contract invariants dari backend.
    - `scanner-client.ts`: Client HTTP berbasis `fetch` multipart/form-data ke endpoint BFF.
    - `scanner-repository-impl.ts`: Implementasi repository dengan penanganan error aman Bahasa Indonesia.
  - `presentation/scanner/`:
    - Komponen visual modular: Header, Segmented Tab, File Picker & Upload Dropzone, Lab Results, Derma Results (Focus Overlay Slider), Wound Results (First Aid Do's/Don'ts), dan Master Screen.
  - `app/app/scan/page.tsx`: Halaman Next.js App Router terintegrasi dalam `AppShell`.

---

## Rincian Tugas & Rencana Eksekusi

### Task 1: Domain Entities, Repository Contracts & Use Cases
- Buat `web/src/domain/entities/scanner.ts`:
  - `BiomarkerStatus` (`normal`, `low`, `high`, `panic`) + helper label & warna.
  - `LabBiomarker`: `testName`, `loincCode`, `value`, `unit`, `status`, `refLow?`, `refHigh?`, `panicLow?`, `panicHigh?`.
  - `LabScanResult`: `recordId`, `biomarkers`, `hasPanicValues`, `panicAlerts`, `summary`, `citations`.
  - `AbcdeCriteria`: `asymmetry`, `borderIrregularity`, `colorVariegation`, `diameterGreaterThan6mm`, `evolving`, `positiveVisualFindings`, `isHighSuspicion`.
  - `HamClassProbability`: `classCode`, `label`, `probability`, `percentageText`.
  - `SkinScanResult`: `recordId`, `predictedClass`, `label`, `confidence`, `abcde`, `classProbabilities`, `riskCategory`, `recommendation`, `focusOverlayBase64`, `citations`, `isMalignantRisk`.
  - `WoundFirstAidGuidance`: `dos`, `donts`, `immediateCleanInstruction`.
  - `WoundScanResult`: `recordId`, `woundType`, `label`, `burnDegree?`, `healingPhase?`, `estimatedHealingMinDays?`, `estimatedHealingMaxDays?`, `estimatedHealingDays?`, `isInfected`, `tetanusRisk`, `emergencyLevel`, `firstAid`, `recommendation`, `citations`, `isSevere`.
- Buat `web/src/domain/repositories/scanner-repository.ts`:
  - Interface `IScannerRepository`.
- Buat `web/src/domain/usecases/scan-medical-document.ts`:
  - `ScanLabDocumentUseCase`: validasi ukuran <= 10MB, acuan gender mandatory.
  - `ScanSkinLesionUseCase`: validasi ukuran <= 10MB, foto valid.
  - `ScanWoundUseCase`: validasi ukuran <= 10MB, foto valid.
- Buat tes unit:
  - `web/tests/unit/scanner/scanner-entities.test.ts`
  - `web/tests/unit/scanner/scanner-usecases.test.ts`

### Task 2: Data Layer — Strict Contract Mappers, Client & Repository
- Buat `web/src/data/scanner/scanner-mappers.ts`:
  - `parseLabScanResponse`: parsing items, LOINC code, ref ranges, panic alerts.
  - `parseSkinScanResponse`: parsing ABCDE criteria, focus overlay PNG magic bytes validation, class probabilities.
  - `parseWoundScanResponse`: parsing burn degree regex, first aid steps (Do's & Don'ts separation), tetanus risk.
- Buat `web/src/data/scanner/scanner-client.ts`:
  - Pemanggilan endpoint BFF: `POST /api/healty/lab/upload-doc`, `POST /api/healty/skin/analyze`, `POST /api/healty/wound/analyze` dengan `FormData`.
- Buat `web/src/data/scanner/scanner-repository-impl.ts`:
  - Implementasi `IScannerRepository`.
- Buat tes unit & kontrak:
  - `web/tests/unit/scanner/scanner-mappers.test.ts`
  - `web/tests/contract/scanner-contract.test.ts`

### Task 3: Presentational Components — Input & File Picker Section
- Buat `web/src/presentation/scanner/scanner-file-picker.tsx`:
  - Input dropzone responsif dengan drag-and-drop & klik untuk memilih berkas.
  - Validasi ukuran file frontend (maks 10MB) dengan pesan error Bahasa Indonesia.
  - Choice chips acuan gender laboratorium (`Acuan laki-laki`, `Acuan perempuan`).
  - Choice chips evolusi lesi kulit (`Ya, berubah`, `Tidak berubah`, `Belum tahu`) + input catatan tambahan (maks 2000 karakter).
  - Input catatan luka (maks 2000 karakter) + catatan peringatan pencegahan tetanus.
  - Pratinjau berkas terpilih (thumbnail untuk foto citra, nama file, status "Siap dianalisis · belum dikirim", tombol hapus).
  - Tombol aksi `ButtonInButton` dengan status memuat saat analisis berlangsung.
- Buat tes unit:
  - `web/tests/unit/scanner/scanner-file-picker.test.tsx`

### Task 4: Presentational Components — LabScan Results View
- Buat `web/src/presentation/scanner/lab-results-view.tsx`:
  - Banner peringatan nilai kritis (Panic Values) berwarna `rose500` dengan tombol CTA *"Cari fasilitas kesehatan"* ke `/app/radar`.
  - Kartu ringkasan skrining klinis (`FrostedGlassCard`).
  - Badge sitasi klinis transparan (`KMK 1186/2022`, dll).
  - Daftar kartu biomarker (`BiomarkerTile`) menampilkan nama tes, nilai, satuan, kode LOINC, rentang rujukan, dan badge status warna semantik (`NORMAL`, `RENDAH`, `TINGGI`, `NILAI PANIK (KRITIS)`).
  - Empty state ramah jika tidak ada parameter yang terdeteksi dari dokumen.

### Task 5: Presentational Components — DermaScan Results View
- Buat `web/src/presentation/scanner/derma-results-view.tsx`:
  - Banner kegawatdaruratan risiko tinggi/segera (`PERLU PENILAIAN SEGERA` / `DISARANKAN PENILAIAN TENAGA KESEHATAN`) dengan tombol *"Cari fasilitas kesehatan"*.
  - Banner penafian medis skrining eksperimental non-diagnosis.
  - Integrasi komponen `FocusOverlayComparisonSlider` (slider perbandingan citra lesi asli vs kotak fokus model) jika overlay base64 tersedia.
  - Kartu ringkasan AI: badge tingkat risiko (`PERLU DINILAI SEGERA`, `PERLU PENILAIAN`, `PERLU DIPANTAU`, `SKOR MODEL RENDAH`), skor keyakinan model (%), dan rekomendasi klinis.
  - Kartu checklist kriteria ABCDE: Asimetris, Tepi tidak beraturan, Warna bervariasi, Diameter > 6mm, dan Riwayat evolusi, beserta indikator jumlah temuan visual positif.
  - Bilah distribusi probabilitas kelas HAM10000 dengan progress bar visual.

### Task 6: Presentational Components — WoundScan Results View & 1-Tap Reminders
- Buat `web/src/presentation/scanner/wound-results-view.tsx`:
  - Banner darurat triase merah dengan tombol panggil darurat 119 (`tel:119`) dan triase kuning dengan tombol faskes.
  - Banner evaluasi risiko tetanus (`PERLU EVALUASI TETANUS`).
  - Banner penafian medis pertolongan pertama luka.
  - Kartu pola luka: badge derajat luka bakar (jika ada), label luka, rekomendasi klinis.
  - Kartu panduan pertolongan pertama terpisah:
    - *TINDAKAN YANG DISARANKAN* (Do's) dengan ikon centang hijau.
    - *PERINGATAN PENTING & MITOS* (Don'ts) dengan ikon silang merah.
  - Tombol aksi *"Jadwalkan Pengingat Perawatan Luka"* yang memunculkan `ReminderSuggestionDialog`.

### Task 7: Master Scanner Screen, Next.js Route Integration & Full Pipeline Verification
- Buat `web/src/presentation/scanner/scanner-hub-screen.tsx`:
  - Komponen master stateful mengelola state tab aktif (`0: Hasil Lab`, `1: Kulit`, `2: Luka`), file terpilih per tab, status memuat, hasil pemindaian per tab, dialog reminder perawatan luka, dan autoscroll ke hasil.
- Buat `web/src/app/app/scan/page.tsx`:
  - Rute `/app/scan` terbungkus di dalam `AppShell currentPath="/app/scan" title="Pindai Kesehatan"`.
- Jalankan pipeline verifikasi penuh:
  - `npm run verify` (`tokens:check`, `arch:check`, `lint`, `typecheck`, `test`).
  - `npm run build` (memastikan `/app/scan` ter-prerender statis sempurna 22/22 rute).
- Update dokumentasi `docs/PROGRESS.md`.
- Commit dan merge `feature/web-scanner-hub` ke `main`.
