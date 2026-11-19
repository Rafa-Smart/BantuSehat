# Tahap 1 — Autentikasi dan isolasi data pasien

Implementasi ini mengamankan API pasien dan menyediakan login email/password di Flutter.
Ini belum menyelesaikan seluruh temuan audit klinis. Data contoh SOAP, parser lab,
validasi AI, dan evaluasi klinis masih perlu tahap perbaikan tersendiri.

## Yang berubah

- Endpoint triase/chat, lab, kulit, luka, preview dan ekspor SOAP memerlukan Bearer access token.
- Backend memvalidasi token melalui Supabase Auth `/auth/v1/user` setiap permintaan.
  Identitas JWT tidak di-decode lalu dipercaya tanpa validasi.
- `user_id` lama boleh dikirim untuk kompatibilitas, tetapi harus identik dengan identitas token.
  Mobile sekarang tidak mengirim identitas pasien di payload; backend menentukannya.
- Pemilik konsultasi diperiksa sebelum pemanggilan use case klinis. Konsultasi asing/tidak dikenal ditolak.
- Ekspor memeriksa pemilik dokumen, termasuk dokumen pada cache memory. Dokumen asing memperoleh 404.
- Jika autentikasi atau pemeriksaan kepemilikan gagal, akses ditolak; tidak ada bypass development/guest.
- Endpoint health, kamus lab, sumber pedoman, dan katalog obat tetap publik. Radar
  geocode dan fasilitas meminta token karena mengirim lokasi/alamat pasien.
- Flutter memakai sesi email/password, menyimpan access token, refresh token, dan waktu
  kedaluwarsa di Android Keystore terenkripsi (AES-GCM) atau iOS Keychain, memulihkan sesi
  saat aplikasi dibuka, dan memperbarui token yang hampir kedaluwarsa. Password tidak disimpan.
- Target desktop Flutter yang tidak memiliki adapter Keychain/Keystore memakai sesi memory-only;
  persistence aman saat ini ditujukan untuk Android/iOS.
- Android app backup dinonaktifkan agar ciphertext tidak dipulihkan tanpa kunci Keystore
  perangkat asal. Logout menghapus sesi lokal dahulu lalu meminta Supabase mencabut sesi
  perangkat saat ini (`scope=local`), tanpa mengeluarkan akun pasien dari perangkat lain;
  jika jaringan gagal, akses lokal tetap langsung tertutup.
- Penghapusan akun tersedia dari menu akun dan meminta konfirmasi ketik ulang. Backend
  memverifikasi sesi Supabase serta interaksi login dalam lima menit terakhir, menghapus
  objek scan privat lebih dahulu, lalu menghapus Auth user agar profil/rekam pasien mengikuti
  foreign-key cascade. Bila Storage gagal, Auth user tidak dihapus dan pengguna dapat mencoba lagi.
- Penyimpanan sesi memakai platform channel native tanpa dependency Flutter tambahan. Logika
  otorisasi ada di application, kontrak repository di domain, akses Supabase di infrastructure,
  penerjemahan HTTP di presentation.

## Yang perlu Anda lakukan

Sebelum fitur klinis berjalan, aplikasi meminta persetujuan pemberitahuan privasi
berversi. Status disimpan sebagai event di `patient_privacy_consents`; API
memeriksa status aktif pada setiap endpoint klinis. Pengguna dapat menarik
persetujuan dari menu akun, yang mengunci fitur klinis, atau menghapus akun dan
data. Teks pemberitahuan saat ini masih perlu disetujui pengelola/legal dan masa
simpan backup perlu dikonfigurasi sebelum rilis.

