# Tracker Sinkronisasi Web ↔ Mobile (per halaman)

> **USANG (20 Des 2026).** Angka "teks belum ketemu" di tabel ini adalah batas atas dan tidak bisa dipakai untuk memutuskan paritas. Sumber kebenaran sekarang: [FEATURE-PARITY.md](FEATURE-PARITY.md).

Dibuat dari pengukuran otomatis: teks yang tampil di komponen web tiap halaman lalu dicari persis di seluruh sumber Flutter (`mobile/lib`).
Angka ini **batas atas**: sebagian sudah ada dengan susunan kata berbeda, dan sebagian false positive dari fragmen JSX. Setiap baris harus diaudit ulang sebelum dinyatakan sinkron.

Status: ⬜ belum diaudit · 🟨 sedang diaudit · ✅ sinkron (sudah diverifikasi)

> **Prinsip audit:** Flutter adalah versi mobile web. Yang wajib sama: fitur, data, sistem di baliknya, dan alur kerja. Teks dan layout boleh berbeda menyesuaikan layar mobile.

| Halaman web | Teks belum ketemu / total | Layar Flutter | Status |
|---|---|---|---|
| `/app/pindai` | 65 / 157 | scanner_hub_screen | 🟨 endpoint lab/skin/wound, profil medis opt-in, pencatatan scan ke perjalanan, handoff chat, SOAP, dan kartu perjalanan dengan "Kembali ke Skrining" sudah ada. Belum diaudit: alur `?from=screening&record=` lewat deep link `/app/scan` |
| `/app/scan` | 65 / 157 | scanner_hub_screen | 🟨 sama dengan `/app/pindai` (rute ini memakai hub yang sama) |
| `/app/chat` | 60 / 109 | chat_screen | 🟨 konteks chat kini mengirim fakta jawaban skrining, red flags, durasi, skala nyeri, tab scan rekomendasi, dan scan (sebelumnya hanya ringkasan). Perjalanan klinis disimpan per akun dengan masa 48 jam. Sisa: deep link `?journey=`, pelepasan konteks per sesi |
| `/periksa` | 60 / 73 | doctor_handshake_review_screen | ⬜ |
| `/app/catatan` | 58 / 110 | soap_rme_screen | ⬜ |
| `/app/skrining` | 56 / 84 | screening_interview_screen, screening_result_screen, screening_history_screen | 🟨 fitur & alur disamakan: konflik perjalanan (lanjutkan = buka rekam tersimpan), penjaga konteks sebelum scan, DermaScan/LabScan/WoundScan, Ulangi Skrining, Cetak/bagikan resume, deep link `?record=`, hapus riwayat. Sisa: deep link `?journey=` (lanjut wawancara dalam perjalanan) |
| `/app/pengaturan` | 48 / 71 | profile_settings_screen | 🟨 ekspor rekam medis (server history) sudah sinkron; sisa audit lainnya |
| `/app/radar` | 48 / 70 | radar_screen | 🟨 rute Maps memakai fallback koordinat seperti web; tombol "Pasang Pengingat" dari direktori obat BPOM ditambahkan (membawa nama & dosis) |
| `/app` | 46 / 86 | home_screen, patient_dashboard_clone_mobile | ⬜ |
| `/komunitas` | 42 / 57 | community_screen | 🟨 endpoint komunitas (post, komentar, suka, simpan, DM, blokir, unggah foto & video, feed tersimpan/disukai/diikuti) sudah sejajar. Belum diaudit per klik: alur komposer, thread komentar, dan keputusan DM |
| `/sos` | 39 / 46 | emergency_sos_screen | 🟨 urutan halaman, kartu lokasi, manajer kontak Telegram, ICE, pesan darurat sudah disamakan; cek panduan P3K & countdown view belum |
| `/app/tes-penglihatan` | 35 / 68 | visual_acuity_screen, vision_suite_screen | ⬜ |
| `/app/detak-jantung` | 34 / 64 | heart_rate_screen | ⬜ |
| `/app/konsultasi/[id]` | 34 / 55 | consultation_video_screen | ⬜ |
| `/app/pengingat` | 33 / 48 | reminder_screen | 🟨 form tambah pengingat menerima prefill nama & dosis dari radar atau deep link `?title=&dosage=` |
| `/app/chats` | 32 / 47 | dm_chats_screen | ⬜ |
| `/app/dokter` | 30 / 64 | doctor_dashboard_screen | ⬜ |
| `/app/admin` | 27 / 42 | admin_dashboard_screen | ⬜ |
| `/app/gerakan-tangan` | 26 / 38 | hand_tremor_screen | ⬜ |
| `/app/tes-pendengaran` | 26 / 74 | hearing_screening_screen | ⬜ |
| `/app/skrining-warna` | 25 / 63 | color_vision_screen | ⬜ |
| `/app/pemantauan-kognitif` | 23 / 88 | cognitive_screening_screen | ⬜ |
| `/app/tes-astigmatisme` | 23 / 54 | astigmatism_screen | ⬜ |
| `/komunitas/[id]` | 23 / 28 | post_detail_screen | ⬜ |
| `/app/konsultasi` | 22 / 39 | patient_consultations_screen | ⬜ |
| `/app/log-tekanan-darah` | 22 / 47 | bp_log_screen | ⬜ |
| `/app/antropometri` | 21 / 47 | anthropometry_screen | ⬜ |
| `/app/log-gula-darah` | 20 / 43 | glucose_log_screen | ⬜ |
| `/app/gerakan-janin` | 18 / 40 | fetal_movement_screen | ⬜ |
| `/komunitas/anggota/[id]` | 18 / 21 | member_profile_screen | ⬜ |
| `/app/ringkasan-deteksi` | 17 / 30 | early_detection_summary_screen | ⬜ |
| `/app/deteksi-dini` | 16 / 27 | early_detection_hub_screen | ⬜ |
| `/app/skrining-motorik` | 16 / 37 | motor_screening_screen | ⬜ |
| `/onboarding/profile` | 16 / 48 | medical_profile_wizard_screen | ⬜ |
| `/perkenalan` | 11 / 21 | onboarding_screen | ⬜ |
| `/app/tes-penglihatan-lanjutan` | 9 / 36 | vision_suite_screen | ⬜ |
| `/consent` | 8 / 14 | privacy_consent_screen | ⬜ |
| `/disclaimer-medis` | 8 / 11 | medical_disclaimer_screen | ⬜ |
| `/panduan` | 8 / 11 | guide_screen | ⬜ |
| `/privasi` | 8 / 14 | privacy_policy_screen | ⬜ |
| `/soap/share` | 7 / 24 | shared_soap_screen | ⬜ |
| `/daftar` | 5 / 10 | login_screen | ⬜ |
| `/masuk` | 5 / 10 | login_screen | ⬜ |
| `/atur-ulang-sandi` | 3 / 4 | password_reset_screen | ⬜ |
| `/login` | 3 / 3 | login_screen | ⬜ |
| `/lupa-sandi` | 3 / 3 | password_reset_screen | ⬜ |

