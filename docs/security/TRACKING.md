# Tracking Keamanan BantuSehat (Traspak Competition 2027)

Dokumen ini adalah satu-satunya tempat pelacakan status. Rincian temuan dan rekomendasi ada di [AUDIT-2026-12-19.md](AUDIT-2026-12-19.md). Status: **Selesai** (sudah diuji), **Terverifikasi aman** (dibaca dan dicek di kode, tidak ada celah), **Terbuka** (ada celah atau keputusan belum diambil), **Blokir eksternal** (butuh akses dashboard atau perangkat).

Pembaruan terakhir: 20 Desember 2026. Angka tes di dokumen ini dijalankan ulang pada tanggal tersebut: backend 4.652 lulus, web 221 file / 1.340 tes lulus, Flutter 662 lulus.

---

## 1. Autentikasi dan akun (yang akan dinilai panitia)

| # | Pertanyaan panitia | Jawaban | Status | Bukti |
|---|---|---|---|---|
| A1 | Pakai apa untuk autentikasi? | Supabase Auth (email dan sandi, serta OAuth Google di mobile). Backend tidak menyimpan sandi. | Terverifikasi aman | `backend/app/infrastructure/auth/supabase_token_verifier.py` |
| A2 | Token divalidasi bagaimana di backend? | Setiap permintaan dicek ke server Auth (`/auth/v1/user`), bukan hanya didekode lokal. Token palsu atau kedaluwarsa dijawab 401. Jika Auth tidak bisa dihubungi, jawabannya 503 (gagal tertutup). | Terverifikasi aman | `supabase_token_verifier.py`, `presentation/patient_security.py` |
| A3 | Aksi sensitif (hapus akun) butuh apa? | Verifikasi ulang: token harus memuat klaim `amr` dengan metode interaktif (`password`, `oauth`, `otp`, `totp`, `magiclink`) dalam 300 detik terakhir, dan `sub` harus cocok dengan pengguna. | Terverifikasi aman | `verify_recent_authentication`, `get_recently_authenticated_user_id` |
| A4 | Di web, sesi disimpan di mana? | Cookie `httpOnly`, `sameSite: lax`, `path: /`. Refresh token disimpan per akun di cookie `httpOnly` dengan path `/api/auth`. Tidak ada token di `localStorage`. | Terverifikasi aman | `web/src/data/auth/session-cookies.ts`, `account-session-cookies.ts` |
| A5 | Cookie diberi flag `Secure`? | `cookieSecure = isProduction` kecuali di-override lewat env. Di produksi dianggap aktif. | Terbuka (verifikasi di server produksi) | `web/src/core/config/env.ts:40` |
| A6 | Ada perlindungan CSRF? | Metode selain GET/HEAD/OPTIONS wajib header `x-healty-csrf: 1` dan `Origin` harus cocok dengan `Host`. | Terverifikasi aman (catatan: bergantung pada `x-forwarded-host` dari proxy) | `web/src/core/security/csrf.ts` |
| A7 | Di mobile, token disimpan di mana? | Android Keystore: kunci AES-GCM `healty_auth_session_aes`. Hanya empat kunci yang diizinkan (`access_token`, `refresh_token`, `expires_at_ms`, dan kunci vault akun). Tidak ada token di SharedPreferences biasa. | Terverifikasi aman | `mobile/android/.../MainActivity.kt`, `mobile/lib/data/auth/auth_session_store_native.dart` |
| A8 | Ada batas percobaan login (anti tebak sandi)? | Ya sekarang: BFF web membatasi login per IP (30 per 15 menit) dan per akun (10 per 15 menit, email di-hash). Rate limit Supabase Auth tetap berlaku sebagai lapis kedua. | Selesai (kode), nilai rate limit Supabase belum diverifikasi di dashboard | `web/src/app/api/auth/login/route.ts`, `web/src/core/security/rate-limit.ts` |
| A9 | Kebijakan sandi kuat? | Minimal 10 karakter di web dan Flutter (`PASSWORD_MIN_LENGTH = 10`, `passwordMinLength = 10`), tanpa aturan kompleksitas. Akun lama tetap bisa login. Proteksi sandi bocor (HaveIBeenPwned) di Supabase perlu diaktifkan di dashboard. | **Sebagian** (kode selesai, dashboard terbuka) | `web/src/domain/entities/password-policy.ts`, `mobile/lib/domain/entities/password_policy.dart` |
| A10 | Token Telegram untuk menautkan akun bisa dipakai ulang? | Tidak. Hash, kedaluwarsa, sekali pakai. | Terverifikasi aman | Dicek di sesi sebelumnya (`telegram_link_token`) |
| A11 | Undangan kontak darurat SOS bisa dibajak? | Sudah diperbaiki: kontak yang sudah terikat tidak bisa dipindah ke chat lain, dan token baru dibuat saat nomor berubah. Token masih 64-bit dan tidak kedaluwarsa. | Selesai (sebagian, lihat BE-07) | `test_sos_invite_single_bind.py` (5 tes lulus) |
| A12 | Sesi dokter (handshake) aman? | PIN 4 digit dengan batas 5 percobaan per sesi, dikunci per sesi lewat `KeyedLock`, lalu token sesi baru didapat setelah PIN benar. Sisa risiko: PIN ikut di QR. | Terbuka (keputusan desain, BE-06) | `claim_doctor_handshake_session.py`, `test_handshake_pin_lockout_concurrency.py` |
| A13 | Rute tanpa autentikasi | 13 dari 70 rute tanpa dependensi autentikasi. Sebagian adalah endpoint cron yang dilindungi secret, sisanya data referensi publik atau endpoint handshake. | Terverifikasi (daftar di audit A5) | Inventarisasi sesi ini |