1. **Siapkan database.** Pada proyek Supabase yang sudah memakai skema repo ini,
   jalankan `scripts/migration_patient_auth.sql` lalu
   `scripts/migration_patient_rls_hardening.sql`, `scripts/migration_patient_privacy_consents.sql`,
   `scripts/migration_patient_api_rate_limits.sql`,
   `scripts/migration_patient_pharmacy_rate_limit.sql`, dan
   `scripts/migration_backend_readiness_probe.sql` melalui SQL Editor.
   Untuk database kosong, jalankan `scripts/setup_supabase_db.sql` lebih dahulu.
   Migrasi membuat profil kosong untuk akun baru/lama dan memperketat hubungan
   record pemeriksaan dengan konsultasi milik pasien yang sama. Tidak menghapus data lama.
   Jangan menjalankan ulang seluruh script setup pada database lama hanya untuk perubahan ini.
2. **Buat dua akun uji terpisah.** Gunakan pengelolaan Users pada Supabase Authentication,
   dengan email dan password berbeda. Pastikan email akun sudah dikonfirmasi dan provider
   email/password aktif. Anonymous Sign-In tidak diperlukan.
   Aplikasi menyediakan pendaftaran email/password, permintaan pemulihan, callback deep link
   Android/iOS, dan form kata sandi baru. Di Supabase Auth → URL Configuration, tambahkan
   URL redirect persis `id.healty.mobile://auth/reset-password`. Pastikan template email
   pemulihan tetap memakai `{{ .ConfirmationURL }}` atau mengirim `token_hash` dengan tipe
   `recovery`. Setelah link validasi dibuka, aplikasi mengirim kata sandi baru ke endpoint Auth
   menggunakan access token recovery sekali pakai; token tidak disimpan atau dicatat.
   Uji email dan callback ini dengan akun staging sebelum rilis. Atur kebijakan konfirmasi email
   di Supabase sesuai kebijakan produk.
