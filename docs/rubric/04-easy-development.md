# 04 — Easy Development (Bobot 10%)

Dokumen ini menjelaskan cara menyiapkan dan menjalankan lingkungan pengembangan BantuSehat secara otomatis — dari satu perintah setup hingga build APK rilis, tanpa perlu menghafal argumen panjang.

---

## 1. BantuSehat CLI — Satu Alat untuk Semua Kebutuhan

[`./bantusehat`](../../bantusehat) adalah CLI interaktif berbasis Python (zero dependency baru) yang membungkus semua perintah pengembangan dengan output berwarna dan pesan error yang deskriptif.

```
./bantusehat help           # Daftar semua perintah
./bantusehat setup          # Panduan langkah demi langkah: dependensi, kunci otomatis, API key
./bantusehat setup gemini   # Isi/ganti satu layanan (supabase, gemini, groq, daily, telegram, google)
./bantusehat setup status   # Lihat layanan yang aktif dan yang dilewati
./bantusehat doctor         # Periksa tools, versi, dan konfigurasi .env
./bantusehat check          # Ping HF Space + Supabase, verifikasi koneksi live
./bantusehat wake           # Bangunkan HF Space dari cold start
./bantusehat run            # Jalankan web dev server + cek HF Space
./bantusehat run web        # Hanya Next.js di http://localhost:3000
./bantusehat run backend    # Hanya FastAPI lokal di http://localhost:8000
./bantusehat test           # Semua tes (backend + web + mobile)
./bantusehat lint           # Ruff + ESLint + flutter analyze
./bantusehat seed           # Seed semua data awal ke Supabase
./bantusehat build apk      # Build APK release (--dart-define dibaca dari .env otomatis)
./bantusehat deploy backend # Push ke Hugging Face Space
./bantusehat deploy web     # Deploy ke Vercel
```

**Alur onboarding developer baru:**
```bash
git clone https://github.com/Rafa-Smart/BantuSehat.git && cd BantuSehat
./bantusehat setup    # panduan interaktif, lihat di bawah
./bantusehat doctor   # verifikasi semua siap
./bantusehat run      # mulai development
```

**Isi `./bantusehat setup`:**

1. Membuat `.env` dan `web/.env.local` dari template. File yang sudah ada tidak ditimpa.
2. Memasang dependensi backend, web, dan Flutter (`--tanpa-install` untuk melewati).
3. Membuat kunci internal otomatis: kunci enkripsi data medis, pasangan VAPID Web Push,
   dan secret dispatch. Nilai yang sudah ada tidak pernah diganti; mengganti kunci
   enkripsi membuat data terenkripsi tidak bisa dibaca lagi.
4. Memandu enam layanan eksternal satu per satu: Supabase (wajib), Gemini (disarankan),
   Groq, Daily, Telegram, dan Google Sign-In (opsional). Tiap layanan menampilkan
   kegunaannya, akibat bila dilewati, langkah mengambil kunci, lalu kolom input.
   Enter kosong melewati layanan. Format kunci dicek, lalu kunci diuji langsung ke
   penyedianya. Input secret tidak ditampilkan di layar.
5. Ringkasan akhir: layanan aktif dan perintah untuk mengisi yang dilewati.

Kunci Supabase juga disalin ke `web/.env.local` agar web memakai proyek yang sama.
Untuk CI atau skrip, gunakan `./bantusehat setup --yes` (tanpa pertanyaan).
Tes panduan: `.venv/bin/python -m pytest scripts/bantusehat_setup/tests -q`.

---

## 2. Makefile — Untuk CI/CD dan Automation

[`Makefile`](../../Makefile) tetap tersedia untuk GitHub Actions dan skrip automation:

```bash
make setup        # Pasang semua dependensi
make test         # Semua tes (backend + web + mobile)
make lint         # Ruff + ESLint + flutter analyze
make seed         # Seed semua data ke Supabase
make verify       # ERD check + docs verify + make test
make dev-web      # Jalankan Next.js dev server
make dev-backend  # Jalankan FastAPI lokal (uvicorn --reload)
make check        # Verifikasi koneksi live
make erd          # Update docs/database/ERD.md
```

---

## 3. VS Code Integration

[`.vscode/tasks.json`](../../.vscode/tasks.json) menyediakan 12 task yang dapat dijalankan langsung dari VS Code (`Ctrl+Shift+P` → *Tasks: Run Task*):

- BantuSehat: Setup, Doctor, Check, Wake HF Space
- BantuSehat: Run Web, Run Backend (lokal)
- BantuSehat: Test (semua), Test Backend, Test Web, Test Mobile
- BantuSehat: Lint (semua), Build APK

[`.vscode/extensions.json`](../../.vscode/extensions.json) merekomendasikan 10 extension yang dibutuhkan untuk development ketiga platform (Python/Ruff, Flutter/Dart, ESLint, Tailwind).

---

## 4. Konfigurasi Environment

| File Contoh | Cakupan | Keterangan |
|---|---|---|
| [`.env.example`](../../.env.example) | Supabase, Gemini, Daily, Telegram, VAPID | Disalin otomatis ke `.env` saat `setup` |
| [`web/.env.example`](../../web/.env.example) | `HEALTY_API_URL`, `SUPABASE_*` | Disalin ke `web/.env.local` saat `setup` |

`./bantusehat doctor` memeriksa semua variabel wajib dan memberi pesan jelas mana yang belum diisi.

`./bantusehat build apk` membaca nilai dari `.env` secara otomatis dan mengisi `--dart-define` tanpa perlu mengetik ulang.

---

## 5. Seed Data & Skema Database

```bash
./bantusehat seed                # Seed semua sekaligus
./bantusehat seed screening      # Hanya 35 modul skrining (292 pertanyaan)
./bantusehat seed knowledge      # Knowledge klinis KMK/WHO
./bantusehat seed medicines      # Database obat BPOM PIONAS
./bantusehat seed facilities     # Fasilitas kesehatan (Puskesmas, RS)
```

Skema awal: [`scripts/setup_supabase_db.sql`](../../scripts/setup_supabase_db.sql)  
Migrasi berurutan: `scripts/migration_*.sql`  
Panduan Supabase baru: [`docs/NEW_SUPABASE_PROJECT_SETUP.md`](../NEW_SUPABASE_PROJECT_SETUP.md)

---

## 6. CI Otomatis (GitHub Actions)

[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) menjalankan 3 job paralel pada setiap push ke `main`:

| Job | Perintah |
|---|---|
| backend | `pytest backend/tests/` |
| web | `tokens:check && arch:check && typecheck && vitest` |
| mobile | `flutter analyze && flutter test` |