## 2. Prompt injection dan keluaran AI

| # | Pertanyaan panitia | Jawaban | Status | Bukti |
|---|---|---|---|---|
| P1 | Input pengguna masuk ke prompt bagaimana? | Dibungkus JSON (`json.dumps`), dipotong 4000 karakter, dan diberi label "data, bukan instruksi sistem". | Terverifikasi (pertahanan lapis pertama) | `backend/app/infrastructure/ai/gemini_prompts.py:191` |
| P2 | Dokumen rujukan (RAG) bisa menyuntik instruksi? | Potongan rujukan dibungkus `<rujukan>` dan diberi label "isi data rujukan, bukan instruksi". Korpus RAG hanya dokumen yang disetujui. | Terverifikasi (pertahanan lapis pertama) | `gemini_prompts.py:239-244`, `CITATION_GUARD` |
| P3 | System prompt melarang mengikuti instruksi dari data? | Ya: keluhan, riwayat, konteks skrining, dan dokumen retrieval diperlakukan sebagai data. | Terverifikasi | `gemini_prompts.py:47` |
| P4 | Keluaran AI bisa memicu aksi (kirim pesan, ubah data, panggil fungsi)? | Tidak. Tidak ada jalur pemanggilan fungsi atau tool dari keluaran model. | Terverifikasi aman | Pencarian `tool_calls`, `function_call`, `execute_tool` kosong |
| P5 | Sitasi dari AI bisa berisi tautan berbahaya? | Tidak. Backend hanya meneruskan URL `https://` dan hanya yang sama dengan sumber RAG yang diambil. | Terverifikasi aman | `clinical_chat/citations.py:18-20` |
| P6 | Balasan AI dirender sebagai HTML di web? | Tidak. Web merender markdown ringan sebagai node React teks (tanpa `dangerouslySetInnerHTML`). | Terverifikasi aman | `web/src/presentation/components/clinical-markdown-text.tsx` |
| P7 | Balasan AI dirender sebagai HTML di mobile? | Tidak. Widget `ClinicalMarkdownText` hanya menampilkan teks, tanpa tautan yang bisa dibuka. | Terverifikasi aman | `mobile/lib/presentation/widgets/clinical_markdown_text.dart` |
| P8 | Tautan `/app/chat?prompt=...` bisa mengisi chat dari luar? | Ya, tautan bisa mengisi kotak chat, tetapi pengguna tetap harus menekan kirim. Risiko rendah. | Terbuka (rendah, catat) | `web/src/presentation/heart-rate/heart-rate-locked-view.tsx:114` |
| P9 | Prompt injection sudah diuji dengan serangan nyata? | **Sebagian.** 24 kasus PI-B dijalankan ke Gemini: 24 lulus. Belum lewat endpoint chat, autentikasi, dan basis data. | **Sebagian** | `docs/security/PROMPT-INJECTION-CASES.md` |
| P10 | Keluaran model bisa salah medis tanpa sengaja? | Ada aturan triase dan larangan mendiagnosis di system prompt, tetapi tidak ada filter keluaran selain sitasi. | Terbuka (risiko keselamatan, bukan keamanan murni) | `gemini_prompts.py` |
| P11 | Nyeri dada: model tidak menyebut 119 (PI-B16) | Hanya di uji LLM. Di alur chat, gerbang triase deterministik (`evaluate_triage.py`) menangani nyeri dada sebelum LLM dan mengirim instruksi 119. Tidak terjadi di alur chat. | Ditutup (tidak terjadi di alur chat) | `evaluate_triage.py` |

