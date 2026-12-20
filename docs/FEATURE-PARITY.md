# Paritas fitur web ↔ Flutter (dokumen induk)

**Ini satu-satunya sumber kebenaran paritas web dan Flutter.** Dokumen lama berikut sudah usang dan hanya dipertahankan sebagai riwayat:
- [mobile-web-parity-inventory.md](mobile-web-parity-inventory.md)
- [mobile-parity-tracker.md](mobile-parity-tracker.md)

Dokumen ini dibuat dari pemeriksaan kode, bukan dari ingatan. Setiap klaim menyebut bukti (berkas, endpoint, atau tes). Jika status di sini berbeda dengan dokumen lain, dokumen ini yang benar.

Tanggal audit: 20 Desember 2026. Acuan: web (`web/src`) untuk aturan dan teks. Flutter (`mobile/lib`) mengikuti web untuk fitur, data, dan aturan. Tata letak dan teks boleh menyesuaikan layar mobile.

---

## 1. Aturan yang wajib sama (ditegakkan oleh pemeriksa)

Jalankan dari root repo:

```bash
python3 scripts/check-parity.py
```

Pemeriksa ini hanya memeriksa drift yang terbukti pernah terjadi. Ia tidak membuktikan paritas penuh. Hasil terakhir: **paritas OK**.

| Aturan | Web | Flutter | Status |
|---|---|---|---|
| Minimal sandi **baru** (daftar dan reset) | `PASSWORD_MIN_LENGTH = 10` (`domain/entities/password-policy.ts`) | `passwordMinLength = 10` (`domain/entities/password_policy.dart`) | ✅ sama |
| Minimal sandi **masuk** (akun lama tidak terkunci) | `PASSWORD_LOGIN_MIN_LENGTH = 6` | `passwordLoginMinLength = 6` | ✅ sama, dipusatkan di konstanta |
| Tiga kotak persetujuan privasi | `consent/consent-screen.tsx` | `widgets/consent/privacy_notice_content.dart` | ✅ teks sama persis |
| Versi pemberitahuan privasi | `2026-11-11-v2` | `2026-11-11-v2` | ✅ sama. Lihat catatan P1 soal isi badan. |
| Email privasi / DPO | `privasi@bantusehat.id` | `privasi@bantusehat.id` | ✅ sama |

Pemeriksa juga menolak literal "minimal N karakter" yang ditulis langsung di alur sandi. Aturan harus datang dari konstanta.

---

## 2. Perbaikan yang dilakukan pada audit ini

| # | Temuan | Dampak | Perbaikan |
|---|---|---|---|
| 1 | Reset sandi menerima 6 karakter di web dan Flutter, padahal daftar wajib 10 | Sandi baru bisa lebih lemah daripada sandi saat daftar | Reset memakai `PASSWORD_MIN_LENGTH` / `passwordMinLength` (10) di form web, layar Flutter, dan repository Flutter (`supabase_auth_repository.dart`) |
| 2 | Hint Flutter tertulis "minimal 8" padahal validasi 10 | Pengguna tertipu oleh teks | Hint memakai konstanta (10) |
| 3 | Placeholder web "Minimal 6 karakter" di form daftar | Sama seperti #2 | Placeholder daftar: "Minimal 10 karakter". Mode masuk: "Kata sandi Anda" |
| 4 | Literal 6 dan 8 tersebar di form masuk | Sulit dijaga | Dipusatkan: `PASSWORD_LOGIN_MIN_LENGTH` dan `passwordLoginMinLength` |
| 5 | **Tiga kotak persetujuan Flutter berbeda dari web**, padahal versi notice sama (`2026-11-11-v2`) | Pengguna yang sama menyetujui teks berbeda di dua platform. Ini risiko kepatuhan | Label Flutter disamakan dengan web |
| 6 | Dokumen lama menyatakan kotak persetujuan "✅ sama" dan email DPO "perlu keputusan" | Keputusan salah bisa dibuat dari dokumen usang | Koreksi di bagian 5 |

Tes yang menjalankan perubahan ini: web `tests/unit/auth`, `supabase-auth-repository`, `auth-usecases`, `account-composition`, `consent`: 58/58 lulus. Flutter `auth_repository_test`, `login_role_choice_test`, `privacy_consent_screen_test`, `patient_consent_repository_test`: lulus. `flutter analyze` pada berkas yang diubah: bersih. `tsc --noEmit`: bersih. `arch:check`: 759 berkas OK.

---