## Halaman web yang belum dipetakan ke layar Flutter

- `/internal/uikit` (halaman internal, tidak untuk pengguna)
- `/` (landing publik, Flutter tidak punya halaman landing; isi setara ada di Perkenalan)

## Temuan terverifikasi (endpoint)

Pencocokan otomatis sempat salah: rute yang dipanggil lewat konstanta (`ApiEndpoints.*`), template `${action}`, atau `${base}/${id}` tidak terbaca. Setelah diverifikasi manual:

- `admin/applications`, `admin/applications/{id}/proof`, `admin/doctors`: dipakai Flutter dan web. Bukan celah.
- `reminders/doses/correct`: dipakai keduanya (web lewat `reminder-cloud-sync.ts`). Bukan celah.
- `reminders/doses/confirm`: web tidak memanggilnya. Flutter merekonsiliasi `dose_states` dari respons sinkronisasi. Tidak perlu diubah.
- `profile/medical/skip`: ada di Flutter (`medical_profile_repository*.dart`).
- `screening/history/{id}` (GET/DELETE): dipanggil dengan pola `${base}/${id}` di kedua sisi, perlu dicek per fitur hapus riwayat.
- `measurements/summary`, `lab/dictionary`, `triage/guidelines/sources`: tidak dipakai klien mana pun.
- `notifications/web-subscription`: hanya web (push browser). Belum ada padanan Flutter yang diverifikasi.
- `notifications/web-test`, `notifications/preferences` (web_enabled): hanya web. Flutter tidak memakai Web Push; padanannya adalah kanal Telegram (`telegram/preferences`) yang sudah dipakai kedua sisi.