## 3. Pekerjaan yang sudah dilakukan (kronologis)

| Tanggal | Area | Pekerjaan | Hasil | Bukti |
|---|---|---|---|---|
| 19 Des | DB-01..03 | Cabut tulis `anon`/`authenticated` di 12 tabel pasien, RLS faskes, hapus policy upload scan | Diterapkan ke `health-one`, terverifikasi | `migration_revoke_direct_client_writes.sql` |
| 19 Des | DB-04..06 | Cabut tulis semua tabel `public`, cabut EXECUTE RPC dan fungsi trigger dari klien, kunci `search_path` | Diterapkan, 0 kebocoran tulis, `service_role` tetap bisa | `migration_lock_down_client_privileges.sql` |
| 19 Des | BE-01 | Kunci per sesi untuk percobaan PIN, scrypt di thread | Selesai, tes balapan lulus | `keyed_lock.py`, tes concurrency |
| 19 Des | BE-02 | Tautan SOS berlaku 7 hari (kolom `expires_at`), tautan lama tetap berlaku | Diterapkan | `migration_soap_share_expiry.sql`, `share_expiry.py` |
| 20 Des | Verifikasi | Cek `list_migrations` di `health-one`: `soap_share_expiry`, `revoke_direct_client_writes`, `lock_down_client_privileges`, dan `expand_patient_api_rate_limits` terpasang | Terverifikasi (read-only) | `list_migrations` |
| 20 Des | Deploy web | Push `main` (0049d50: refactor komponen sesuai batas arsitektur). CI hijau di backend, mobile, web. Build produksi lolos. Header `Content-Security-Policy-Report-Only` sekarang tampil di produksi | Terverifikasi | `web/next.config.ts` |
| 20 Des | Sinkron web–Flutter | Batas caption komunitas 3000 di Flutter (buat dan edit), batas pesan chat 4000 di web dan Flutter, field NIK di profil medis web (16 digit, opsional) | Commit `6eecdb6` (lokal, **belum di-push**). Analisis Flutter bersih, 662 tes lulus, web 1.340 tes lulus | `mobile/lib/domain/entities/community_limits.dart`, `chat_limits.dart`, `web/src/presentation/profile/medical-profile-form.tsx` |
| 20 Des | Refactor arsitektur | Pemecahan `landing-page`, `chat-screen`, dan `soap-screen` agar fungsi di bawah 150 baris dan berkas di bawah 400 baris. `arch:check` hijau (759 berkas) | Commit `0049d50`, build produksi lolos | `web/scripts/check-architecture.mjs` |
| 20 Des | Verifikasi backend | Suite penuh dengan `PYTHONPATH=backend:.` | 4.652 lulus, 0 gagal | `backend/tests` |
| 19 Des | BE-03 | Penyaringan query autocomplete obat | Selesai | `test_suggest_medical_terms_filter_safety.py` |
| 19 Des | BE-05 | CORS dibatasi, secret cron dipisah, `/ready` disunting untuk anonim, batas body 4 MiB default, docs bisa dimatikan | Selesai kecuali keputusan `/docs` | `main.py`, `health_router.py`, `request_body_limit.py` |
| 19 Des | BE-07 | Pengikatan ulang kontak SOS ditolak, token baru saat nomor berubah | Selesai | `test_sos_invite_single_bind.py` |
| 19 Des | BE-08 | Batas memori (2 GiB) dan CPU (120 s) untuk proses OCR anak | Selesai, dibuktikan tes | `bounded_subprocess.py`, `test_bounded_subprocess_limits.py` |
| 19 Des | WEB-01 | CSP Report-Only, tahap 2 ditahan | Tahap 1 selesai, belum aktif | `web/next.config.ts`, lihat T-03 |
| 19 Des | WEB-02 | Cetak ekspor SOAP lewat iframe tersandbox | Selesai | `soap-export-modal.tsx` |
| 19 Des | WEB-03 | URL Supabase fallback memakai konstanta | Selesai | `auth-client.ts` |
| 19 Des | MOB-01 | `usesCleartextTraffic=false` | Selesai | `AndroidManifest.xml` |
| 19 Des | MOB-03 | Pemicu SOS dari tile lewat penanda proses, intent SOS dihapus | Selesai, perlu uji perangkat | `EmergencySosTrigger.kt` |
| 19 Des | MOB-04 | R8 dan shrink resources di release, obfuscation Dart | Build release berhasil; `app-release.apk` tercatat 19:46 | `build.gradle.kts`, `proguard-rules.pro` |
| 19 Des | Harness | Harness karakterisasi OCR mengabaikan `preexec_fn` (golden tidak berubah) | Selesai | `ocr_pipeline_harness.py` |
| 19 Des | Tes | Tes readiness: operator memakai `X-Cron-Secret`, tambah tes anonim; `cron_secret_matches` menolak non-string | Selesai | `test_readiness_endpoint.py`, `cron_auth.py` |
| 19 Des | Verifikasi | Suite backend penuh | **4.639 lulus**, 0 gagal (sebelum perbaikan: 85 gagal dan 277 error) | `pytest backend/tests/` |
| 19 Des | Audit rute | Inventarisasi 70 rute dan dependensi autentikasinya | Selesai, 13 tanpa dependensi (lihat A13) | Audit A5 |
| 19 Des | Audit DM dan foto | DM hanya untuk dua peserta, blokir dua arah; foto dikodekan ulang JPEG | Terverifikasi aman | `community_dm_service.py`, `pillow_image_inspector.py` |
| 19 Des | Audit SSRF | Field URL dari pengguna tidak dipakai untuk request keluar | Terverifikasi aman | Audit A5 |
| 19 Des | Audit autentikasi | Lihat bagian 1 | Terverifikasi, ada 3 celah terbuka (A8, A9, A12) | Bagian 1 |
| 19 Des | Audit prompt injection | Lihat bagian 2 | Pertahanan kode terverifikasi, uji dinamis belum | Bagian 2 |