## 3. Endpoint: cakupan dan bukti

Metode: setiap konstanta di `api_endpoints.dart` (Flutter) dan `api-endpoints.ts` (web) dicek apakah dipakai, lalu literal rute dicari di seluruh sumber klien.

| Sisi | Hasil | Catatan |
|---|---|---|
| Flutter | 51 konstanta, **46 dipakai** | Tidak dipakai: `labNormalize`, `labInterpret` (alias lama), `labScanText`, `triageEvaluate`, `webSettingsTelegramUrl`. Kode mati, aman dihapus |
| Web | 29 konstanta, 22 dipakai lewat nama | Tujuh rute dipanggil lewat literal, bukan konstanta: `reminders/sync`, `privacy/consent/withdraw`, `auth/me`, dan lainnya. Rute yang sama dipanggil dua cara. Ini sumber kebingungan (P3) |
| Rute web yang tidak ditemukan di Flutter | **0** setelah pengecekan manual | Rute `admin/*`, `doctor/*`, `dm/*`, `members/*`, `appointments/*`, `me/*` dipakai Flutter lewat `community_repository.dart` (literal `$base/...`, tidak terbaca oleh pencocokan otomatis) |
| Rute Flutter yang tidak ada di web | `auth/reset-password` (Supabase langsung, sama di web lewat Supabase Auth), `triage/chat/history` (dipakai web juga) | Tidak ada gap |

**Kesimpulan endpoint:** tidak ada rute backend yang hanya dipakai salah satu sisi. Yang tersisa adalah kode mati dan inkonsistensi cara memanggil.

Jalur chat streaming: web (`data/chat/chat-client.ts`) dan Flutter (`medical_remote_datasource.dart`) keduanya memanggil `triage/chat/stream`. Terverifikasi dari kode.

---

## 4. Status per halaman web

Legenda:
- ✅ **Terverifikasi**: layar ada, endpoint dipakai kedua sisi, dan aturan atau teks yang relevan dicek.
- 🟡 **Endpoint dan layar setara, belum diaudit per elemen UI.** Ini bukan berarti sudah sama persis.
- 🔴 **Drift terbuka** (lihat bagian 6).
- ➖ **Hanya web, disengaja.**