3. **Konfigurasi backend.** Isi `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
   dan `SUPABASE_SECRET_KEY` pada `.env` lokal atau Secrets hosting.
   Ketiganya harus berasal dari proyek yang sama. Restart backend setelah perubahan.
4. **Build mobile dengan konfigurasi publik.** Dari folder `mobile/`:

   ```bash
   flutter run \
     --dart-define=HEALTY_API_URL=http://10.0.2.2:8000/api/v1 \
     --dart-define=SUPABASE_URL=https://YOUR_PROJECT.supabase.co \
     --dart-define=SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   ```

   `10.0.2.2` untuk emulator Android. Perangkat fisik harus memakai URL HTTPS atau tunnel
   HTTPS; HTTP non-lokal ditolak oleh aplikasi. Release wajib memakai URL HTTPS backend.
   **Jangan memasukkan service-role key atau Gemini key ke mobile.**
5. **Uji akun A dan B.** Masuk sebagai A, lakukan chat, keluar, lalu masuk sebagai B.
   Percakapan A tidak boleh muncul pada B. Dengan token B, permintaan menggunakan
   `consultation_id` A harus menghasilkan 403 dan ekspor `record_id` SOAP A harus 404.
   Tanpa token, endpoint pasien dan Radar/geocoding harus 401. Health, kamus lab,
   sumber pedoman, dan katalog obat tidak memerlukan token.
6. **Uji penghapusan akun di staging.** Masuk ulang, pilih Hapus akun dan data, ketik
   `HAPUS AKUN`, lalu pastikan foto scan dan rekam pasien terhapus. Uji kegagalan Storage
   dan pastikan endpoint gagal sebelum Auth dihapus; setelah perbaikan, coba lagi.
7. **Rilis backend dan mobile sebagai satu perubahan terkoordinasi.** APK lama tanpa token
   akan mendapat 401 setelah backend baru diaktifkan. Jangan mematikan autentikasi agar
   APK lama tetap diterima; gunakan build mobile baru. Kode belum dideploy otomatis.

## Batas tahap ini

- Access/refresh token dipulihkan dari secure storage perangkat setelah aplikasi dibuka ulang;
  password tidak disimpan. Setelah pemulihan, aplikasi meminta percakapan terakhir milik akun
  tersebut dan menampilkannya kembali. Pengguna belum dapat memilih atau mencari percakapan lama.
- Tombol Keluar menghapus sesi lokal dan state UI; bukan fitur pencabutan seluruh sesi
  di semua perangkat. Token yang telah diterbitkan mengikuti masa berlaku Supabase.
- Service role masih digunakan pada repository backend. Karena itu otorisasi aplikasi
  wajib dipertahankan; RLS bukan pengganti pemeriksaan tersebut.
- Penghapusan akun belum diuji terhadap project Supabase staging. Pastikan token dari
  provider Google dan email/password memuat klaim `amr` yang diharapkan sebelum rilis.
- Migrasi SQL dan koneksi Supabase live harus diverifikasi di proyek Anda; pengujian lokal
  memakai mock, tidak menyentuh akun atau database cloud.
- Login ini mengamankan akses, tidak membuktikan ketepatan medis hasil aplikasi.
- Pendaftaran memakai provider email/password Supabase; bila konfirmasi email aktif,
  pengguna harus menekan tautan konfirmasi sebelum dapat masuk. Uji ini dengan email uji.
- Permintaan pemulihan memakai respons generik agar UI tidak mengungkap apakah email
  terdaftar. Deep link dan form reset sudah ada di aplikasi, tetapi URL redirect Supabase,
  template email, SMTP, dan callback nyata tetap harus diverifikasi pemilik proyek.

Referensi resmi Supabase: [sesi](https://supabase.com/docs/guides/auth/sessions),
[deep linking mobile](https://supabase.com/docs/guides/auth/native-mobile-deep-linking?platform=flutter),
[pemulihan kata sandi](https://supabase.com/docs/guides/auth/passwords), dan
[updateUser Flutter](https://supabase.com/docs/reference/dart/auth-updateuser).

## Pengujian sebelum rilis

Dari root proyek:

```bash
python backend/tests/run_offline_regression.py
```

Runner mencakup 193 tes backend/offline. Konfigurasi cloud
hanya dikosongkan dalam proses tes; file `.env` tidak diubah. HTTP eksternal diblokir
agar pengujian tidak menulis data pasien atau mengonsumsi kuota AI.

Dari `mobile/`:

```bash
flutter analyze --no-pub
flutter test --no-pub
```

Jalankan tes Flutter di terminal lokal yang mengizinkan socket localhost. Test runner
Flutter memerlukan socket ini, meskipun HTTP aplikasi dalam tes menggunakan mock.

Teste de sessão HTTP que também funciona sem o engine Flutter (em `mobile/`):

```bash
dart --packages=.dart_tool/package_config.json tool/check_auth_session.dart
```

Ele usa respostas simuladas e verifica login, renovação concorrente, Bearer em JSON e
multipart, acesso público sem token, saída da conta e renovação que termina após logout.
Não substitui os testes de widgets nem o teste com dois usuários reais no Supabase.

## Hasil verifikasi lokal — 10 November 2026

- Regresi backend offline terbaru: 139 tes lulus.
- Analisis Dart untuk `lib`, `test`, dan `tool`: `No issues found`.
- Probe sesi Dart: lulus untuk login, refresh bersamaan, pemulihan sesi setelah restart,
  Bearer JSON/multipart, request publik, logout, race refresh/logout, recovery email/callback,
  dan perubahan kata sandi.
- Widget tests: belum dapat dijalankan; sandbox menolak pembuatan socket 127.0.0.1
  dengan `Operation not permitted`. Jalankan `flutter test --no-pub` di mesin lokal.
- Build native Android/iOS, migrasi PostgreSQL, login Supabase nyata, dan rollout hosting
  belum diverifikasi di lingkungan ini.
- Regresi juga menemukan dan memperbaiki fallback geocoder lama: nama spesifik
  seperti Jakarta Selatan sekarang diprioritaskan sebelum Jakarta.
