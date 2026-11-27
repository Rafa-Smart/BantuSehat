# Rencana Implementasi Task 01–07 (Skrining Indikatif)

Status: **RENCANA — belum diimplementasikan, menunggu persetujuan.**
Dokumen pendukung: [audit & rencana skrining](./2026-11-27-advanced-screening-repository-audit-and-plan.md) (arsitektur target, audit repo luar, validasi, risiko). Dokumen ini tidak menduplikasi isinya.

## 0. Prinsip & Batasan

- Semua hasil berlabel **indikatif / skrining**, bukan diagnosis, bukan klinis tervalidasi.
- Tidak menyalin kode/aset repo luar tanpa kejelasan lisensi (OpenSnellen, AChart: lisensi tidak jelas → referensi alur/UX saja; EyeQ: MIT, tetapi plate-nya prosedural).
- Instrumen "tervalidasi" (Mini-Cog, Ishihara asli, hearWHO) hanya dipakai bila hak/izin tertulis ada. Tanpa itu: mode non-diagnostik dengan label jelas.
- Clean Architecture/Ponytail: router tipis (<40 baris/handler, tanpa import infrastructure), use case gemuk, domain bebas framework, tanpa `logger.exception`.
- Tidak menyentuh `.env`, `key.properties`, `*.jks`.

## 1. Fondasi Lintas-Task (Phase 0, dikerjakan pertama)

| Item | Isi |
|---|---|
| Migrasi v2 | File baru `scripts/migration_patient_measurement_records_v2.sql`: `DROP/ADD CONSTRAINT` untuk `instrument_id`, `source_type`, dan CHECK hasil per-instrumen (tambah `color_vision`, `hearing_screening`, `cognitive_screening`; perluas `hand_tremor`, `heart_rate_ppg`, `visual_acuity`). Aditif, idempoten. Daftarkan di `docs/NEW_SUPABASE_PROJECT_SETUP.md` setelah migrasi v1 (dites oleh `test_supabase_migration_manifest.py`, `test_readiness_endpoint.py`). |
| Registry instrumen | Backend: `validate_instrument_result` di `manage_measurements.py` dipecah menjadi validator per instrumen (satu fungsi per instrumen, registry dict). Mobile/web: registry konstanta (id, judul, versi protokol, disclaimer). |
| Metadata wajib | Setiap hasil: `protocol_version`, `quality` (skor/alasan tolak), `interpretation_status` (`indicative`/`rejected_quality`), `disclaimer_key`. |
| Journey adapter | Use case baru `summarize_measurements_for_journey`: ringkasan (sumber, waktu, kualitas, versi protokol, status interpretasi, disclaimer) disuntik ke konteks chat dan ke SOAP *Objective* sebagai provenance. Saat ini belum ada untuk satu pun jenis pengukuran. |
| Profil pasien | Lingkup per akun (sudah via RLS `auth.uid()`); tambah usia/rentang usia opsional dari profil untuk skoring berbasis usia. |
| Retensi | Hapus per record (ada), tambah hapus per instrumen & ekspor JSON; dokumentasikan di kebijakan privasi. |
| Hub UI | Mobile: `_ScreeningHubSection` di `home_screen.dart`; Web: `examination-carousel.tsx`. Tiap task menambah satu kartu + rute. |

## 2. Per-Task

### Task 04 — Detak Jantung (PPG) — *hardening dulu*
- **Status:** `heart_rate_screen.dart` (paket `heart_bpm`, manual vs kamera, riwayat) sudah ada.
- **Scope rilis 1:** audit lifecycle & callback mentah `heart_bpm`; Signal Quality Index (variansi amplitudo, stabilitas interval, saturasi, gerakan); grafik gelombang PPG nyata (bukan dekoratif); alasan tolak/ulang (jari lepas, terlalu terang/gelap, bergerak); smoothing EMA; interpretasi berupa BPM + konteks (tanpa kategori keras 60–100 sebagai vonis).
- **Data:** `heart_rate_ppg` + `quality_score`, `reject_reason`, `sample_count`, `duration_s`, `hrv_rmssd_ms` (opsional, hanya bila kualitas baik).
- **DSP deterministik:** detrend → band-pass 0,7–4 Hz → deteksi puncak adaptif → median IBI → BPM; menolak bila SQI < ambang.
- **Pembanding:** `flutter_ppg` (spike bandingkan), benchmark offline vs HeartPy/NeuroKit pada fixture CSV (skrip di `scripts/`, tidak masuk runtime).
- **Tes:** unit DSP dengan sinyal sintetik (BPM diketahui, noise, drift), widget test grafik/alasan tolak, backend validator.