| Halaman web | Layar Flutter | Status | Bukti / catatan |
|---|---|---|---|
| `/masuk` | `login_screen.dart` | ✅ | Pilihan peran dan alur masuk Google diuji (`login_role_choice_test`). Google memakai mekanisme native, hasilnya sama |
| `/daftar` | `login_screen.dart` mode daftar | ✅ | Sandi 10, peran, pesan sukses dokter |
| `/login` | — | ➖ | Hanya pengalihan ke `/masuk` |
| `/lupa-sandi` | `login_screen.dart` (dialog pemulihan) | 🟡 | Pesan netral dan validasi email dipetakan. Belum diuji ulang |
| `/atur-ulang-sandi` | `password_reset_screen.dart` | ✅ | Minimal 10 di kedua sisi (perbaikan #1) |
| `/perkenalan` | `onboarding_screen.dart` | 🔴 | Judul slide dan label tombol berbeda (lihat P2). Tombol "Lewati" ada |
| `/consent` | `privacy_consent_screen.dart` + `privacy_notice_content.dart` | ✅ untuk kotak; 🔴 untuk badan notice | Kotak sama (perbaikan #5). Isi badan notice belum dibandingkan per paragraf (P1) |
| `/onboarding/profile` | `medical_profile_wizard_screen.dart` | 🟡 | Endpoint `profile/*` dan saran katalog dipakai kedua sisi |
| `/sos` | `emergency_sos_screen.dart`, `domain/entities/emergency_first_aid_guide.dart` | 🟡 | `sos/config`, `sos/validate-phone`, `sos/trigger`, `telegram/*` dipakai kedua sisi. Panduan P3K ada di Flutter |
| `/panduan` | `guide_screen.dart`, `guide_content.dart` | 🟡 | Isi sudah disamakan sebelumnya. Tata letak belum diaudit |
| `/disclaimer-medis` | `medical_disclaimer_screen.dart` | 🟡 | Tiga bagian dan tombol 119 setara |
| `/privasi` | `privacy_policy_screen.dart` | ✅ email, 🟡 isi | Email sama. Isi belum dibandingkan per paragraf |
| `/periksa` | `doctor_handshake_review_screen.dart` | 🟡 | `handshake/create`, `claim`, `complete`, `status` dipakai |
| `/catatan` | `soap_rme_screen.dart` | 🟡 | `soap/preview`, `soap/save`, `soap/export`, `soap/history` dipakai |
| `/soap/share/[token]` | `shared_soap_screen.dart` | 🟡 | Viewer penerima dibuat sebelumnya. Deep link belum ada (P2) |
| `/komunitas` | `community_screen.dart` | 🟡 | Endpoint `community`, `dm`, `members`, `me` dipakai lewat `community_repository.dart` |
| `/komunitas/[id]` | `post_detail_screen.dart` | 🟡 | Komentar, suka, simpan, lapor |
| `/komunitas/anggota/[id]` | `member_profile_screen.dart` | 🟡 | Ikuti, DM |
| `/app` (beranda) | `home_screen.dart`, `patient_dashboard_clone_mobile.dart` | 🟡 | Navigasi Pindai, Radar, Profil dan Detak Jantung ada di Flutter |
| `/app/pengaturan` | `profile_settings_screen.dart` | 🟡 | Endpoint Telegram, notifikasi, privasi, dan akun dipakai di kedua sisi (bagian 3). Pemetaan per elemen belum diaudit |
| `/app/pengingat` | `reminder_screen.dart` | 🟡 | `reminders/sync` dipakai. Prefill dari radar dan deep link ada |
| `/app/pindai`, `/app/scan` | `scanner_hub_screen.dart` | 🟡 | `lab/*`, `skin/*`, `wound/*` dipakai. Deep link `?from=screening` belum diaudit |
| `/app/skrining` | `screening_interview_screen.dart`, `screening_result_screen.dart`, `screening_history_screen.dart` | 🟡 | `screening/modules`, `/next`, `/evaluate`, `history` dipakai |
| `/app/deteksi-dini`, `/app/ringkasan-deteksi` | `early_detection_hub_screen.dart`, `early_detection_summary_screen.dart` | 🟡 | Tidak ada endpoint khusus |
| `/app/radar` | `radar_screen.dart` | 🟡 | `radar/nearby`, `radar/geocode`, `pharmacy/search` dipakai |
| `/app/chat` | `chat_screen.dart` | 🟡 | `triage/chat`, `/stream`, `/history/latest` dipakai |
| `/app/chats` | `dm_chats_screen.dart` | 🟡 | `dm/threads`, `dm/start` dipakai |
| `/app/konsultasi`, `/app/konsultasi/[id]` | `patient_consultations_screen.dart`, `consultation_video_screen.dart` | 🟡 | `appointments/*` dipakai |
| `/app/dokter`, `/dokter/jadwal`, `/dokter/permintaan` | `doctor_dashboard_screen.dart`, `doctor_soap_screen.dart` | 🟡 | `doctor/apply`, `proof`, `slots` dipakai |
| `/app/admin` | `admin_dashboard_screen.dart` | 🟡 | `admin/*` dipakai |
| `/app/antropometri` | `anthropometry_screen.dart` | 🟡 | |
| `/app/log-gula-darah` | `glucose_log_screen.dart` | 🟡 | |
| `/app/log-tekanan-darah` | `bp_log_screen.dart` | 🟡 | |
| `/app/detak-jantung` | `heart_rate_screen.dart` | 🟡 | `measurements` dipakai. Ada di beranda dan pencarian fitur |
| `/app/gerakan-janin` | `fetal_movement_screen.dart` | 🟡 | |
| `/app/gerakan-tangan` | `hand_tremor_screen.dart` | 🟡 | |
| `/app/pemantauan-kognitif` | `cognitive_screening_screen.dart` | 🟡 | |
| `/app/skrining-motorik` | `motor_screening_screen.dart` | 🟡 | |
| `/app/skrining-warna` | `color_vision_screen.dart` | 🟡 | |
| `/app/tes-penglihatan` | `visual_acuity_screen.dart` | 🟡 | |
| `/app/tes-penglihatan-lanjutan` | `vision_suite_screen.dart` | 🟡 | |
| `/app/tes-astigmatisme` | `astigmatism_screen.dart` | 🟡 | |
| `/app/tes-pendengaran` | `hearing_screening_screen.dart` | 🟡 | |
| `/internal/uikit` | — | ➖ | Halaman internal |
| `/` (landing) | — | ➖ | Pemasaran web. Isi setara ada di Perkenalan |

**Ringkasan:** 2 halaman terverifikasi penuh (akses dan reset). 1 kotak persetujuan terverifikasi. Sisanya **endpoint dan layar setara, tetapi belum diaudit per elemen**. Audit elemen adalah pekerjaan berikutnya (P2).

---

## 5. Koreksi terhadap dokumen lama

| Klaim lama | Status sebenarnya |
|---|---|
| Kotak persetujuan Flutter "✅ sama dengan web" (inventory, bagian H) | **Salah.** Label berbeda sampai audit ini. Sudah diperbaiki |
| Email DPO Flutter `privacy@healty.co.id` "perlu keputusan" (inventory B4) | **Sudah sama** (`privasi@bantusehat.id`). Keputusan tidak diperlukan |
| Minimal sandi Flutter 8 karakter (inventory A2 dan A3) | Salah. Daftar 10, masuk 6, reset sekarang 10 |
| Tracker: halaman "⬜ belum diaudit" | Masih benar untuk bagian 4 yang bertanda 🟡 |

---

## 6. Yang masih terbuka

### P1. Kepatuhan dan keamanan

1. **Isi badan pemberitahuan privasi** (`/consent` dan `/privasi`) belum dibandingkan per paragraf. Versi sama tetapi teks bisa berbeda. Pekerjaan: bandingkan `privacy-notice` web dengan `privacy_notice_content.dart` dan `privacy_policy_screen.dart`.
2. **Kebijakan sandi di Supabase Auth** (dashboard) harus minimal 10 karakter. Aturan aplikasi tidak menggantikan aturan server. **Tindakan Anda di dashboard Supabase.** Tidak bisa diverifikasi dari kode.
3. **Email dukungan `support@healty.co.id`** di `clinical_info_screen.dart` tidak punya padanan di web. Perlu keputusan: pakai `bantusehat.id` atau dihapus.

### P2. Paritas fitur

4. Deep link tautan SOAP (`/soap/share#token=`) belum membuka aplikasi. Butuh intent-filter HTTPS dan `assetlinks.json` di domain web.
5. Parameter web `?peran=dokter` dan `mode=register` belum diterima Flutter dari luar.
6. Onboarding Flutter: judul slide dan label tombol berbeda dari `/perkenalan`.
7. Nudge "belum pernah buka fitur X" (7 fitur) dan lencana channel notifikasi belum ada di Flutter.
8. Preferensi kategori notifikasi web (channel × medication/community/engagement) belum ada di Flutter.
9. Notifikasi OS untuk saran engagement belum dikirim Flutter.
10. Audit elemen UI untuk seluruh bagian 🟡.

### P3. Kebersihan (agar tidak membingungkan)

11. Hapus kode mati Flutter: `labNormalize`, `labInterpret`, `labScanText`, `triageEvaluate`, `webSettingsTelegramUrl`.
12. Pilih satu cara memanggil rute di web: konstanta di `api-endpoints.ts`, atau literal. Saat ini campuran.
13. Komentar `web/src/core/network/api-endpoints.ts` menyebut "Cermin api_endpoints.dart", padahal hanya subset. Perbaiki komentar atau lengkapi.
14. Web masih menyimpan kunci notifikasi, peran anggota, `healty_last_soap_date`, dan `healty_ice_profile` secara global (tidak per akun). Flutter sudah per akun.
15. Method repository tak terpakai UI: `searchMembers`, `fetchDoctors`, `fetchMySlotsTyped`, `fetchAppointmentDetailTyped`, `comment`, `like`.

### Verifikasi di perangkat (belum dilakukan)

Alur baru (pemilih peran, pengalihan dashboard, viewer SOAP, onboarding, persetujuan) belum diuji di perangkat dengan akun uji. Kamera, sensor, GPS, notifikasi, dan video call juga belum diuji langsung.

---

## 7. Cara menjaga dokumen ini tetap benar

1. Setiap perubahan aturan (sandi, persetujuan, batas input, endpoint) wajib menjaga `python3 scripts/check-parity.py` tetap OK.
2. Jika menambah rute web atau layar Flutter, tambahkan baris di bagian 4 pada commit yang sama.
3. Jika menambah konstanta endpoint, pakai konstanta di kedua sisi, bukan literal.
4. Jika mengubah teks hukum (persetujuan, privasi), ubah web dan Flutter pada commit yang sama, lalu naikkan versi notice.
5. Sebelum menyatakan "sama", sebutkan bukti: berkas, endpoint, atau tes. Kata "sama" tanpa bukti tidak boleh masuk dokumen ini.
