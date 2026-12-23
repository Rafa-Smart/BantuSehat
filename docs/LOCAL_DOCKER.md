# Stack Lokal dengan Docker Compose

`docker compose up` menyalakan seluruh BantuSehat di laptop: Supabase, database terisi, backend, dan web. Dokumen ini menjelaskan apa yang terjadi, alasan desainnya, dan cara mengatasi masalah umum.

## Apa yang berjalan

```mermaid
flowchart LR
    B["Browser / HP"] -->|":3000"| WEB["web<br/>Next.js dev + BFF"]
    B -->|":54321"| GW
    WEB -->|"http://backend:8000"| API["backend<br/>FastAPI --reload"]
    WEB -->|"http://supabase-gateway:8000"| GW["supabase-gateway<br/>nginx"]
    API --> GW
    GW -->|/auth/v1| AUTH["auth<br/>GoTrue"]
    GW -->|/rest/v1| REST["rest<br/>PostgREST"]
    GW -->|/storage/v1| ST["storage<br/>Storage API"]
    AUTH --> DB[("db<br/>Postgres 17 + pgvector")]
    REST --> DB
    ST --> DB
    MIG["migrate (sekali jalan)"] --> DB
    SEED["seed (sekali jalan)"] --> GW
    AUTH -.->|SMTP| MAIL["mailpit"]
```

| Layanan | Image | Fungsi |
|---|---|---|
| `db` | `supabase/postgres` | Postgres dengan ekstensi dan peran Supabase (`anon`, `authenticated`, `service_role`, skema `auth`/`storage`) |
| `auth` | `supabase/gotrue` | Login email/sandi, JWT, reset sandi (email tertangkap Mailpit) |
| `rest` | `postgrest/postgrest` | REST + RPC di atas skema `public`, menegakkan RLS |
| `storage` | `supabase/storage-api` | Bucket `medical-scans`, signed upload URL |
| `supabase-gateway` | `nginx` | Satu pintu dengan path persis Supabase cloud |
| `migrate` | `supabase/postgres` | Menjalankan [`scripts/migrations.txt`](../scripts/migrations.txt) berurutan |
| `seed` | image backend | Mengisi data klinis dan akun demo |
| `backend` | [`docker/backend.Dockerfile`](../docker/backend.Dockerfile) | FastAPI + Tesseract/Poppler untuk OCR lab |
| `web` | [`docker/web.Dockerfile`](../docker/web.Dockerfile) | Next.js dev server |
| `mailpit` | `axllent/mailpit` | Kotak surat uji |
| `studio`, `meta` | profil `studio` | Supabase Studio (opsional) |

Terukur di mesin Linux 8 CPU: dari database kosong sampai `/api/v1/ready` berstatus `ready` sekitar 2 menit (image sudah terunduh), dengan total memori seluruh container sekitar 0,9 GB.

## Keputusan desain

**Kode yang sama untuk lokal dan cloud.** Gateway meniru path Supabase cloud (`/auth/v1`, `/rest/v1`, `/storage/v1`), sehingga backend, web, dan Flutter tidak punya cabang kode khusus Docker. Yang berbeda hanya nilai `SUPABASE_URL`.

**Migrasi berurutan dengan catatan.** [`scripts/migrations.txt`](../scripts/migrations.txt) adalah satu-satunya sumber urutan, dipakai oleh Docker maupun oleh panduan [Supabase cloud baru](NEW_SUPABASE_PROJECT_SETUP.md). [`docker/migrate.sh`](../docker/migrate.sh) mencatat setiap file beserta checksum di `bantusehat_meta.schema_migrations` (skema yang tidak diekspos PostgREST). Akibatnya:
- `docker compose up` berikutnya hanya menjalankan migrasi baru;
- file migrasi yang diubah setelah dijalankan memberi peringatan, tidak diam-diam dijalankan ulang;
- file `migration_*.sql` yang lupa didaftarkan di manifest dilaporkan.

**Seed idempoten dan hemat.** [`docker/seed.py`](../docker/seed.py) memakai seeder asli di `scripts/` tanpa salinan logika. Daftar seeder hanya ada di [`scripts/seed_manifest.json`](../scripts/seed_manifest.json) dan dipakai bersama oleh `./bantusehat db seed` dan job ini, sehingga laptop mana pun menghasilkan isi database yang sama. Setiap kelompok data (skrining, fasilitas, korpus RAG) disimpan sidik jarinya dari berkas datanya sendiri; mengubah keputusan review di `data/clinical_review_decisions.json` memicu embedding ulang korpus RAG. Katalog obat tidak di-seed: aplikasi mengambilnya langsung dari Cek BPOM. Kelompok yang datanya tidak berubah dilewati, jadi kuota embedding Gemini tidak terbuang saat restart. Seeder yang menolak data karena gagal kontrak provenance (kode keluar 2) dilaporkan sebagai penahanan yang disengaja, bukan error.

