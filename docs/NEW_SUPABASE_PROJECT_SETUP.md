# Menyiapkan proyek Supabase HEALTY yang baru

Panduan ini untuk proyek Supabase baru dan kosong. Jangan jalankan skrip baseline
di database lama yang sudah berisi data karena ia bukan migration upgrade.

> Hanya ingin mencoba atau mengembangkan secara lokal? Tidak perlu proyek cloud:
> `./bantusehat up` menjalankan semua langkah skema dan seed di bawah secara
> otomatis (lihat [`LOCAL_DOCKER.md`](LOCAL_DOCKER.md)). Urutan migrasi yang dipakai
> Docker ada di [`scripts/migrations.txt`](../scripts/migrations.txt) dan sama dengan
> daftar di bawah.
>
> Untuk cloud, migrasi dan seed bisa dijalankan dari CLI, tanpa menyalin SQL satu per satu:
> `./bantusehat setup prod` (panduan lengkap), atau langsung `./bantusehat db migrate --cloud`
> lalu `./bantusehat db seed --cloud` dan `./bantusehat db verify --cloud`. CLI menampilkan rencana
> dan meminta konfirmasi; pada database yang skemanya dulu diterapkan manual ia meminta Anda
> menandai migrasi terakhir yang sudah diterapkan (baseline) supaya tidak dijalankan ulang.
> Daftar migrasi di bawah tetap berlaku untuk cara manual lewat SQL Editor.

## 1. Buat proyek dan siapkan kunci

1. Buat proyek Supabase baru dan simpan project URL, publishable/anon key, serta
   service-role key. Pastikan ketiganya berasal dari proyek yang sama.
2. Di **SQL Editor**, jalankan `scripts/setup_supabase_db.sql` satu kali.
3. Jalankan migration satu per satu, berurutan seperti di bawah. Berhenti bila
   ada error SQL; jangan deploy backend/mobile ke skema setengah jadi.

```text
scripts/migration_patient_auth.sql
scripts/migration_multi_account_family_label.sql
scripts/migration_patient_rls_hardening.sql
scripts/migration_healthcare_facilities.sql
scripts/migration_verified_data_and_embedding_model.sql
scripts/migration_unique_medicine_registration.sql
scripts/migration_facility_status_tristate.sql
scripts/migration_facility_source_url_unique.sql
scripts/migration_private_medical_scan_storage.sql
scripts/migration_wound_healing_estimates_unknown.sql
scripts/migration_wound_assessment_persistence.sql
scripts/migration_skin_unknown_risk.sql
scripts/migration_triage_unknown_urgency.sql
scripts/migration_revoke_unverified_triage_levels.sql
scripts/migration_consultation_symptom_metadata.sql
scripts/migration_chat_interaction_metadata.sql
scripts/migration_medical_knowledge_hybrid_search.sql
scripts/migration_medicines_hybrid_search.sql
scripts/migration_clinical_knowledge_review_gate.sql
scripts/migration_unverified_knowledge_licenses.sql
scripts/migration_revoke_superseded_multisource_guidance.sql
scripts/migration_patient_api_rate_limits.sql
scripts/migration_patient_api_rate_limits_expand.sql
scripts/migration_patient_pharmacy_rate_limit.sql
scripts/migration_sos_rate_limits.sql
scripts/migration_patient_privacy_consents.sql
scripts/migration_patient_reminders.sql
scripts/migration_patient_doctor_handshake.sql
scripts/migration_backend_readiness_probe.sql
scripts/migration_clinical_screening_seed.sql
scripts/migration_screening_catalog_parity.sql
scripts/migration_clinical_screening_v2.sql
scripts/migration_audit_readiness_and_screening_gate.sql
scripts/migration_lab_source_image.sql
scripts/migration_patient_screening_records.sql
scripts/migration_screening_record_version.sql
scripts/migration_patient_measurement_records.sql
scripts/migration_patient_measurement_records_v2.sql
scripts/migration_patient_measurement_records_v3.sql
scripts/migration_patient_measurement_records_v4.sql
scripts/migration_patient_measurement_records_v5.sql
scripts/migration_patient_measurement_records_v6.sql
scripts/migration_patient_measurement_records_v7.sql
scripts/migration_patient_measurement_records_v8.sql
scripts/migration_patient_measurement_records_v9.sql
scripts/migration_login_gate_flag.sql
scripts/migration_telegram_reminders.sql
scripts/migration_telegram_link_tokens.sql
scripts/migration_telegram_verified_phone.sql
scripts/migration_ai_provider_keys.sql
scripts/migration_rate_limit_buckets_restore.sql
scripts/migration_reminder_dose_state.sql
scripts/migration_web_push_notifications.sql
scripts/migration_community_consultation.sql
scripts/migration_community_social_v2.sql
scripts/migration_community_media_v3.sql
scripts/migration_community_dm.sql
scripts/migration_community_username_schedule.sql
scripts/migration_doctor_credential_fields.sql
scripts/migration_community_avatar.sql
scripts/migration_community_post_author_avatar.sql
scripts/migration_screening_number_range.sql
scripts/migration_consultation_notification_dispatch.sql
scripts/migration_soap_sharing.sql
scripts/migration_soap_share_bundles.sql
scripts/migration_medical_profile_and_soap_encryption.sql
scripts/migration_soap_groups.sql
scripts/migration_reminder_push_rate_limits.sql
scripts/migration_soap_share_expiry.sql
scripts/migration_rls_initplan_and_fk_indexes.sql
scripts/migration_consultation_no_show.sql
scripts/migration_consultation_note_sharing.sql
scripts/migration_scan_patient_summary.sql
scripts/migration_app_download_links.sql
scripts/migration_revoke_direct_client_writes.sql
scripts/migration_lock_down_client_privileges.sql
```

