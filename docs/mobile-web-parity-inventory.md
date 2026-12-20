# Inventaris fitur web vs mobile (Flutter)

> **USANG (20 Des 2026).** Dokumen ini berisi klaim yang sudah terbukti salah, misalnya kotak persetujuan "sama" (bagian H) dan email DPO "perlu keputusan" (bagian B4). Sumber kebenaran sekarang: [FEATURE-PARITY.md](FEATURE-PARITY.md). Jangan pakai dokumen ini untuk memutuskan status paritas.

Dokumen ini memecah setiap halaman web (`web/src/app/**/page.tsx`) menjadi daftar fitur,
lalu mencocokkannya dengan layar Flutter (`mobile/lib/presentation/screens/`).
Urutan: dari halaman paling kecil ke yang paling besar.

Legenda status:
- ✅ **Sama**: fitur dan alurnya setara.
- ⚠️ **Beda**: ada, tapi teks, aturan, alur, atau isi berbeda.
- ❌ **Tidak ada**: hanya di web.
- ➕ **Hanya mobile**: ada di Flutter, tidak ada di web.

Kolom "Sistem" mencatat perbedaan di data, API, atau aturan bisnis, bukan sekadar tampilan.

---

## A. Akses & akun

### A1. `/login` (redirect ke `/masuk`)
Web: halaman redirect (`app/login/page.tsx`, 5 baris). Tidak ada fitur sendiri.
Mobile: tidak relevan.

### A2. `/masuk` — masuk akun
Web: `presentation/auth/login-form*.tsx`, `use-login-form.ts`
Mobile: `login_screen.dart`

| # | Fitur web | Mobile | Status | Catatan sistem |
|---|---|---|---|---|
| 1 | Form masuk email + kata sandi | `login_screen.dart` | ✅ | |
| 2 | Tampilkan / sembunyikan kata sandi | `login_screen.dart` | ✅ | |
| 3 | Masuk dengan Google | `login_screen.dart` ("Lanjutkan dengan Google") | ⚠️ | Web: alur OAuth via `oauth-hash-handler.tsx`. Mobile: Google native (`native_google_identity_provider.dart`). Mekanisme beda, hasil sama. |
| 4 | Tautan "Lupa kata sandi?" | `login_screen.dart` | ✅ | Mobile memakai alur pemulihan di layar masuk. Web pindah ke halaman `/lupa-sandi`. |
| 5 | Pindah ke mode daftar ("Belum punya akun? Daftar") | `login_screen.dart` | ✅ | |
| 6 | Pilih peran: "Pasien / Umum" atau "Dokter / Tenaga Medis" | ❌ | ❌ | Web menentukan peran saat mendaftar (`registerRole`). Mobile tidak punya pemilih peran. Lihat A3. |
| 7 | Tombol "Darurat Medis? Panggil 119" | `login_screen.dart` ("Buka bantuan darurat") | ✅ | Mobile membuka SOS tanpa login. |
| 8 | Tautan "Baru di sini? Kenalan dengan Bino dulu" | ❌ | ❌ | Mobile punya onboarding Bino di awal, tapi tidak ada tautan ulang dari layar masuk. |
| 9 | Pesan error masuk | `login_screen.dart` | ⚠️ | Teks berbeda. |
| 10 | Validasi kata sandi minimal **6** karakter | `login_screen.dart` minimal **8** | ⚠️ | **Sistem:** akun dengan kata sandi 6–7 karakter bisa masuk di web tapi ditolak di Flutter. Perlu disamakan. |
| 11 | Mode "Selamat datang kembali" / "Buat akun Anda" | `login_screen.dart` | ✅ | |
| 12 | Panduan "Sesi disimpan di perangkat…" | `login_screen.dart` | ➕ | |
| 13 | Pengaturan server (`Pengaturan Server`) | `login_screen.dart` | ➕ | Hanya mobile (konfigurasi endpoint). |

### A3. `/daftar` — daftar akun
Web: `presentation/auth/login-form*.tsx` mode `register`, `use-login-form.ts`, `domain/usecases/sign-up-patient.ts`
Mobile: `login_screen.dart` mode "Buat akun"

