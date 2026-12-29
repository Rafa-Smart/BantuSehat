# BantuSehat (HEALTY) — Panduan Operasional, Deploy & Rilis

Dokumen ini merangkum seluruh informasi teknis penting untuk mengelola repositori, menjalankan verifikasi lokal, men-deploy backend ke Hugging Face Spaces, men-deploy web ke Vercel, serta mem-build dan merilis APK Android beserta konfigurasi Google OAuth.

> **Aturan Keamanan Mutlak:** Jangan pernah menaruh atau meng-commit `client_secret`, `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, `DAILY_API_KEY`, `TELEGRAM_BOT_TOKEN`, `DATA_ENCRYPTION_KEY`, atau password keystore (`mobile/android/key.properties`, `*.jks`) ke GitHub atau ke dalam bundle Flutter/Next.js.

---

## 1. Struktur Proyek & Repositori

- **Remote GitHub:** `https://github.com/Rafa-Smart/BantuSehat.git`
- **Direktori utama:**
  - `backend/` — FastAPI backend (clean architecture, RAG, OCR, vision, auth, notifikasi).
  - `web/` — Next.js frontend (App Router, Tailwind CSS v4, BFF proxy `/api/healty/[...path]`).
  - `mobile/` — Flutter app (`id.healty.healty_mobile`, versi saat ini di `mobile/pubspec.yaml`: `1.0.7+8`).
  - `deploy/huggingface/` — Skrip & konfigurasi deploy backend ke Hugging Face Spaces (Gradio SDK).
  - `scripts/` — Skrip migrasi SQL Supabase, seeder, webhook Telegram, VAPID Web Push, dan audit dokumen.

---

## 2. Alur Upload ke GitHub & CI Otomatis

### Push perubahan ke GitHub
```bash
git status
git add <file-yang-diubah>
git commit -m "feat: deskripsi singkat perubahan"
git push origin main
```

### Continuous Integration (`.github/workflows/ci.yml`)
Setiap `push` ke `main` atau `pull_request` otomatis menjalankan 3 job di GitHub Actions:
1. **backend** (Python 3.11):
   `PYTHONPATH=backend:. python -m pytest backend/tests backend/tests/run_tests.py`
2. **web** (Node 22, di `web/`):
   `npm run tokens:check && npm run arch:check && npm run typecheck && npm test`
3. **mobile** (Flutter 3.47.4, di `mobile/`):
   `flutter pub get && flutter analyze && flutter test`

### Verifikasi Lokal Sebelum Push / Rilis (`Makefile`)
```bash
make setup    # Pasang dependensi backend (.venv), web (npm), dan mobile (flutter)
make test     # Jalankan test backend, web (arch + tsc), dan mobile (analyze + test)
make erd      # Perbarui docs/database/ERD.md dari skema SQL
make verify   # Cek ERD, konsistensi dokumentasi, lalu jalankan make test
```

---

## 3. Deploy Backend ke Hugging Face Spaces (Gradio + FastAPI)

Backend dijalankan gratis di Hugging Face Spaces menggunakan SDK Gradio (`deploy/huggingface/run.py`) yang mengekspos FastAPI pada port `7860`.

### Cara Deploy / Update Backend
Dari root proyek, jalankan:
```bash
./bantusehat deploy backend   # membuatkan Space milik Anda bila belum ada (butuh: hf auth login)
```
Saat diminta password Git, masukkan **Hugging Face Access Token** dengan role `Write` (dibuat di `https://huggingface.co/settings/tokens`).

Skrip tersebut akan menyalin:
- `deploy/huggingface/run.py`, `Dockerfile`, `requirements.txt`, `packages.txt`, `README.md`
- Seluruh folder `backend/app/`

### Environment Secrets di Hugging Face Space
Pastikan variabel berikut diisi di **Space → Settings → Variables and secrets** (lihat template di `.env.example`):

| Variabel | Keterangan |
|---|---|
| `SUPABASE_URL` | URL proyek Supabase (`https://<project-ref>.supabase.co`) |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable/anon key Supabase |
| `SUPABASE_SECRET_KEY` | Service-role / secret key Supabase (**khusus backend**) |
| `GEMINI_API_KEY` | API key Google AI Studio |
| `GEMINI_MODEL` | Default: `gemini-2.5-flash` |
| `PUBLIC_WEB_URL` | URL web produksi (`https://www.bantusehat.web.id`) |
| `DATA_ENCRYPTION_KEY` / `DATA_ENCRYPTION_KEYS` / `DATA_ENCRYPTION_ACTIVE_KEY_ID` | Kunci enkripsi AES-256-GCM profil medis & SOAP |
| `DAILY_API_KEY` | API key Daily.co untuk konsultasi video (jika kosong, endpoint video return `503`) |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_DISPATCH_SECRET`, `TELEGRAM_WEBHOOK_SECRET_TOKEN`, `TELEGRAM_WEBHOOK_PUBLIC_URL` | Konfigurasi bot pengingat Telegram (`@BantuSehatBot`) |
| `WEB_PUSH_VAPID_PUBLIC_KEY`, `WEB_PUSH_VAPID_PRIVATE_KEY`, `WEB_PUSH_VAPID_SUBJECT` | Konfigurasi Web Push (generate via `scripts/generate_web_push_keys.py`) |

### Endpoint Cek Kesehatan Backend
- `GET /health` — Healthcheck dasar
- `GET /ready` — Readiness probe (menguji koneksi Supabase + Gemini)
- `GET /docs` & `GET /redoc` — Dokumentasi Swagger / ReDoc

---

## 4. Deploy Frontend Web (Next.js / Vercel)

Konfigurasi Vercel sudah tersedia di `vercel.json` di root:
- **Install:** `npm install --no-package-lock && npm ci --prefix web`
- **Build:** `npm run build --prefix web`
- **Output:** `web/.next`

### Environment Variables Web (`web/.env.example`)
Isi di Vercel Project Settings (atau `web/.env.local` untuk lokal):
- `HEALTY_API_URL` — URL API backend (mis. `https://rafa-smart-ai-healty-backend.hf.space/api/v1`)
- `SUPABASE_URL` — URL proyek Supabase
- `SUPABASE_PUBLISHABLE_KEY` — Publishable key Supabase
- Tautan unduh APK tidak memakai variabel lingkungan: isi baris `android` di tabel `app_download_links` (Supabase). Web membacanya ulang sekitar satu menit setelah diganti.
- `COOKIE_SECURE` — Biarkan kosong / `true` di production HTTPS; isi `false` hanya untuk `http://localhost` production lokal