### Task 03 — Ketajaman Penglihatan (polish)
- **Status:** Tumbling E + kalibrasi kartu 85,6 mm + 2 m, logMAR 1,0–0,0 (mobile & web `/app/tes-penglihatan`).
- **Scope:** opsi optotipe Landolt C (digambar sendiri, tanpa aset luar), kalibrasi jarak (input + peringatan), aturan terminasi staircase deterministik, simpan versi protokol, uji ukuran fisik di beberapa DPI.
- **Tes:** perhitungan ukuran optotipe mm→px, skoring logMAR, regresi riwayat.

### Task 02 — Astigmatisme (polish)
- **Status:** Astigmatic Clock Dial per mata, end-to-end sudah ada (mobile, web, backend).
- **Scope:** kalibrasi kontras/ukuran, instruksi lensa koreksi, penyelarasan hasil dengan Task 03 pada satu "sesi mata" (opsional `session_id`), copy non-diagnostik.

### Task 05 — Tremor Tangan
- **Status:** prototipe accelerometer Android (RMS + frekuensi dominan), web hanya riwayat.
- **Scope:** tambah gyroscope; migrasi ke `sensors_plus` bila menggantikan channel native tanpa regresi (evaluasi dulu); FFT dengan `fftea`; metrik: frekuensi dominan, amplitudo RMS, band power 4–12 Hz, rasio puncak spektral, konsistensi sesi; protokol dua postur (istirahat & postural) dengan hitung mundur; cek kualitas sampling (laju, jitter, durasi).
- **Batas klaim:** tanpa label penyakit (tidak ada Parkinson / tremor esensial); hanya "pola getaran terukur" + saran konsultasi bila pengguna khawatir.
- **Data:** `hand_tremor` + `gyro_rms`, `band_power_4_12`, `posture`, `sampling_hz`, `quality`.
- **Tes:** FFT dengan sinus sintetik (5 Hz → terdeteksi 5 Hz), tolak sampling buruk, validator backend.

### Task 01 — Buta Warna *(terblokir keputusan lisensi)*
- **Opsi A (disarankan jika tidak ada izin):** plate pseudo-isokromatik prosedural buatan sendiri, **tidak dilabeli "Ishihara"**, jelas disebut "skrining warna indikatif" + peringatan kalibrasi layar.
- **Opsi B:** plate Ishihara asli hanya dengan izin tertulis + validasi tampilan.
- **Scope A:** generator plate deterministik (seed), angka/bentuk pada kontras merah-hijau vs kontrol, skor benar/salah per plate, aturan "indikasi kemungkinan" bila ≥ ambang gagal, hasil bukan klasifikasi protan/deutan.
- **Data:** `color_vision` + `plates_total`, `plates_correct`, `control_passed`, `display_note`, `protocol_version`.
- **Tes:** generator reproducible, skoring, UI.

### Task 06 — Pendengaran *(pilot terawasi)*
- **Tahap 1:** pure-tone screening bantuan (frekuensi 500/1000/2000/4000 Hz), headphone, **tanpa dB HL** (tanpa kalibrasi perangkat), hasil "terdengar/tidak pada level relatif"; batas volume aman (peringatan, mulai rendah, tanpa lonjakan, pemutaran terbatas); pengecekan kebisingan sekitar opsional (tanpa menyimpan rekaman; mic hanya bila disetujui — default tidak memakai `record`).
- **Tahap 2 (butuh keputusan):** Digits-in-Noise bahasa Indonesia — butuh materi audio berlisensi/rekaman sendiri + validasi.
- hearWHO tidak mendukung bahasa Indonesia → hanya referensi.
- **Audio:** `just_audio` atau `audioplayers` (pilih satu, lewat spike); sinus dibangkitkan (WAV in-memory) dengan fade in/out.
- **Data:** `hearing_screening` + `ear`, `frequency_hz`, `heard`, `relative_level`, `calibrated=false`, `ambient_noise_checked`.
- **Tes:** pembangkit nada (frekuensi/fade), logika naik-turun level, validator.