| # | Fitur web | Mobile | Status | Catatan sistem |
|---|---|---|---|---|
| 1 | Form daftar: email + kata sandi | `login_screen.dart` | ✅ | |
| 2 | Pemilih peran pendaftaran: Pasien atau Dokter | ❌ | ❌ | **Sistem:** web punya `?peran=dokter` yang membuka mode dokter, lalu setelah masuk diarahkan ke `/app/dokter?onboarding=1`. Mobile tidak punya alur ini. |
| 3 | Validasi kata sandi minimal 8 karakter | `login_screen.dart` minimal 8 | ✅ | Sama dengan `sign-up-patient.ts`. |
| 4 | Pesan konfirmasi email setelah daftar | `login_screen.dart` | ✅ | |
| 5 | Pesan sukses khusus dokter ("…lengkapi verifikasi STR/SIP di Dashboard Dokter") | ❌ | ❌ | Ikut dari poin 2. |

### A4. `/lupa-sandi` — pemulihan kata sandi
Web: `presentation/auth/recover-password-form.tsx`
Mobile: dialog pemulihan di `login_screen.dart`

| # | Fitur web | Mobile | Status | Catatan sistem |
|---|---|---|---|---|
| 1 | Input email + kirim tautan pemulihan | `login_screen.dart` | ✅ | |
| 2 | Validasi format email | `login_screen.dart` | ✅ | |
| 3 | Pesan netral "Jika email terdaftar…" | `login_screen.dart` | ✅ | Sama-sama tidak membocorkan email terdaftar. |
| 4 | Tautan "Kembali ke Halaman Masuk" | `login_screen.dart` | ✅ | |

### A5. `/atur-ulang-sandi` — atur kata sandi baru (dari tautan email)
Web: `presentation/auth/reset-password-form.tsx`
Mobile: `password_reset_screen.dart`

| # | Fitur web | Mobile | Status | Catatan sistem |
|---|---|---|---|---|
| 1 | Input kata sandi baru + konfirmasi | `password_reset_screen.dart` | ✅ | |
| 2 | Tampilkan / sembunyikan kata sandi | `password_reset_screen.dart` | ✅ | |
| 3 | Validasi minimal **6** karakter | `password_reset_screen.dart` minimal **8** | ⚠️ | **Sistem:** sama dengan A2 poin 10. Web juga menulis "minimal 6" di UI. |
| 4 | Pesan link kedaluwarsa, minta tautan baru | `password_reset_screen.dart` | ✅ | |
| 5 | Pesan sukses lalu kembali ke masuk | `password_reset_screen.dart` | ✅ | |

### A6. `/perkenalan` — onboarding Bino (sebelum masuk/daftar)
Web: `presentation/onboarding/bino-onboarding-experience.tsx`, `bino-onboarding-sections.tsx`
Mobile: `onboarding_screen.dart`

| # | Fitur web | Mobile | Status | Catatan sistem |
|---|---|---|---|---|
| 1 | Slide 1 "Halo, aku Bino!" | `onboarding_screen.dart` | ✅ | |
| 2 | Slide 2 "Ceritakan Keluhanmu" | `onboarding_screen.dart` | ✅ | |
| 3 | Slide 3 "Baca Lab, Kulit & Luka" | `onboarding_screen.dart` "Pindai Lebih Cerdas" | ⚠️ | Judul dan isi slide beda. |
| 4 | Slide 4 "Siap Saat Dibutuhkan" | `onboarding_screen.dart` | ✅ | |
| 5 | Slide 5 "Data Aman & Terkendali" | `onboarding_screen.dart` "Aman & Terkendali" | ⚠️ | Judul beda. |
| 6 | Tombol "Lanjut →" dan "← Sebelumnya" | `onboarding_screen.dart` | ⚠️ | Perlu dicek: "Sebelumnya" di Flutter. |
| 7 | Tombol "Lewati" | ❌ | ❌ | Tidak ditemukan di layar onboarding Flutter. |
| 8 | Tombol "Daftar Akun" | `onboarding_screen.dart` "Mulai & Masuk Sekarang" | ⚠️ | Label dan tujuan berbeda. |
| 9 | Tombol "Unduh APK" / "APK belum tersedia" | ❌ | ➕/❌ | Web only: unduh APK. Tidak relevan di aplikasi Android. |
| 10 | "Darurat Medis? Akses SOS 119 Tanpa Login" | `onboarding_screen.dart` | ✅ | |