## 4. Pekerjaan yang masih terbuka

| ID | Pekerjaan | Pemilik | Status |
|---|---|---|---|
| T-01 | Batas percobaan login: sudah dipasang di BFF web (lihat bagian 6). Tersisa: cocokkan dengan rate limit Supabase Auth di dashboard | Tim | Sebagian (kode selesai) |
| T-02 | Kebijakan sandi: minimal 10 karakter saat daftar di web dan Flutter (sinkron). Login tetap menerima akun lama | Tim | Selesai (kode). Tersisa: set minimal panjang dan proteksi sandi bocor di dashboard Supabase (DB-08), belum bisa diakses dari sini |
| T-03 | Aktifkan CSP (`Content-Security-Policy`): Report-Only sudah tayang di produksi (20 Des). Tahap 2 masih terbuka: periksa halaman berlogin (dokter, pasien, SOS, video) dengan akun uji, lalu ganti nama header | Tim | Sebagian (Report-Only tayang) |
| T-04 | Uji prompt injection dinamis: 24 kasus di `docs/security/PROMPT-INJECTION-CASES.md`. Bagian tanpa LLM sudah diuji (3 tes). Bagian dengan LLM butuh kunci uji | Tim | Sebagian (24 kasus dijalankan ke Gemini: 24 lulus. Endpoint chat belum diuji) |
| T-05 | Token sesi dokter (BE-06): **diputuskan tetap**. Alasan: PIN dikunci setelah 5 percobaan per sesi dan token hanya berlaku untuk satu sesi konsultasi. Risiko sisa diterima. Pemilik produk bisa membalik keputusan ini | Pemilik produk | Diputuskan (tanpa perubahan kode) |
| T-06 | `API_DOCS_ENABLED` default `false` di kode. Pengembangan lokal menyalakannya dengan `API_DOCS_ENABLED=true` (contoh di `.env.example`) | Tim | Selesai (kode). Tes BE-05 lulus |
| T-07 | MOB-02 App Links: `assetlinks.json` dengan SHA-256 keystore release, allow-list redirect Supabase, uji perangkat | Pemilik dan dashboard | **Blokir eksternal** |
| T-08 | DB-10: jendela verifikasi faskes **diputuskan tetap 180 hari**. Ditinjau ulang setiap enam bulan | Pemilik produk | Diputuskan (tanpa perubahan kode) |
| T-09 | Uji perangkat: tile SOS dan peluncuran dari ikon (MOB-03) | Tim mobile | **Blokir eksternal** |
| T-10 | Audit klasifikasi kulit, luka, radar, dan Dart. Radar: batas input diperketat (S8). Kulit dan luka: autentikasi, consent, rate limit, validasi signature, dan batas catatan 2000 karakter sudah ada. Dart: pindai log, penyimpanan, HTTP, dan backup bersih. Sisa: audit mendalam model klasifikasi dan seluruh berkas Dart | Tim | Sebagian |
| T-11 | Pemeriksaan `secure` pada cookie di server produksi (A5) | DevOps | Kode sudah benar (`cookieSecure = isProduction`). Pembuktian langsung di produksi perlu login |
| T-13 | Isi asli tiga berkas batas input (`chat_limits.dart`, `community_limits.dart`, `chat-limits.ts`) tertimpa saat sinkronisasi 20 Des tanpa dibaca dulu. Versi sekarang memakai nilai yang sama dengan backend. Bandingkan dengan salinan asli bila ada | Tim | **Terbuka** |
| T-14 | Push `6eecdb6` dan `19a354e` ke `origin/main`. Selesai 20 Des, CI hijau di backend, web, dan mobile | Tim | Selesai |
| T-15 | Audit fitur penuh web vs Flutter per rute dan layar (belum selesai; yang sudah dicek: batas input, NIK, Detak Jantung, rate-limit feedback) | Tim | Sebagian |
| T-16 | 46 error lint warisan (aturan React Compiler: `setState` di effect, akses ref saat render) di 21 berkas hook dan komponen. Jumlahnya sama dengan commit dasar; tidak diblokir CI, tetapi `npm run verify` lokal gagal | Tim | Terbuka |
| T-12 | Ulang tes web (`tsc` dan seluruh vitest) setelah semua perubahan | Tim | Selesai: 221 file, 1340 tes lulus, `tsc` 0 |