### Perintah Lokal Web
```bash
cd web
npm run dev      # Jalankan dev server di http://localhost:3000
npm run verify   # tokens:check, arch:check, lint, typecheck, test
```

---

## 5. Build & Rilis Mobile (Flutter Android APK + Google OAuth)

### Identitas Aplikasi & Google OAuth (Publik)
- **Android Package Name (`applicationId`):** `id.healty.healty_mobile` (di `mobile/android/app/build.gradle.kts`)
- **Web Client ID Google OAuth (Publik):**
  - Project **`gopulih`** *(default di `mobile/lib/data/auth/native_google_identity_provider.dart`)*:
    `563508472365-ihajk446173g1bvoklei5eqcqf7kb8tg.apps.googleusercontent.com`
  - Alternatif Project **`healthone-514409`**:
    `249569777758-421g9444v8b23vanrk3605qmqike1mdk.apps.googleusercontent.com`

### Fingerprint SHA-1 Sertifikat Android
- **Release Keystore** (`mobile/android/app/healty-release.jks`, alias `healty-upload`):
  ```text
  4D:92:E7:AD:D6:BE:EA:70:BF:1D:18:A9:38:45:9E:F9:B7:59:9E:F6
  ```
- **Debug Keystore** (`~/.android/debug.keystore`, alias `androiddebugkey`):
  ```text
  83:75:1C:25:5E:2A:3C:FF:79:AF:33:1C:51:58:DB:59:8C:AF:1D:63
  ```

Cek ulang SHA-1 kapan saja dengan `keytool`:
```bash
keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android
```

### Checklist Wajib Agar Login Google Jalan di APK
1. **Google Cloud Console → APIs & Services → Credentials:**
   - Pastikan ada **OAuth Client ID tipe `Web application`** (dipakai sebagai `GOOGLE_WEB_CLIENT_ID` / `serverClientId`).
   - Pastikan ada **OAuth Client ID tipe `Android`** (bukan `Desktop app` / `installed`) dengan package `id.healty.healty_mobile` dan SHA-1 Release (`4D:92:...`) serta Debug (`83:75:...`).
2. **Supabase Dashboard → Authentication → Providers → Google:**
   - Aktifkan provider Google dengan **Client ID** dan **Client Secret** dari Web application.
   - Pada kolom **Client IDs**, masukkan **Web Client ID terlebih dahulu**, lalu Android Client ID dipisahkan koma.
   - Di **Authentication → URL Configuration**, pastikan redirect `id.healty.mobile://auth/reset-password` terdaftar.

### Perintah Build APK Rilis
Pastikan `mobile/android/key.properties` sudah terisi (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`), lalu dari folder `mobile/`:
```bash
flutter pub get
flutter build apk --release \
  --dart-define=HEALTY_API_URL=https://rafa-smart-ai-healty-backend.hf.space/api/v1 \
  --dart-define=SUPABASE_URL=https://<project-ref>.supabase.co \
  --dart-define=SUPABASE_PUBLISHABLE_KEY=<supabase-publishable-key> \
  --dart-define=GOOGLE_WEB_CLIENT_ID=563508472365-ihajk446173g1bvoklei5eqcqf7kb8tg.apps.googleusercontent.com
```
Hasil APK akan tersimpan di:
- `mobile/build/app/outputs/flutter-apk/app-release.apk`

---

## 6. Setup & Maintenance Database Supabase

- Skema awal & tabel inti: `scripts/setup_supabase_db.sql`
- Migrasi lanjutan (jalankan berurutan di Supabase SQL Editor bila membuat project baru): urutan resmi di `scripts/migrations.txt`
- Migrasi baru: tambahkan nama file di baris terakhir `scripts/migrations.txt`; `docker compose up` akan menjalankannya sekali dan mencatatnya di `bantusehat_meta.schema_migrations`
- Database lokal untuk development (Supabase lengkap + data + akun demo): `docker compose up`, lihat `docs/LOCAL_DOCKER.md`
- Panduan lengkap setup project Supabase baru: `docs/NEW_SUPABASE_PROJECT_SETUP.md`
- Audit kesiapan Flutter sebelum rilis: `docs/FLUTTER_FUNCTIONAL_AUDIT.md`
- Webhook Telegram (setelah backend live):
  ```bash
  .venv/bin/python scripts/configure_telegram_webhook.py
  ```