### A7. `/consent` — persetujuan privasi (wajib sebelum fitur kesehatan)
Web: `app/consent/page.tsx`, `presentation/consent/consent-screen.tsx`
Mobile: `privacy_consent_screen.dart`

| # | Fitur web | Mobile | Status | Catatan sistem |
|---|---|---|---|---|
| 1 | Status persetujuan: "Persetujuan Aktif" / "Menunggu Persetujuan" | `privacy_consent_screen.dart` | ✅ | |
| 2 | Checkbox 1: sudah membaca pemberitahuan privasi | `privacy_consent_screen.dart` | ✅ | |
| 3 | Checkbox 2 web: setuju data kesehatan (keluhan, hasil lab, foto medis) hanya untuk layanan klinis | `privacy_consent_screen.dart`: "…diproses untuk fitur skrining dan riwayat akun." | ⚠️ | **Sistem / hukum:** teks persetujuan berbeda. Web menyebut "layanan klinis", Flutter "fitur skrining dan riwayat akun". |
| 4 | Checkbox 3 web: AI adalah CDSS, bukan pengganti diagnosis dokter | ❌ | ❌ | Tidak ada di Flutter. |
| 5 | Checkbox 3 Flutter: AI bisa diproses oleh Google Gemini | ❌ | ➕ | Hanya di Flutter. Tidak ada di web. **Perlu keputusan:** yang mana yang benar? |
| 6 | Tombol "Lanjutkan ke Aplikasi" | `privacy_consent_screen.dart` "Saya setuju dan lanjut" | ⚠️ | Label beda. |
| 7 | Tombol "Keluar Akun" | `privacy_consent_screen.dart` "Keluar dari akun" | ✅ | |
| 8 | Tautan "Darurat Medis? Panggil 119" | `privacy_consent_screen.dart` "Buka bantuan darurat" | ✅ | |
| 9 | Hapus akun dengan konfirmasi ketik "HAPUS AKUN" | `privacy_consent_screen.dart` | ✅ | |
| 10 | Tombol "Hapus Permanen" | `privacy_consent_screen.dart` | ✅ | |
| 11 | Pesan "Tidak dapat dihapus … tidak dapat dibatalkan" | `privacy_consent_screen.dart` | ✅ | |
| 12 | Tombol "Saya tidak setuju — keluar" | `privacy_consent_screen.dart` | ➕ | Hanya mobile. |

### A8. `/onboarding/profile` — wizard profil medis (7 langkah)
Web: `presentation/profile/medical-profile-onboarding-wizard.tsx`, `medical-profile-form.tsx`, `medical-tag-selector.tsx`
Mobile: `medical_profile_wizard_screen.dart`, `medical_profile_sheet.dart`

| # | Fitur web | Mobile | Status | Catatan sistem |
|---|---|---|---|---|
| 1 | Langkah 1: Nama lengkap | ✅ | | |
| 2 | Langkah 2: Tanggal lahir dan jenis kelamin | ✅ | | |
| 3 | Langkah 3: Nomor HP, langsung dipakai untuk pengingat Telegram | ✅ | | Mobile: "Nomor HP (terdaftar di Telegram)". |
| 4 | Langkah 4: Kontak darurat dan alamat (opsional) | ✅ | | |
| 5 | Langkah 5: Alergi, dengan saran dari katalog | ✅ | | Repository ke `/profile/suggestions` ada (`medical_profile_repository_impl.dart`). |
| 6 | Langkah 6: Kondisi kronis, dengan saran | ✅ | | Sama seperti poin 5. |
| 7 | Langkah 7: Obat rutin, dengan pencarian BPOM/RxTerms | ⚠️ | | Web menulis "Cari dari database obat BPOM/RxTerms". Pastikan Flutter juga mencari, bukan hanya input manual. |
| 8 | "Lewati semua" dan "Lewati langkah ini" | ✅ | | |
| 9 | "Simpan & Masuk" di langkah terakhir | ✅ | | |
| 10 | Pesan "Menyiapkan profil medis Anda…" | ✅ | | |
| 11 | Pesan enkripsi AES-256-GCM | ✅ | | |
| 12 | Tombol "Simpan Profil Medis" di form (edit di Pengaturan) | ❔ | | Belum diverifikasi label-nya di `medical_profile_sheet.dart`. |