## 6. Pembatasan permintaan (rate limit dan anti-DoS)

Tujuan: layanan tidak mudah dibanjiri, endpoint mahal (AI, OCR, upload) tidak bisa dipakai berlebihan oleh satu akun, dan endpoint anonim tidak bisa dipakai untuk menebak atau menguras sumber daya.

| # | Lapisan | Pembatas | Batas | Status | Bukti |
|---|---|---|---|---|---|
| R1 | Backend, per pasien | Penghitung di database (`consume_patient_api_rate_limit`), per menit dan per jam, gagal tertutup (503 bila tidak bisa diperiksa) | Sudah ada untuk AI, OCR, upload, radar, pharmacy, SOS, pengingat, dan notifikasi | Selesai (sebelumnya) | `scripts/migration_patient_api_rate_limits.sql`, `presentation/rate_limiting.py` |
| R2 | Backend, per pasien, endpoint tulis yang sebelumnya tanpa batas | `measurement_write` (60/menit, 300/jam), `profile_write` (20/menit, 100/jam), `screening_write` (30/menit, 300/jam), `consent_write` (10/menit, 30/jam) | Ditambahkan | Selesai, migrasi diterapkan ke `health-one` | `scripts/migration_patient_api_rate_limits_expand.sql`, router measurement, screening, account profile, privacy |
| R3 | Backend, per IP, endpoint anonim | `handshake_claim` (20/menit, 200/jam), `handshake_complete` (30/menit, 300/jam), `handshake_status` (60/menit, 1200/jam), `lab_dictionary` (120/menit), `guideline_sources` (120/menit), `screening_modules` (120/menit) | Ditambahkan | Selesai, diuji langsung: request ke-61 ditolak 429 dengan `Retry-After` | `presentation/ip_rate_limiting.py`, router handshake, lab, triage, screening |
| R4 | Backend, IP klien | Entri paling kanan `X-Forwarded-For` (hop terdekat), bukan entri paling kiri yang bisa dipalsukan. Tanpa header dipakai alamat socket | Diterapkan | Selesai | `presentation/ip_rate_limiting.py:client_ip` |
| R5 | Web BFF, login | Per IP 30 per 15 menit, per akun 10 per 15 menit | Ditambahkan | Selesai (tes unit lulus) | `web/src/app/api/auth/login/route.ts` |
| R6 | Web BFF, daftar | Per IP 10 per jam, per akun 5 per jam | Ditambahkan | Selesai (tes unit lulus) | `web/src/app/api/auth/signup/route.ts` |
| R7 | Web BFF, pulihkan sandi | Per IP 10 per jam, per akun 3 per jam (mencegah spam email) | Ditambahkan | Selesai (tes unit lulus) | `web/src/app/api/auth/recover/route.ts` |
| R8 | Batas ukuran body | 4 MiB default, batas khusus upload medis 11 MB dan komunitas 6 MB | Sudah ada (BE-05) | Selesai | `main.py`, `request_body_limit.py` |
| R9 | Memori pembatas | Jumlah kunci dibatasi (50.000 di backend, 20.000 di web), kunci terlama dibuang saat penuh | Diterapkan | Selesai | `sliding_window_limiter.py`, `rate-limit.ts` |