Migrasi `migration_multi_account_family_label.sql` menambahkan label tampilan
per akun ke profil. Label ini tidak mengubah hak akses dan tidak boleh dipakai
untuk menentukan kepemilikan rekam medis.

Sebagian perubahan baseline memang diulang sebagai migration agar setup baru dan
upgrade lama berakhir pada skema yang sama. Migration fasilitas membuat ulang
fungsi pencarian fasilitas; jalankan migration tri-state sesudahnya. Migration
review gate ditempatkan setelah hybrid search agar RPC yang digunakan aplikasi
akhirnya menyaring status review klinis. Jangan seed sebelum seluruh migration
selesai. Migration rate limit dan readiness probe wajib dijalankan sebelum
backend menerima trafik:
endpoint klinis, pencarian obat, dan Radar memakai kuota atomik per pasien dan akan gagal tertutup (503)
bila fungsi database belum tersedia. Endpoint `/ready` juga memeriksa tabel,
RPC, tabel pengingat beserta RLS/policy pemiliknya, pgvector, bucket inti,
koneksi Supabase, Gemini, serta executable dan data
bahasa OCR Indonesia/Inggris secara live. Batas IP, login, dan kuota global
masih harus dipasang di API gateway/hosting. Respons juga menampilkan jumlah
chunk RAG, obat, dan fasilitas yang lolos gate provenance; status inventaris ini
tidak membuktikan cakupan wilayah atau akurasi klinis.

## 2. Konfigurasikan Supabase Auth

- Authentication → Sign In / Providers: aktifkan Email. Tentukan apakah verifikasi
  email wajib; jika wajib, siapkan SMTP yang dapat mengirim ke alamat uji.
- Authentication → URL Configuration: tambahkan redirect
  `id.healty.mobile://auth/reset-password`.
- Tambahkan provider Google memakai Client ID dan Client Secret Web OAuth dari
  Google Cloud. Secret hanya disimpan di Dashboard Supabase, tidak di aplikasi,
  repo, atau konfigurasi build mobile.
- Di kolom Supabase **Client IDs**, masukkan **Web Client ID terlebih dahulu**,
  lalu Android Client ID, dipisahkan koma; tambahkan iOS Client ID bila membuat
  login iOS. Urutan Web pertama diwajibkan dokumentasi Supabase untuk konfigurasi
  beberapa platform. Web ID juga dipakai aplikasi sebagai `serverClientId`.
- Pastikan **Application type** pada Google Cloud Console benar-benar `Android`
  untuk client Android. Salin hanya nilai `client_id` yang berakhiran
  `.apps.googleusercontent.com`, bukan seluruh isi file JSON. File JSON dengan
  top-level `installed` adalah kredensial **Desktop app**, bukan bukti bahwa
  client Android sudah dibuat. Buat client Android di Google Cloud Console dan
  cek tipe yang tercantum di halaman Clients sebelum memasukkannya ke Supabase.