---

## B. Halaman publik & SOS

### B1. `/sos` — SOS 119 & kartu ICE
Web: `presentation/sos/*` (countdown, kirim SOS, template pesan, kontak darurat, brankas ICE)
Mobile: `emergency_sos_screen.dart`, `HealtyEmergencyTileService.kt`

| # | Fitur web | Mobile | Status | Catatan sistem |
|---|---|---|---|---|
| 1 | Panggil 119 langsung (`tel:119`) | `emergency_sos_screen.dart` "Buka Telepon • 119" | ✅ | |
| 2 | Kartu ICE (golongan darah, alergi, penyakit, kontak darurat) | `emergency_sos_screen.dart` | ✅ | Web: "Brankas ICE Offline Terenkripsi". Mobile: "Data disimpan terenkripsi di perangkat ini". |
| 3 | Kirim SOS dengan countdown (batalkan jika tidak sengaja) | `emergency_sos_screen.dart` | ✅ | Endpoint `sos/trigger` dipakai. |
| 4 | Validasi nomor kontak darurat | `sos/validate-phone` dipakai | ✅ | |
| 5 | Konfigurasi template & pengaturan SOS | `sos/config` dipakai | ✅ | |
| 6 | Kirim pesan ke Telegram + lokasi GPS | `telegram/*` dan `sos/trigger` dipakai | ✅ | |
| 7 | Quick Settings tile SOS (Android) | `HealtyEmergencyTileService.kt` | ✅ | |
| 8 | Bypass layar login saat darurat | Layar "Buka bantuan darurat" tersedia dari layar masuk | ✅ | |
| 9 | Panduan P3K (CPR, tersedak, pendarahan, anafilaksis, kejang) | `emergency_first_aid_guide.dart` | ✅ | Ditambahkan di sesi ini. |

Endpoint SOS dan Telegram: 8 dari 8 dipakai di Flutter. Tidak ada gap endpoint.

### B2. `/panduan` — panduan & edukasi
Web: `app/panduan/page.tsx` (147 baris)
Mobile: `guide_screen.dart` (109 baris) + `domain/entities/guide_content.dart` (139 baris)

| # | Fitur web | Mobile | Status | Catatan sistem |
|---|---|---|---|---|
| 1 | Arti kode warna triase (3 prioritas) | `guide_content.dart` | ✅ | Isi sama. |
| 2 | Panduan 6 modul fitur | `guide_content.dart` | ✅ | |
| 3 | Tips foto scanner (LabScan, DermaScan, WoundScan) | `guide_content.dart` | ✅ | |
| 4 | Tombol darurat 119 | `guide_screen.dart` | ✅ | |
| 5 | Susunan tampilan | `guide_screen.dart` | ⚠️ | Layout beda; belum diaudit visual. |

### B3. `/disclaimer-medis` — disclaimer medis
Mobile: `medical_disclaimer_screen.dart` (port di sesi ini)
Status: ✅ isi tiga bagian dan tombol 119 setara. Belum diverifikasi di perangkat.

### B4. `/privasi` — kebijakan privasi
Mobile: `privacy_policy_screen.dart` (port di sesi ini)
Status: ⚠️ isi setara, tetapi email DPO belum sama. Web: `privasi@bantusehat.id`. `clinical_info_screen.dart`: `privacy@healty.co.id`. **Perlu keputusan** email mana yang benar.

### B5. `/` (landing) dan `/periksa`
- `/` landing: web-only (halaman pemasaran). Tidak ada padanan di mobile. ➕/❌ tidak relevan.
- `/periksa`: alur handshake dokter (`PeriksaPageClient`). Mobile: `doctor_handshake_review_screen.dart` dan `doctor_handshake_repository_impl.dart`. ✅ endpoint `handshake/*` dipakai.

---

## C. Akses SOAP & berbagi (gap nyata)

### C1. `/soap/share/{token}` — lihat SOAP yang dibagikan (penerima)
Web: `presentation/soap/shared-soap-screen.tsx` (viewer publik via token), endpoint `GET /soap/share/{token}`
Mobile: ❌ tidak ada layar penerima dan tidak ada deep link untuk token.
- `soap_share_card.dart` hanya membuat/menyalin tautan (sisi pengirim).
- **Gap:** penerima yang membuka tautan di Flutter tidak bisa melihat SOAP.