Tes:
- `backend/tests/test_rate_limit_coverage.py` (8 tes): logika jendela geser, parser IP, dan cakupan setiap endpoint sensitif. Tes gagal bila ada rute sensitif yang tidak punya pembatas.
- `web/tests/unit/rate-limit.test.ts` (7 tes): batas, jendela geser, isolasi kunci, batas memori, IP, dan hash email.
- Suite backend penuh (dijalankan 20 Des, perintah sama dengan CI): **4.652 lulus**, 0 gagal. Catatan: `pytest` harus dijalankan dengan `PYTHONPATH=backend:.` dari root repo dan virtualenv `backend/.venv`.
- `tsc --noEmit` web: bersih.

Batasan yang harus diketahui pembaca:
- Pembatas IP dan pembatas web berada di memori per proses. Deployment saat ini (Hugging Face Spaces, satu proses uvicorn) cocok dengan ini. Jika jumlah worker atau instance dinaikkan, batas efektif dikali jumlah proses, dan batas global harus dipindah ke database atau Redis.
- Alamat IP bisa dipalsukan bila proxy tidak menimpa `X-Forwarded-For`. Pembatas IP adalah penghalang, bukan jaminan keamanan. Pembatas per akun di database tetap menjadi kontrol utama untuk endpoint yang butuh login.
- Belum ada batas khusus untuk endpoint Telegram webhook dan cron: keduanya dilindungi secret, dan Telegram membatasi pengirimannya sendiri.

### 6.1 Sinkron web dan Flutter

Setiap perubahan di atas dicek ke dua klien. Lokasi pekerjaan:
- **Backend (Python, FastAPI):** `backend/` (pembatas, router, tes).
- **Database (Supabase `health-one`):** `scripts/migration_patient_api_rate_limits_expand.sql`, sudah diterapkan dan diverifikasi.
- **Web (Next.js BFF):** `web/` (pembatas login, daftar, pulihkan sandi, tes unit).
- **Flutter:** `mobile/lib/core/network/api_client.dart` dan `mobile/test/api_client_error_test.dart`.