- Buat juga OAuth client bertipe `Web application` pada project Google Cloud yang
  sama. Untuk alur native Android ini, `Authorized JavaScript origins` dan
  `Authorized redirect URIs` boleh kosong. Isi keduanya hanya jika kelak memakai
  browser-based web OAuth: origins berisi origin situs (misalnya
  `https://app.example.com`, tanpa path), dan redirect URI harus persis callback
  URL yang ditampilkan Supabase pada konfigurasi provider Google. Web Client ID
  dipakai sebagai `serverClientId` agar ID token ditujukan ke backend/Supabase;
  Client Secret Web hanya dimasukkan ke konfigurasi provider Google di Supabase.
  Panduan Google untuk alur Android native juga memperbolehkan kolom URL/origin
  Web client kosong; lihat [panduan Google Sign-In Android](https://codelabs.developers.google.com/sign-in-with-google-android)
  dan [konfigurasi Google provider Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google?platform=android).
- Untuk Android buat OAuth client dengan package `id.healty.healty_mobile` dan
  SHA-1 sertifikat debug serta release. Untuk iOS gunakan bundle ID
  `id.healty.healtyMobile`. Di iOS, masukkan reversed iOS Client ID ke
  `CFBundleURLSchemes` selain skema recovery yang sudah ada. Tambahkan OAuth
  Client ID Web dan iOS saat build aplikasi (lihat langkah 6). Uji konfigurasi
  rilis dan debug secara terpisah.
- Debug signing key pada workspace ini saat ini menghasilkan SHA-1
  `E6:EB:6A:CC:4E:BC:38:76:DB:AF:26:55:E8:24:EA:79:E4:25:FC:DA` untuk alias
  `androiddebugkey`. Ini hanya untuk build debug pada mesin ini; buat client
  OAuth Android terpisah untuk SHA-1 release/Play App Signing dan untuk setiap
  workstation debug lain yang digunakan.
- Tambahkan domain production/staging yang digunakan pada redirect allow-list
  Supabase bila kelak memakai alur web OAuth.

Google login mobile menggunakan Google Sign-In native lalu menukar ID token dan
access token ke Supabase Auth. Ini berbeda dari login web OAuth redirect.

## 3. Siapkan backend

Isi secrets environment backend, lalu restart/redeploy backend:

```text
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_PUBLISHABLE_KEY=<publishable-key>
SUPABASE_SECRET_KEY=<secret-key>
GEMINI_API_KEY=<Gemini API key>
```

Service-role key dan Gemini key hanya untuk backend. Jangan taruh keduanya di
Flutter, web bundle, issue, atau Git. Pastikan `/ready` berubah ke siap; endpoint
ini menguji konfigurasi Gemini dan koneksi Supabase beserta kontrak skema live.
Status siap tetap tidak membuktikan bahwa dataset RAG/obat/fasilitas sudah terisi
atau sudah diverifikasi.

## 4. Aktifkan RAG dan data medis dengan aman

Database kosong tidak otomatis mempunyai basis pengetahuan, obat, atau fasilitas.
Seeder yang ada bukan pengganti data produksi yang sudah diverifikasi.

1. Siapkan dokumen primer yang boleh digunakan dan metadata halaman/bab/URL.
2. Tinjau teks dan setiap klaim dengan klinisi berkualifikasi. Sampai disetujui,
   biarkan `clinical_review_status='unreviewed'`; RAG memang akan menahan jawaban
   berbasis korpus kosong/unreviewed.
3. Generate ulang embedding dengan `gemini-embedding-001` berdimensi 768.
   Jangan memakai embedding lama dari model/dimensi lain.
4. Ikuti `docs/clinical-rag-review.md`; seed kulit/luka saat ini sengaja tetap
   unreviewed. Jangan mengubahnya menjadi approved hanya agar chatbot berisi.
5. Obat perlu data produk BPOM, NIE aktif, sumber produk, sumber klinis terpisah,
   dan verifikasi baru. Fasilitas perlu sumber Kemenkes/SATUSEHAT dan verifikasi
   lokasi, jenis, nomor kontak, IGD/jam operasi. Data tanpa provenance ditahan.
6. Dapatkan akses data/API resmi sebelum impor. SATUSEHAT dapat memerlukan
   persetujuan/credential mitra; jangan menganggap data seed atau OSM sebagai
   daftar resmi yang lengkap.

Konsekuensinya, aplikasi dapat berjalan dengan benar tetapi hasil RAG, katalog
obat terverifikasi, atau fasilitas resmi bisa kosong sampai data siap. Jangan
menampilkan data tidak terverifikasi seolah-olah resmi.

## 5. Perbarui data dan credentials lokal

Atur backend `.env` lokal/hosting sesuai `.env.example`. Jangan commit `.env`.
Untuk menjalankan aplikasi gunakan URL backend yang dapat dijangkau perangkat
(emulator Android biasanya `http://10.0.2.2:8000/api/v1`, perangkat fisik perlu
alamat jaringan yang dapat dicapai, rilis harus HTTPS).

## 6. Ambil dependency dan build mobile

Setelah kredensial OAuth Client ID tersedia, dari folder `mobile/`:

```bash
flutter pub get
flutter run \
  --dart-define=HEALTY_API_URL=https://<backend>/api/v1 \
  --dart-define=SUPABASE_URL=https://<project-ref>.supabase.co \
  --dart-define=SUPABASE_PUBLISHABLE_KEY=<publishable-key> \
  --dart-define=GOOGLE_WEB_CLIENT_ID=<web-client-id>.apps.googleusercontent.com \
  --dart-define=GOOGLE_IOS_CLIENT_ID=<ios-client-id>.apps.googleusercontent.com
```

`GOOGLE_IOS_CLIENT_ID` hanya dibutuhkan untuk build iOS. OAuth client ID adalah
identifier publik, tetapi jangan gunakan client secret. Build bawaan HEALTY
sekarang memakai Web Client ID publik proyek yang sudah dikonfirmasi; argumen
`GOOGLE_WEB_CLIENT_ID` di atas tetap tersedia bila memakai proyek OAuth lain.
Untuk distribusi, tambahkan nilai `--dart-define` yang sama ke konfigurasi build
rilis/CI dengan secret manager untuk menjaga URL/key proyek tidak tersimpan pada
command history.

## 7. Verifikasi staging sebelum rilis

- Buat dua pengguna uji, uji email/password, Google di Android dan iOS yang
  tersedia, recovery email, restart aplikasi, refresh sesi, dan logout.
- Uji akses pasien dengan dua akun: data konsultasi/hasil scan akun A tidak boleh
  terlihat oleh B; tanpa token endpoint privat harus menolak.
- Jalankan seeder hanya setelah sumber dan kelayakan akses datanya dikonfirmasi.
  Verifikasi jumlah approved RAG, metadata sumber, embedding model/dimensi, lalu
  uji retrieval dan jawaban bersitasi bersama reviewer klinis.
- Uji upload foto/PDF, timeout, unggah gagal, retry, serta pembacaan file privat.
- Pastikan facility dan medicine kosong/parsial diberi status sumber yang jujur;
  uji lokasi, izin GPS ditolak, jaringan gagal, dan fallback OSM.
- Jalankan regression/analyzer/test di lingkungan developer dan smoke test Android
  serta iOS nyata. Migrasi, akun Google, email, konektivitas provider, data, dan
  deployment tetap harus diuji terhadap proyek staging Anda.

## Yang perlu Anda siapkan untuk saya

Jangan kirim client secret Google atau service-role key di chat. Yang diperlukan
untuk mengaktifkan dan menguji integrasi adalah:

1. OAuth **Android Client ID** dari client bertipe Android (package
   `id.healty.healty_mobile` + SHA-1) dan **Web Client ID** dari client bertipe
   Web. Masukkan Google Client Secret sendiri ke Supabase Dashboard. Untuk build
   debug, ambil SHA-1 dengan `cd mobile/android && ./gradlew signingReport`;
   untuk rilis Play, gunakan SHA-1 App signing certificate dari Play Console.
2. OAuth **iOS Client ID** bila ingin mendukung iOS.
3. URL proyek Supabase dan publishable/anon key untuk konfigurasi build lokal.
   Simpan service-role key dan Gemini key hanya di backend secrets.
4. Konfirmasi setelah baseline + migration berhasil dijalankan; kirim error SQL
   yang tersisa dengan nilai rahasia disamarkan.
5. Kredensial/dataset resmi untuk RAG, katalog obat, dan fasilitas setelah izin
   pemakaian diperoleh; klinisi perlu melakukan review/approval isi korpus.

## Kunci Supabase yang terekspos

Jika nilai `sb_secret_...` pernah dikirim atau disimpan di tempat yang tidak
tepercaya, anggap bocor. Di Dashboard → **Settings → API Keys**, buat secret key
pengganti. Ganti nilai `SUPABASE_SECRET_KEY` di semua backend/hosting/skrip lokal
yang memerlukannya, lalu pastikan backend berfungsi dan baru hapus secret key
yang lama. Supabase menganjurkan mengganti pemakaian di semua komponen sebelum
menonaktifkan key yang bocor ([panduan rotasi resmi](https://supabase.com/docs/guides/security/rotate-leaked-api-keys)).
Publishable key boleh dipasang di aplikasi, tetapi tetap batasi data dengan RLS;
secret key hanya untuk backend dan seeder tepercaya.

Status proyek Anda belum dapat saya verifikasi secara langsung: skrip SQL,
provider Google, email, dan credentials pada proyek Supabase baru belum dijalankan
atau diisi dari workspace ini.

Catatan implementasi lokal: dependency `google_sign_in` telah ditambahkan di
`mobile/pubspec.yaml`. Resolusi paket tidak dapat diselesaikan di sandbox ini
karena akses `pub.dev` diblokir. Jalankan `flutter pub get` di mesin developer
yang memiliki akses paket sebelum analyze/build; setelah itu commit lockfile
yang dihasilkan.