## Perbaikan yang sudah dilakukan

- **Ekspor rekam medis (UU PDP)**: sebelumnya Flutter hanya menulis state lokal (pesan aktif, SOAP terakhir). Sekarang `buildMedicalCopyJson()` mengambil `chat_history` (daftar percakapan dari server) dan `screening_history` (riwayat dari server), seperti `use-patient-data-rights.ts`. Jika pengambilan gagal, file tidak ditulis. Test: `mobile/test/medical_copy_export_test.dart`.
  - Catatan: web hanya mengambil 50 riwayat skrining pertama (default `limit` backend). Flutter mengikuti perilaku yang sama.

## Audit isolasi multi-akun (mobile)

| Data lokal | Mobile | Web | Status |
|---|---|---|---|
| Vault akun (refresh token) | `healty_vault.json`, kunci per owner | `healty_multi_account_vault_v1:<owner>` | ✅ sejajar |
| Perjalanan klinis | `active_journey_<userId>.json`, TTL 48 jam | `healty_journey_v1` per email | ✅ sejajar |
| Pengingat | `healty_reminders_v1.json` global, dibaca dan disinkron difilter `patientId` | `healty_reminders_v1:<userId>` | ✅ terisolasi lewat filter (berkas tetap satu di disk) |
| Profil ICE | per `patientId` di native | `healty_ice_profile` global | ✅ mobile lebih ketat dari web |
| Feed notifikasi, preferensi, aktivitas | `bantusehat_notifications_<accountId>_v1.json` (sebelumnya global) | `healty_system_notifications_v1`, `healty_notification_prefs_v1`, `healty_feature_activity_v1` global | ✅ mobile diperbaiki; ⚠️ web masih global |
| Peran anggota | direset saat ganti akun | `healty_member_role_v1` global | ⚠️ web masih global |
| Preferensi sertakan profil scan | `bantusehat_scan_include_profile_v1.flag` per perangkat | per perangkat (disengaja) | ✅ sejajar |

Perbaikan mobile: feed notifikasi dan preferensinya kini per akun, dimuat ulang setiap akun aktif berubah (test: `test/notification_account_isolation_test.dart`).
Belum diperbaiki di web: kunci notifikasi, peran anggota, `healty_last_soap_date`, dan `healty_ice_profile` yang masih global.

### Notifikasi pengingat (web ↔ mobile)

- Kanal pengiriman hanya dua: **Web Push (browser ini)** dan **Telegram**. Keduanya memakai backend yang sama. Mobile tidak punya Web Push; kanal Android (tile "Aplikasi Android") masih berupa teks statis dan belum punya alarm native.
- Kategori `telegram` di preferensi feed lokal dihapus di kedua sisi (web: `notification-center-store.ts`, mobile: `NotificationPreferencesEntity`). Preferensi feed sekarang hanya `app`.
- Jendela pengiriman server: 30 menit (cron 5 menit). Alur resmi: [docs/alur-pengingat.md](alur-pengingat.md).
- Belum diverifikasi end-to-end di perangkat: kanal Telegram di Flutter dan tombol "Sudah diminum" di beranda mobile.