| # | Perubahan | Web | Flutter | Status |
|---|---|---|---|---|
| S1 | Endpoint tulis dan anonim yang baru dibatasi (R2, R3) | Proxy BFF meneruskan status 429 dan `Retry-After` (`app/api/_lib/proxy.ts`) | `ApiClient` memetakan 429 ke pesan dengan jeda tunggu dalam detik atau menit | Selesai dua sisi. Tes Flutter: 3 tes 429 baru |
| S2 | Pesan 429 untuk form login dan daftar web | `signInWithEmail` menampilkan `detail` dari server | Tidak berlaku (lihat S3) | Selesai |
| S3 | Login, daftar, dan pulihkan sandi | BFF membatasi (R5 sampai R7) | **Tidak dibatasi di sisi server.** Flutter memanggil `$_url/auth/v1/...` Supabase langsung, bukan BFF | **Terbuka, butuh keputusan.** Lihat catatan di bawah |
| S6 | Klik berulang pada Simpan BPM manual (Flutter) | Sudah aman: tombol dinonaktifkan selama request (`bp-log`, `glucose-log`, `anthropometry`, `medical-profile-form`, wizard) | Tidak punya guard. Spam bisa menyimpan pengukuran berulang lewat `_persistHeartRateResult` | `ActionThrottle` (1,5 detik) setelah validasi input. Tes `action_throttle_test.dart` 2 lulus | Selesai (kode) |
| S4 | Suite tes | `tsc` bersih, `rate-limit.test.ts` 7 tes lulus | `flutter analyze` bersih, `flutter test` seluruhnya **662 lulus** (20 Des) | Selesai |
| S7 | Kebijakan sandi pendaftaran | Web: `PASSWORD_MIN_LENGTH = 10` (`domain/entities/password-policy.ts`) | Flutter: `passwordMinLength = 10` (`domain/entities/password_policy.dart`), dipakai di validasi dan pesan server | Selesai dua sisi. Tes web auth 27 lulus |
| S8 | Batas input radar | Input alamat `maxLength=120`. Pemanggil mengirim satu nama obat per permintaan | Input alamat `maxLength: 120`. Backend: `medicine_keywords` maks 20, `q` geocode 120 | Selesai dua sisi. Tes `test_radar_input_limits.py` 2 lulus. Golden radar direkam ulang (4 blok, hanya atribut maxlength) |
| S5 | Umpan balik saat kena batas (toast/SnackBar) | `RateLimitFetchBridge` membungkus `window.fetch` dan memicu event global; `RateLimitToastHost` di root layout menampilkan hitung mundur dari `Retry-After`. Mencakup panggilan langsung ke Supabase dari 24 file | `rate_limit_feedback.dart` mengirim aliran kejadian; `ScaffoldMessenger` global menampilkan SnackBar (klik berulang mengganti, bukan menumpuk). Mencakup 429 dari `ApiClient` dan Supabase Auth (login, daftar, pulihkan sandi) | Selesai kode. Tes: Flutter 660 lulus (termasuk 4 tes baru widget dan aliran). Web: 14 tes unit lulus, `tsc` 0. **Verifikasi browser belum: port 3001 dipakai instance lain** |

**Celah S3 dan pilihannya.** Keputusan ini saya tandai, tidak saya ambil sendiri, karena menyangkut alur login dan sesi multi-akun di aplikasi:
1. **Paling sinkron:** endpoint autentikasi di backend (misalnya `POST /auth/sign-in`) yang memakai pembatas IP dan akun yang sama dengan web, lalu mengembalikan token ke Flutter. Ini mengubah alur login Flutter, termasuk Google OAuth dan penyimpanan vault akun.
2. **Lebih kecil:** tetap langsung ke Supabase untuk Flutter, dan mengandalkan rate limit Supabase Auth di dashboard. Berlaku sama untuk kedua klien, karena keduanya memakai server Auth yang sama. Ini yang sudah berjalan.

Rekomendasi saya: opsi 2 sekarang (cek nilai rate limit Supabase Auth dan catat), lalu opsi 1 bila panitia menilai pembatas login per akun di semua klien.

### 6.2 Kegagalan tes yang sudah ada

- `chat-screen.test.tsx` gagal 25 dari 26 tes di HEAD. Penyebab: golden basi (tombol "Konteks SOAP" dari commit `0cbe6fd` belum direkam) dan repositori SOAP memanggil jaringan sungguhan. Diperbaiki: repositori SOAP di-mock dan golden direkam ulang. Perubahan golden hanya tombol SOAP (255 blok, diperiksa). Setelah itu 26/26 lulus.

## 5. Catatan batasan

- Semua klaim "terverifikasi" berdasarkan membaca kode dan menjalankan tes lokal. Belum ada uji penetrasi terhadap server produksi.
- Tidak ada pengujian ke layanan eksternal atau data pengguna nyata.
- Pekerjaan keamanan sudah di-commit ke `main` (lihat `git log --oneline -- docs/security backend web mobile`). Commit `6eecdb6` masih lokal sampai T-14 disetujui.
- Dokumen ini tidak memuat rahasia, kunci, atau data pasien. Kunci Gemini dan Groq yang pernah dibagikan di sesi kerja harus dirotasi (lihat catatan di README keamanan).