**Seed diverifikasi, tidak hanya dijalankan.** `./bantusehat db seed` (lokal) dan `db seed --cloud` menghitung baris tabel sesudahnya (daftar di `verify` pada manifest) dan gagal bila ada yang kosong. Korpus RAG butuh `GEMINI_API_KEY` karena embedding dibuat lewat API Google; `docker compose up` tanpa kunci melewatinya dan `./bantusehat up` memberi peringatan, sedangkan `db seed` menolak jalan.

**`.env` developer tidak pernah menyentuh produksi.** Backend membaca kunci AI (Gemini, Groq, Daily, Telegram) dari `.env` milik developer. Namun semua variabel Supabase dipaksa di `environment:` milik compose, yang selalu menang atas `env_file`. Jadi meski `.env` berisi kunci Supabase cloud, stack lokal tetap memakai database lokal.

**URL internal vs publik.** Antar-container, layanan saling memanggil lewat nama (`http://supabase-gateway:8000`). URL yang dikirim ke browser atau HP, misalnya signed upload URL, memakai `SUPABASE_PUBLIC_URL` (`http://localhost:54321`).

## Keamanan kunci lokal

Rahasia JWT, kunci `anon`/`service_role`, dan sandi Postgres di [`docker-compose.yml`](../docker-compose.yml) sengaja publik agar clone langsung jalan. Risikonya dikunci di kode:

| Pengaman | Lokasi |
|---|---|
| Kunci lokal membawa klaim `iss=bantusehat-local-dev` | `docker-compose.yml` |
| Backend menolak start bila `ENVIRONMENT=production` memakai kunci lokal | `assert_production_safe` di [`config.py`](../backend/app/core/config.py) |
| HTTP ke host lokal (`localhost`, `supabase-gateway`) hanya diizinkan bersama kunci lokal; kunci cloud asli tidak pernah dikirim ke host lokal atau lewat HTTP | `is_allowed_supabase_target` di [`supabase_credentials.py`](../backend/app/core/supabase_credentials.py) |
| Web hanya mengizinkan HTTP ke host container saat bukan produksi | [`url-security-policy.ts`](../web/src/core/network/url-security-policy.ts) |
| Port hanya terbuka di `127.0.0.1` secara default | `BANTUSEHAT_BIND` |
| Akun demo dibuat hanya oleh job seed lokal | [`docker/seed.py`](../docker/seed.py) |

Tes: [`backend/tests/test_local_dev_supabase_keys.py`](../backend/tests/test_local_dev_supabase_keys.py).

## Perintah

```bash
./bantusehat up              # build + up -d, tunggu /ready, tampilkan alamat
./bantusehat up --studio     # ditambah Supabase Studio
./bantusehat logs seed       # ikuti progres seed (atau backend, web, migrate, ...)
./bantusehat down            # hentikan, data tetap
./bantusehat reset           # hapus database lokal lalu bangun ulang dari nol
```

Tanpa CLI (misalnya Windows tanpa Python): `docker compose up`, `docker compose logs -f seed`, `docker compose down`, `docker compose down -v`.

## Konfigurasi lewat variabel lingkungan

| Variabel | Bawaan | Kegunaan |
|---|---|---|
| `BANTUSEHAT_WEB_PORT` | `3000` | Port web |
| `BANTUSEHAT_API_PORT` | `8000` | Port backend |
| `BANTUSEHAT_SUPABASE_PORT` | `54321` | Port gateway Supabase |
| `BANTUSEHAT_DB_PORT` | `54322` | Postgres langsung (psql, DBeaver) |
| `BANTUSEHAT_STUDIO_PORT` | `54323` | Supabase Studio |
| `BANTUSEHAT_MAIL_PORT` | `54324` | Mailpit |
| `BANTUSEHAT_BIND` | `127.0.0.1` | `0.0.0.0` agar HP fisik di Wi-Fi yang sama bisa mengakses |

Contoh bila port 3000 dan 8000 sudah dipakai:

```bash
BANTUSEHAT_WEB_PORT=3100 BANTUSEHAT_API_PORT=8100 docker compose up
```

## Masalah umum

| Gejala | Penyebab & solusi |
|---|---|
| `port is already allocated` | Port dipakai aplikasi lain; ganti dengan variabel di atas |
| Korpus RAG tidak terisi | `GEMINI_API_KEY` kosong; isi dengan `./bantusehat setup gemini` lalu `docker compose up -d` |
| `/api/v1/ready` berisi `gemini: false` | Sama seperti di atas; fitur lain tetap jalan |
| Ingin database bersih | `./bantusehat reset` |
| Windows: `migrate.sh: not found` atau `\r` | Repo di-clone dengan CRLF sebelum ada `.gitattributes`; jalankan `git rm --cached -r . && git reset --hard` |
| Hot reload web lambat di macOS/Windows | Batas file watcher di bind mount; tambahkan `WATCHPACK_POLLING=true` pada layanan `web` |
