# 04 — Easy Development (Bobot 10%)

Dokumen ini menjelaskan cara menyiapkan dan menjalankan lingkungan pengembangan BantuSehat secara otomatis — dari satu perintah setup hingga build APK rilis, tanpa perlu menghafal argumen panjang.

**Ringkasan untuk penilai.** Setelah `git clone`, satu perintah `docker compose up` menghasilkan aplikasi yang lengkap dan terisi data, dengan Docker sebagai satu-satunya syarat. BantuSehat memakai banyak layanan (Supabase dengan pgvector, Gemini, Groq, Daily, Telegram, Web Push), jadi kemudahan dibangun berlapis:

| Lapisan | Yang diotomasi | Bukti |
|---|---|---|
| Infrastruktur | Supabase lokal lengkap (Postgres + pgvector, Auth, REST, Storage), 68 berkas SQL berurutan (1 skema dasar + 67 migrasi), seed data klinis, 2 akun demo, backend, web | [`docker-compose.yml`](../../docker-compose.yml), [`docs/LOCAL_DOCKER.md`](../LOCAL_DOCKER.md) |
| Kunci internal | Kunci enkripsi data medis, pasangan VAPID, dan secret dispatch dibuat sendiri | [`autogen.py`](../../scripts/bantusehat_setup/autogen.py) |
| Kunci pihak ketiga | Panduan interaktif per layanan; tiap kunci dicek formatnya lalu diuji langsung ke penyedianya | [`wizard.py`](../../scripts/bantusehat_setup/wizard.py) |
| Bukti berulang | Job CI `compose` membangun stack dari nol pada setiap push, memeriksa idempotensi migrasi, dan menguji login akun demo | [`ci.yml`](../../.github/workflows/ci.yml) |
| Lintas OS | Hanya Docker yang dibutuhkan; `.gitattributes` menjaga skrip tetap LF di Windows; port bisa diatur | [`.gitattributes`](../../.gitattributes) |

---

## 0. Satu Perintah: Docker Compose

```bash
git clone https://github.com/Rafa-Smart/BantuSehat.git && cd BantuSehat
docker compose up            # atau ./bantusehat up
```

| Yang terjadi | Detail |
|---|---|
| Supabase lokal hidup | `db`, `auth`, `rest`, `storage`, di belakang gateway dengan path sama seperti Supabase cloud |
| Skema dibangun | `migrate` menjalankan [`scripts/migrations.txt`](../../scripts/migrations.txt); setiap file dicatat beserta checksum, jadi run berikutnya hanya menjalankan migrasi baru |
| Data diisi | `seed` mengisi 35 modul skrining, katalog obat, fasilitas terverifikasi, korpus RAG ber-embedding (bila ada `GEMINI_API_KEY`), dan akun demo; data yang tidak berubah tidak diproses ulang |
| Aplikasi jalan | backend FastAPI dan web Next.js dengan hot reload; kode di-mount dari laptop |
| Siap dipakai | http://localhost:3000, login `pasien.demo@example.com` / `DemoLokal123!` |

Kunci Supabase lokal di compose bersifat publik tetapi aman: kunci itu membawa klaim `iss=bantusehat-local-dev`, dan backend produksi menolak untuk start bila memakainya. Detail lengkap ada di [`docs/LOCAL_DOCKER.md`](../LOCAL_DOCKER.md).

---

## 1. BantuSehat CLI — Satu Alat untuk Semua Kebutuhan

[`./bantusehat`](../../bantusehat) adalah CLI interaktif berbasis Python (zero dependency baru) yang membungkus semua perintah pengembangan dengan output berwarna dan pesan error yang deskriptif.

```
./bantusehat help           # Daftar semua perintah
./bantusehat up             # Stack lokal lengkap via Docker (Supabase + data + backend + web)
./bantusehat logs seed      # Ikuti log satu layanan
./bantusehat down           # Hentikan stack (data tetap)
./bantusehat reset          # Database lokal dari nol
./bantusehat setup          # Panduan laptop: dependensi, kunci otomatis, API key
./bantusehat setup gemini   # Isi/ganti satu layanan (supabase, gemini, groq, daily, telegram, google)
./bantusehat setup status   # Lihat layanan yang aktif dan yang dilewati
./bantusehat setup prod     # Panduan ke produksi: Supabase cloud, migrasi, seed, HF Space, Vercel
./bantusehat doctor         # Periksa tools, versi, .env dibanding .env.example, kunci internal
./bantusehat doctor --live  # Sama, ditambah uji kunci langsung ke penyedia
./bantusehat status         # Apa yang berjalan di laptop ini
./bantusehat status --prod  # Cek produksi (--wake membangunkan HF Space)
./bantusehat dev            # Backend + web lokal, Supabase cloud dari .env
./bantusehat dev web        # Hanya Next.js di http://localhost:3000
./bantusehat dev api        # Hanya FastAPI lokal di http://localhost:8000
./bantusehat test           # Semua tes (backend + web + mobile)
./bantusehat lint           # Ruff + ESLint + flutter analyze
./bantusehat db migrate     # Terapkan migrasi (lokal Docker; --cloud untuk Supabase di .env)
./bantusehat db seed        # Seed data awal lalu verifikasi jumlah baris (--cloud untuk cloud)
./bantusehat build apk      # Build APK release (--dart-define dibaca dari .env otomatis)
./bantusehat deploy backend # Push ke Hugging Face Space
./bantusehat deploy web     # Deploy ke Vercel
```

**Alur onboarding developer baru:**
```bash
git clone https://github.com/Rafa-Smart/BantuSehat.git && cd BantuSehat
./bantusehat setup    # panduan interaktif, lihat di bawah
./bantusehat doctor   # verifikasi semua siap
./bantusehat up       # semua di laptop (Docker), atau ./bantusehat dev untuk Supabase cloud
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
./bantusehat db migrate --cloud          # Skema dulu (idempoten, ada rencana + konfirmasi)
./bantusehat db seed --cloud             # Seed semua, lalu verifikasi jumlah baris
./bantusehat db seed screening --cloud   # Hanya 35 modul skrining (293 pertanyaan)
./bantusehat db seed knowledge --cloud   # Knowledge klinis (butuh GEMINI_API_KEY untuk embedding)
./bantusehat db seed facilities --cloud  # Fasilitas kesehatan (Puskesmas, RS)
./bantusehat db verify --cloud           # Hitung baris tanpa mengubah apa pun
# Tanpa --cloud: target Supabase lokal di Docker. Katalog obat tidak di-seed (diambil live dari Cek BPOM).
```

Skema awal: [`scripts/setup_supabase_db.sql`](../../scripts/setup_supabase_db.sql)  
Urutan migrasi (satu sumber untuk Docker dan cloud): [`scripts/migrations.txt`](../../scripts/migrations.txt)  
Panduan Supabase baru: [`docs/NEW_SUPABASE_PROJECT_SETUP.md`](../NEW_SUPABASE_PROJECT_SETUP.md)

---

## 6. CI Otomatis (GitHub Actions)

[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) menjalankan 4 job paralel pada setiap push ke `main`:

| Job | Perintah |
|---|---|
| compose | `docker compose up` dari nol, tunggu skema siap, cek migrasi idempoten, login akun demo |
| backend | `pytest backend/tests/` + tes panduan setup |
| web | `tokens:check && arch:check && typecheck && vitest` |
| mobile | `flutter analyze && flutter test` |