### C2. `/catatan` — SOAP & catatan klinis
Web: `presentation/soap/soap-screen.tsx`. Mobile: `soap_rme_screen.dart`. Status ✅ pada level layar. Belum diaudit tiap elemen.

---

## D. Hasil koreksi sebelumnya

Sebelumnya saya menulis bahwa fitur community, DM, dokter, admin, dan members tidak ada di Flutter. **Itu salah.** Endpoint-nya ada di `mobile/lib/data/repositories/community_repository.dart`, termasuk:
- `admin/*` (applications, doctors, reports, comment-reports, audit, usage)
- `dm/*` (threads, messages, read, decision, blocks, start)
- `doctor/*` (apply, proof, slots, bulk)
- `members/*` (search, follow, posts)
- `me/saved`, `me/liked`, `me/following/posts`, `me/username`

Layar pendukungnya: `community_screen.dart`, `post_detail_screen.dart`, `member_profile_screen.dart`, `dm_chats_screen.dart`, `chat_screen.dart`, `doctor_dashboard_screen.dart`, `admin_dashboard_screen.dart`.

---

## E. Notifikasi

- Web push (`web/src/data/notifications/web-push-client.ts`): ⚠️ mekanisme browser (PushManager). Mobile memakai notifikasi native. Hasil sama, mekanisme beda, bukan gap fitur.
- `notifications/status` dan `notifications/preferences`: dipakai di Flutter (2 dan 1 pemanggil).

---

## F. Halaman yang punya padanan layar, detail UI belum diaudit

Untuk halaman berikut, layar Flutter ada dan endpoint web dipakai. Belum saya cek string dan alur per elemen. Status: "layar ada", bukan "sama".

| Halaman web | Layar Flutter |
|---|---|
| `/app` (beranda) | `home_screen.dart`, `patient_dashboard_clone_mobile.dart` |
| `/app/pengaturan` | `profile_settings_screen.dart` |
| `/app/pengingat` | `reminder_screen.dart` |
| `/app/pindai`, `/app/scan` | `scanner_hub_screen.dart` |
| `/app/skrining` | `screening_interview_screen.dart`, `screening_result_screen.dart`, `screening_history_screen.dart` |
| `/app/deteksi-dini`, `/app/ringkasan-deteksi` | `early_detection_hub_screen.dart`, `early_detection_summary_screen.dart` |
| `/app/radar` | `radar_screen.dart` |
| `/app/chat` | `chat_screen.dart` |
| `/app/chats` | `dm_chats_screen.dart` |
| `/app/konsultasi`, `/app/konsultasi/[id]` | `patient_consultations_screen.dart`, `consultation_video_screen.dart` |
| `/app/antropometri` | `anthropometry_screen.dart` |
| `/app/log-gula-darah` | `glucose_log_screen.dart` |
| `/app/log-tekanan-darah` | `bp_log_screen.dart` |
| `/app/detak-jantung` | `heart_rate_screen.dart` |
| `/app/gerakan-janin` | `fetal_movement_screen.dart` |
| `/app/gerakan-tangan` | `hand_tremor_screen.dart` |
| `/app/pemantauan-kognitif` | `cognitive_screening_screen.dart` |
| `/app/skrining-motorik` | `motor_screening_screen.dart` |
| `/app/skrining-warna` | `color_vision_screen.dart` |
| `/app/tes-penglihatan` | `visual_acuity_screen.dart` |
| `/app/tes-penglihatan-lanjutan` | `vision_suite_screen.dart` |
| `/app/tes-astigmatisme` | `astigmatism_screen.dart` |
| `/app/tes-pendengaran` | `hearing_screening_screen.dart` |
| `/komunitas`, `/komunitas/[id]`, `/komunitas/anggota/[id]` | `community_screen.dart`, `post_detail_screen.dart`, `member_profile_screen.dart` |
| `/dokter` | `doctor_dashboard_screen.dart`, `doctor_soap_screen.dart` |
| `/admin` | `admin_dashboard_screen.dart` |

---

## G. Ringkasan dan keputusan yang dibutuhkan