### Task 07 — Kognitif
- **Tahap 1 (non-diagnostik):** tes atensi/waktu reaksi (PVT sederhana), recall memori 3 kata dengan jeda (format mirip tetapi **bukan** Mini-Cog), Trail-Making sederhana dalam bentuk permainan; label "latihan & pemantauan pribadi", tanpa cut-off diagnostik.
- **Tahap 2:** Mini-Cog / instrumen tervalidasi hanya setelah izin & adaptasi Bahasa Indonesia + norma usia/pendidikan; Clock Drawing butuh penilai manusia atau model tervalidasi (tidak dinilai otomatis tanpa validasi).
- **Usia:** hanya dewasa (≥18) pada rilis 1; norma usia dicatat bila tersedia; di luar rentang → tidak ada interpretasi.
- **Data:** `cognitive_screening` + `task` (`reaction`, `recall`, `trail`), metrik per tugas, `age_band`, `interpretation_status`.

## 3. Urutan & Estimasi (kasar, inferensi)

| Phase | Isi | Estimasi |
|---|---|---|
| 0 | Fondasi: migrasi v2, registry, journey adapter | 2–3 hari |
| 1 | Task 04 hardening | 3–4 hari |
| 2 | Task 03/02 polish | 2–3 hari |
| 3 | Task 05 gyro + FFT | 3–4 hari |
| 4 | Task 01 (setelah keputusan lisensi) | 3–5 hari |
| 5 | Task 06 tahap 1 | 4–5 hari |
| 6 | Task 07 tahap 1 | 4–6 hari |
| 7 | Review tenaga kesehatan, uji lintas perangkat, evaluasi klaim | berjalan |

Tiap phase: backend + migrasi (bila ada) + Flutter + web + tes; semua suite harus hijau (`PYTHONPATH=backend python3 -m pytest backend/tests/ -q`; `flutter analyze && flutter test`; `npm run typecheck && npm run lint && npx vitest run`).

## 4. Integrasi dengan Sistem yang Ada

- **Riwayat:** `appState.saveHealthMeasurement` / `getHealthMeasurementHistory` / `deleteHealthMeasurement`; web proxy `/api/healty/measurements`.
- **Chat & SOAP:** via journey adapter (Phase 0); SOAP *Objective* hanya memuat ringkasan pengukuran sebagai provenance, bukan diagnosis.
- **Hub:** kartu baru di hub mobile & carousel web.
- **Dokter/handshake:** ringkasan pengukuran bisa dibagikan hanya lewat persetujuan pasien yang sudah ada (tidak ada jalur baru).

## 5. Keputusan Terbuka

1. Task 01: ada izin Ishihara asli, atau pakai plate prosedural non-Ishihara berlabel jelas?
2. Task 06: pure-tone tanpa dB HL (pilot) cukup untuk rilis 1? Ada materi audio DIN Indonesia?
3. Task 07: rilis 1 non-diagnostik, atau menunggu izin instrumen tervalidasi?
4. Rentang usia target (dewasa saja?), minimum Android, dan siapa peninjau klinis.
5. Task 05: boleh ganti channel native ke `sensors_plus` jika spike lolos?

## 6. Risiko

Lisensi/hak aset; kalibrasi layar/audio tidak seragam antar perangkat; salah tafsir sebagai diagnosis (mitigasi: disclaimer, tanpa label penyakit); izin/kebijakan data kesehatan; migrasi yang belum dijalankan di Supabase nyata (v1 dan v2 harus dijalankan manual di SQL Editor).