**Sudah sama (layar + endpoint):** SOS & ICE, panduan, disclaimer, privasi (isi), inti tes & skrining, log, radar, pengingat, SOAP, community/DM/dokter/admin (endpoint dan layar), wizard profil medis (termasuk saran katalog).

**Gap nyata yang sudah terverifikasi:**
1. **Kata sandi**: 6 karakter di web (masuk, reset) vs 8 karakter di Flutter (masuk, reset). Aturan harus disamakan.
2. **Persetujuan privasi, isi**: web memakai pernyataan CDSS dan "layanan klinis". Flutter memakai pernyataan Google Gemini. Ini masalah hukum, perlu keputusan teks mana yang benar.
3. **Daftar sebagai dokter**: web punya pemilih peran dan `?peran=dokter`. Flutter punya pemilih peran di halaman masuk, dan tombol daftar dokter di viewer SOAP (lihat K). Tautan web `?peran=dokter` belum diterima dari luar.
4. **Penerima SOAP via token**: viewer `/soap/share/{token}` dan deep link tidak ada di Flutter.
5. **Lewati onboarding**: web punya "Lewati". Flutter tidak punya tombol ini.
6. **Email DPO**: `privasi@bantusehat.id` (web) vs `privacy@healty.co.id` (Flutter). Perlu keputusan.

**Mekanisme berbeda, bukan gap fitur:** web push vs notifikasi native; landing page dan tombol unduh APK (web-only).

**Belum diaudit sampai level elemen:** seluruh bagian F. Dokumen ini belum memenuhi permintaan "list semua fitur sampai ke tiap elemen". Perlu audit per halaman lanjutan sebelum redesign.

---

## H. Pembaruan: hasil sinkronisasi

Blok ini menggantikan status lama di atas untuk item yang disebut. Web dipakai sebagai acuan.

| Item | Sebelumnya | Sekarang | Lokasi |
|---|---|---|---|
| Kotak persetujuan privasi (3 pernyataan) | Teks Flutter berbeda dari web | ✅ Sama dengan web | `privacy_consent_screen.dart` |
| Label tombol persetujuan dan keluar | "Saya setuju dan lanjut", "Keluar dari akun" | ✅ "Setujui & Lanjutkan", "Keluar Akun" | `privacy_consent_screen.dart` |
| Versi notice persetujuan | Sama (`2026-11-11-v2`) di backend, web, Flutter | ✅ Tidak berubah | – |
| Kata sandi saat masuk | Tidak divalidasi panjangnya | ✅ Minimal 6 (sama dengan web) | `login_screen.dart` |
| Kata sandi saat daftar | 8 | ✅ 8 (sama dengan `sign-up-patient.ts`) | `login_screen.dart` |
| Kata sandi saat reset | 8 | ✅ 6 (sama dengan web) | `password_reset_screen.dart`, `supabase_auth_repository.dart` |
| Email DPO | `privacy@healty.co.id` | ✅ `privasi@bantusehat.id` | `clinical_info_screen.dart` |
| Pemilih peran saat daftar | Tidak ada | ✅ Pasien / Dokter (hanya saat mode daftar) | `login_screen.dart` |
| Pesan sukses daftar dokter | Tidak ada | ✅ Teks sama dengan web | `login_screen.dart` |
| Pengalihan setelah masuk sesuai peran | Tidak ada | ✅ admin → dashboard admin; doctor/doctor_applicant → dashboard dokter; akun baru dokter → dashboard dokter | `role_landing_resolver.dart`, `role_landing_gate.dart`, `healty_app.dart` |
| Tombol "Lewati" di onboarding | Dikira tidak ada (koreksi: sudah ada) | ✅ Sudah ada sejak awal | `onboarding_screen.dart` |
| Tombol "← Sebelumnya" di onboarding | Tidak ada | ✅ Ditambahkan | `onboarding_screen.dart` |
| Indikator slide bisa diklik | Tidak bisa | ✅ Bisa diklik, sama dengan web | `onboarding_screen.dart` |
| Viewer SOAP bersama (penerima) | Tidak ada | ✅ Dibuat, dibuka lewat tempel tautan di Portal Dokter (ikon tautan) | `shared_soap_screen.dart`, `doctor_dashboard_screen.dart` |
| Simpan SOAP bersama ke riwayat dokter | Tidak ada | ✅ `POST /soap/share/{token}/save` | `shared_soap_repository_impl.dart` |
| Parser token tautan | – | ✅ Menerima `#token=`, `?token=`, atau token mentah | `soap_share_token_parser.dart` |

**Verifikasi:** `flutter analyze` bersih. `flutter test`: 475 test lulus, termasuk test baru untuk parser token, peran, dan viewer SOAP bersama (`test/shared_soap_screen_test.dart`, `test/role_landing_and_soap_share_test.dart`).

### Yang belum disinkronkan

1. **Deep link tautan SOAP** (`https://…/soap/share#token=…` membuka aplikasi langsung). Belum ada intent-filter HTTPS dan belum ada penerima link di Android. Saat ini penerima menempel tautan di Portal Dokter. Memerlukan `assetlinks.json` di domain web agar Android bisa verifikasi.
2. **Daftar dokter dari viewer SOAP**: sudah ada di Flutter (lihat K). Setelah daftar, halaman kembali ke viewer. Belum diuji di perangkat.
3. **Parameter `?peran=dokter` dan `mode=register` dari tautan web**. Flutter tidak menerima parameter ini dari luar.
4. **Email dukungan di panduan disclaimer** (`support@healty.co.id`). Web tidak punya padanan, sehingga belum bisa diverifikasi.
5. **Inkonsistensi web sendiri**: minimal kata sandi saat daftar 8, tetapi form masuk dan reset 6. Flutter mengikuti web per layar. Jika ingin satu aturan, perbaiki di web dulu.
6. **Audit elemen (bagian F)** belum selesai. Layar sudah ada, tetapi string dan alur tiap elemen belum dicek satu per satu.
7. **Verifikasi di perangkat** belum dilakukan untuk fitur baru: pemilih peran, pengalihan dashboard, viewer SOAP, dan onboarding.

## I. Pembaruan: audit akses komunitas, Telegram, dan notifikasi

### Akses fitur (sudah terjangkau dari UI)

| Area | Jalur di Flutter | Status |
|---|---|---|
| Komunitas: feed semua/diikuti/tersimpan/disukai | Tab Komunitas (`community_screen.dart`) | Ada |
| Komunitas: detail post, komentar, like, simpan, lapor | `post_detail_screen.dart` | Ada |
| Komunitas: profil anggota, ikuti dokter, DM | `member_profile_screen.dart` | Ada |
| Komunitas: cari anggota | `member_search_sheet.dart` dibuka dari `community_screen.dart` | Ada |
| Komunitas: direktori dokter | `fetchDoctorsTyped` di tab Komunitas | Ada |
| Dashboard dokter, slot, SOAP, konsultasi | `doctor_dashboard_screen.dart` | Ada |
| Dashboard admin (aplikasi, dokter, laporan, audit, usage) | `admin_dashboard_screen.dart` | Ada |
| Konsultasi pasien dan video | `patient_consultations_screen.dart`, `consultation_video_screen.dart` | Ada |
| Telegram: tes, toggle, simpan nomor, lepas tautan | `profile_settings_screen.dart` | Ada |
| Telegram: tautkan akun | Tombol "Login with Telegram (via Browser)" membuka halaman web. Sekarang tampil tanpa harus menyimpan nomor HP dulu, sama seperti web (lihat K) | Ada (lewat web) |

Hasil audit `reach2.py` (48/48 layar terjangkau dari `main.dart`) hanya over-approximation berbasis referensi nama kelas. Bukti akses nyata ada di tabel ini.

### Gap yang diperbaiki

| Gap | Perbaikan |
|---|---|
| `recordFeatureActivity` tidak pernah dipanggil, sehingga analyzer inaktivitas selalu menganggap fitur belum dipakai | Dipanggil di `initState` `screening_result_screen.dart` (`screening`), `early_detection_hub_screen.dart` (`early_detection`), `soap_rme_screen.dart` (`soap`), `reminder_screen.dart` (`reminders`) |

### Yang belum disinkronkan

- Nudge "Kamu belum pernah buka fitur X" dari web (7 fitur: skrining, chat, pindai, radar, catatan, komunitas, pengingat) belum ada di Flutter. Flutter hanya punya tiga nudge inaktivitas (deteksi dini, skrining, SOAP). Perlu pelacakan `visitedFeatures` per fitur.
- Preferensi kategori web (matriks channel × medication/community/engagement) belum ada. Flutter hanya punya toggle channel dan ambang hari. Web menyimpannya lokal, bukan di server.
- Rute notifikasi web (`/app/komunitas`, `/app/pindai`, `/app/radar`, `/app/catatan`, `/app/skrining`, `/app/chat`) belum semuanya dipetakan di bell Flutter. Bell Flutter hanya menangani `chat`, `soap`, `early_detection`, `screening`, `reminders`.
- Method repository yang tidak dipakai UI: `searchMembers`, `fetchDoctors`, `fetchMySlotsTyped`, `fetchAppointmentDetailTyped`, `comment`, `like`. Perlu diputuskan apakah dihapus atau dipasang.

## J. Sinkronisasi sistem notifikasi (selesai)

Sumber kebenaran: `web/src/data/notifications/notification-center-store.ts` dan `web/src/presentation/notifications/notification-bell.tsx`.

| Aspek | Web | Flutter (sekarang) |
|---|---|---|
| Daftar fitur yang dilacak (7) | `TRACKABLE_FEATURES` | `trackableFeatures` (kunci, path, label, hint identik) |
| Pencatatan kunjungan | Setiap pindah halaman pasien (`use-shell-session.ts`) | `setTabIndex` (tab pasien ke path web), layar Skrining/Skrining hub, Catatan, Pengingat, dan `/app` saat masuk atau aplikasi kembali aktif |
| Rotasi buka aplikasi | `previousAppOpenAt` dirotasi setelah jeda > 30 menit | Sama (`recordFeatureVisit`) |
| Nudge "sudah N hari belum buka" | Jeda >= 2 hari, tidak dobel saat masih ada yang belum dibaca | Sama (`EngagementAnalyzer`) |
| Nudge "belum pernah buka fitur X" | Fitur pertama yang belum dikunjungi, tidak dobel per href | Sama |
| Pemicu analisis | Tombol "Analisis" di bell | Tombol "Analisis" di bell dan "Analisis" di Pengaturan (bukan lagi otomatis) |
| Preferensi | `app` dan `telegram` × `medication`/`community`/`engagement`, default identik | Sama. Toggle Pengaturan "Notifikasi In-App Sistem" memetakan ke `app.engagement` |
| Rute notifikasi | `href` path web | `href` path web; bell memetakan ke tab atau layar (Skrining, Pengingat) |
| Format data | `channel`, `category`, `href`, `createdAt`, `read` | Sama. Data lama tanpa `channel` dibuang |

Catatan yang masih berbeda:
- Web menampilkan lencana channel dengan `getBadgeStyle`. Flutter belum memakai lencana channel.
- Web mengirim notifikasi browser (`dispatchBrowserNotification`). Flutter belum mengirim notifikasi OS untuk saran engagement.
- Toggle "Notifikasi Flutter native" (alarm lokal) belum disinkronkan ke `app.medication`. Web menyamakannya dengan toggle web push.
- Telegram engagement (`telegram.engagement`) default false di kedua sisi, tetapi preferensi channel Telegram di web hanya tersimpan lokal dan belum dipakai pengiriman.

## K. Pembaruan: jalur akses yang ditambahkan

| Item | Sebelumnya | Sekarang | Lokasi |
|---|---|---|---|
| Notifikasi di header | Hanya ikon lonceng | Berlabel "Notifikasi" dengan badge jumlah | `notification_bell_sheet.dart`, `main_shell.dart` |
| Detak Jantung | Di dalam "Fitur BantuSehat lainnya" yang harus dibuka dulu | Di bagian Deteksi Dini Beranda dan di pencarian fitur | `patient_dashboard_clone_mobile.dart`, `home_screen.dart` |
| Hubungkan Telegram | Tombol hanya muncul setelah nomor HP disimpan. Pembatasan ini tidak ada di web | Tampil selalu saat akun belum tertaut | `profile_settings_screen.dart` |
| Daftar sebagai dokter dari viewer SOAP | Tidak ada | Tombol membuka halaman masuk langsung di mode daftar dokter, lalu kembali ke viewer | `shared_soap_screen.dart`, `login_screen.dart` |

Verifikasi: `flutter analyze` bersih, `flutter test` 488/488 lulus. Belum diuji di perangkat.

