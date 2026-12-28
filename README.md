# BantuSehat (HEALTY) — Platform Kesehatan Terpadu Multi-Platform

> **Skrining Klinis Terpandu (35 Modul / 293 Pertanyaan), Deteksi Dini Multi-Modal, Chat Klinis RAG + Triase Red-Flag, Konsultasi Video Dokter, Radar Faskes/Apotek, Komunitas, Pengingat Telegram/Web Push, dan SOS Darurat.**  
> Stack: **FastAPI** (Python) · **Next.js** (TypeScript) · **Flutter** (Android/Mobile) · **Supabase** (PostgreSQL + `pgvector` + RLS)

> *English Summary:* BantuSehat is an integrated multi-platform health screening and clinical guidance prototype combining 35 structured clinical interview modules (293 questions with conditional branching), multi-modal early-detection tools (12 web / 9 mobile instruments, 3 AI scanners, camera PPG), RAG-grounded clinical chat with deterministic red-flag triage, Daily video consultations, facility/pharmacy radar, moderated community + DM, Telegram/Web Push medication reminders, and Emergency SOS. See [`docs/REVIEWER_GUIDE.md`](docs/REVIEWER_GUIDE.md) for the complete evidence map.

> ✅ **Terverifikasi langsung di produksi — 25 Desember 2026:** backend (`/health`, `/ready`) dan web merespons sehat; 35 modul skrining tersinkron end-to-end Kode → Supabase → API publik (versi & isi dicocokkan baris demi baris, bukan diasumsikan); pemeriksaan keamanan *database linter* Supabase dijalankan ulang (nol celah akses lintas pengguna, nol *secret* ter-*commit* ke Git) — detail & metodologi di [`docs/rubric/03-security.md §4`](docs/rubric/03-security.md).
> **Run it in one command:** `git clone … && docker compose up` starts a local Supabase (Postgres + pgvector, Auth, REST, Storage), applies all 62 migrations, seeds the clinical data, and serves the FastAPI backend and Next.js web. Docker is the only prerequisite (Linux, macOS, Windows).

---

## Jalankan dalam 1 Perintah (Docker)

Satu-satunya syarat: **Docker** (Docker Desktop di macOS/Windows, Docker Engine di Linux). Tidak perlu Python, Node, akun Supabase, atau mengimpor SQL secara manual.

```bash
git clone https://github.com/Rafa-Smart/BantuSehat.git && cd BantuSehat
docker compose up        # atau: ./bantusehat up
```

Sekitar 2 menit kemudian (build pertama lebih lama karena mengunduh image), seluruh stack sudah hidup:

| Layanan | Alamat | Isi |
|---|---|---|
| Web (Next.js) | http://localhost:3000 | Aplikasi pasien & dokter, hot reload |
| API (FastAPI) | http://localhost:8000/docs | Swagger; `/api/v1/ready` memeriksa skema, Supabase, Gemini, OCR |
| Supabase lokal | http://localhost:54321 | `/auth/v1`, `/rest/v1`, `/storage/v1`, path sama dengan Supabase cloud |
| Mailpit | http://localhost:54324 | Menangkap email konfirmasi & reset sandi |
| Studio (opsional) | http://localhost:54323 | `./bantusehat up --studio` |

**Langsung terisi otomatis:** 66 migrasi berurutan (tabel, 61 policy RLS, fungsi RPC, bucket Storage), 35 modul skrining klinis, katalog obat, fasilitas kesehatan terverifikasi, korpus RAG ber-embedding `pgvector` (bila `GEMINI_API_KEY` diisi), serta dua akun demo:

| Peran | Email | Sandi |
|---|---|---|
| Pasien | `pasien.demo@example.com` | `DemoLokal123!` |
| Dokter (terverifikasi) | `dokter.demo@example.com` | `DemoLokal123!` |

Fitur AI eksternal (Gemini, Groq, Daily, Telegram) memakai kunci milik developer; `./bantusehat setup` memandu pengisiannya satu per satu dan menguji tiap kunci langsung ke penyedianya. Tanpa kunci, aplikasi tetap berjalan dan hanya fitur terkait yang nonaktif. Detail cara kerja: [`docs/LOCAL_DOCKER.md`](docs/LOCAL_DOCKER.md).

---

## Ringkasan Masalah & Solusi

Akses layanan kesehatan primer di Indonesia sering terhambat oleh antrean faskes, minimnya informasi gejala awal yang terstruktur, serta sulitnya membedakan keluhan ringan dari kondisi gawat darurat (*red flag*). **BantuSehat** menjembatani kesenjangan ini dengan:
1. **Wawancara & Skrining Terstruktur** sebelum pasien bertemu dokter (35 modul wawancara klinis deterministik + *Active Interviewer* di chat).
2. **Deteksi Dini Multi-Modal** (penglihatan, pendengaran, kognitif, motorik/tremor IMU, pemantauan kronis, pemindai kulit/luka/lab, serta detak jantung PPG).
3. **Eskalasi Aman**: triase *fail-closed* untuk gejala darurat, konsultasi video terenkripsi (*Daily*), *doctor handshake* sementara, radar faskes/apotek terdekat, serta tombol SOS & profil ICE.

---

## Peta Rubrik & Bukti Terverifikasi

Setiap klaim di repositori ini tertaut langsung ke dokumen bukti, kode sumber, dan pengujian otomatis:

| Kriteria | Dokumen Bukti | Ringkasan Bukti di Repo |
|---|---|---|
| **Logika Code (15%)** | [`docs/rubric/01-logic.md`](docs/rubric/01-logic.md) | Triase red-flag deterministik, `ScreeningEngine` (35 modul / 293 pertanyaan / logika `show_if`), *Active Interviewer*, pencarian vektor `pgvector`, staircase & FFT |
| **User Interface (15%)** | [`docs/rubric/02-ui-ux.md`](docs/rubric/02-ui-ux.md) | Alur pengguna web & mobile, desain token, tes aksesibilitas/semantics mobile, panduan pengambilan screenshot aktual |
| **Keamanan Aplikasi (10%)** | [`docs/rubric/03-security.md`](docs/rubric/03-security.md) | **61 policy RLS** pada 15 migrasi SQL, validasi JWT Supabase, rate limit DB, threat model, [`test_unauthorized_access_matrix.py`](backend/tests/test_unauthorized_access_matrix.py) |
| **Easy Development (10%)** | [`docs/rubric/04-easy-development.md`](docs/rubric/04-easy-development.md) | **`docker compose up` = Supabase lokal + 66 migrasi + seed + backend + web** ([`docker-compose.yml`](docker-compose.yml), job CI `compose` membuktikannya dari nol), CLI [`./bantusehat`](bantusehat) dengan panduan API key interaktif yang memvalidasi kunci, kunci internal dibuat otomatis |
| **Kreativitas Ide (10%)** | [`docs/rubric/05-creativity.md`](docs/rubric/05-creativity.md) | Analisis masalah, perbandingan solusi sejenis, inovasi deteksi dini multi-modal & RAG bersumber resmi Kemenkes/WHO |
| **Performa Sistem (10%)** | [`docs/rubric/06-performance.md`](docs/rubric/06-performance.md) | Audit 6 bottleneck + perbaikan terukur di jaringan nyata: panggilan Supabase **416 → 167 ms** (koneksi dipakai ulang), verifikasi login **418 → 0,8 ms** (JWT ES256 lokal), gerbang web **3 panggilan berantai → 0**, header `Server-Timing` di setiap respons, skrip [`scripts/measure_latency.py`](scripts/measure_latency.py) & [`scripts/benchmark_api.py`](scripts/benchmark_api.py) |
| **Pengetahuan Dasar Code (10%)** | [`docs/rubric/07-technical-knowledge.md`](docs/rubric/07-technical-knowledge.md) | Penjelasan algoritma (pencarian vektor, RRF, Haversine, *1-up 2-down staircase*, Hughson-Westlake, FFT/PSD), pilihan teknologi & *trade-off* |
| **Penggunaan Database (10%)** | [`docs/rubric/08-database.md`](docs/rubric/08-database.md) & [`docs/database/ERD.md`](docs/database/ERD.md) | ERD otomatis dari skema SQL, **59 index statis** (HNSW `pgvector`, GIN FTS, B-tree) **+ 27 index foreign key otomatis** ([`migration_rls_initplan_and_fk_indexes.sql`](scripts/migration_rls_initplan_and_fk_indexes.sql)), migrasi berurutan, pencarian vektor `pgvector` |
| **Kerapihan Code (10%)** | [`docs/rubric/09-code-quality.md`](docs/rubric/09-code-quality.md) & [`ARCHITECTURE.md`](ARCHITECTURE.md) | Clean Architecture lintas 3 platform ditegakkan oleh [`test_ponytail_architecture.py`](backend/tests/test_ponytail_architecture.py) & `check-architecture.mjs` |

> Panduan navigasi cepat 10 menit tersedia di [`docs/REVIEWER_GUIDE.md`](docs/REVIEWER_GUIDE.md).

---

## Arsitektur Sistem

```mermaid
flowchart LR
    subgraph Clients["Klien Multi-Platform"]
        WEB["Web App (Next.js App Router)"]
        MOB["Mobile App (Flutter + Sensor IMU/Kamera)"]
    end

    subgraph API["Backend FastAPI (Clean Architecture)"]
        PRES["Presentation (Thin Routers <= 40 baris)"]
        APP["Application (Use Cases & ScreeningEngine)"]
        DOM["Domain (Entities, Ports, Triage Rules)"]
        INFRA["Infrastructure (Gateways & Repositories)"]
        PRES --> APP --> DOM
        INFRA --> DOM
    end

    subgraph External["Data & Layanan Eksternal"]
        SUPA["Supabase (PostgreSQL, pgvector, Auth, Storage, 61 RLS)"]
        LLM["Gemini API (Chat RAG, DermaScan, WoundScan, LabScan)"]
        DAILY["Daily.co (Video Konsultasi)"]
        OSM["OpenStreetMap Overpass (Radar Faskes/Apotek)"]
        NOTIF["Telegram Bot & Web Push VAPID"]
    end

    WEB -->|HTTPS / JWT| PRES
    MOB -->|HTTPS / JWT| PRES
    INFRA --> SUPA
    INFRA --> LLM
    INFRA --> DAILY
    INFRA --> OSM
    INFRA --> NOTIF
```

---

## Fitur Utama & Status Implementasi Jujur

| Fitur | Cakupan Terverifikasi | Lokasi Kode Utama | Status & Batasan |
|---|---|---|---|
| **1. Wawancara Klinis & Skrining Terpandu** | **35 modul** (23 kategori), **293 pertanyaan** (9 *branching* `show_if`), **31 `approved_clinical`** + **4 `evidence_reviewed_public_preview`**, plus **Active Interviewer** di chat | [`screening_engine.py`](backend/app/application/use_cases/screening/screening_engine.py), [`helpers_mixin.py`](backend/app/application/use_cases/clinical_chat/helpers_mixin.py) | Logika wawancara & risiko berjalan deterministik; bersifat skrining non-diagnostik |
| **2. Deteksi Dini Multi-Modal** | **12 instrumen Hub Web** / **9 instrumen Hub Mobile**: Penglihatan (4), Pendengaran (Nada Murni + DIN + THI-25), Kognitif (8 tugas), Motorik & Tremor (Spiral FFT, Finger Tapping, Romberg 2D, IMU), Pemantauan Kronis & Janin (4 di web) | [`early-detection-hub.tsx`](web/src/presentation/early-detection/early-detection-hub.tsx), [`early_detection_hub_screen.dart`](mobile/lib/presentation/screens/early_detection_hub_screen.dart) | Alat eksploratif/edukasi; bukan pengganti pemeriksaan klinis atau audiometri/refraksi terkalibrasi |
| **3. AI Medical Scanner & PPG** | **DermaScan** (kulit), **WoundScan** (luka + P3K), **LabScan** (LOINC + RAG PIDK), dan **Detak Jantung PPG** kamera | [`scanner-hub-screen.tsx`](web/src/presentation/scanner/scanner-hub-screen.tsx), [`heart_rate_screen.dart`](mobile/lib/presentation/screens/heart_rate_screen.dart) | DermaScan/WoundScan memanggil Gemini backend (bukan TFLite on-device); kotak fokus bersifat perkiraan |
| **4. Chat Klinis RAG + Triase** | Triase red-flag deterministik *fail-closed* + pencarian vektor `pgvector` bersumber Kemenkes/WHO/BPOM | [`conduct_clinical_chat.py`](backend/app/application/use_cases/conduct_clinical_chat.py) | Jawaban bersumber memerlukan Gemini & korpus Supabase aktif; jika tidak tersedia, sistem memberi fallback aman |
| **5. Konsultasi Video Dokter** | Jadwal slot, janji temu, ruang video **Daily**, notifikasi konsultasi | [`consultations_mixin.py`](backend/app/application/services/community/consultations_mixin.py) | Membutuhkan API key Daily untuk sesi video langsung |
| **6. Radar Faskes & Apotek** | Pencarian faskes/apotek terdekat berbasis radius & sumber resmi/OSM | [`radar_screen.dart`](mobile/lib/presentation/screens/radar_screen.dart), [`web/src/presentation/radar/`](web/src/presentation/radar) | Menggabungkan sumber resmi terverifikasi dan OSM; stok/harga obat tidak diverifikasi real-time |
| **7. Komunitas, DM & Dokter** | Post, komentar, DM, moderasi, verifikasi peran dokter & admin | [`routers/community/`](backend/app/presentation/api/v1/routers/community) | Dilindungi guard peran backend; RLS membatasi akses langsung ke database |
| **8. Pengingat & Notifikasi** | Pengingat obat & perawatan luka, sinkronisasi dosis, **Telegram Bot** & **Web Push** | [`manage_telegram_notifications.py`](backend/app/application/use_cases/manage_telegram_notifications.py), [`manage_web_notifications.py`](backend/app/application/use_cases/manage_web_notifications.py) | Push/Telegram memerlukan konfigurasi token bot & kunci VAPID |
| **9. SOS Darurat & Profil ICE** | Akses cepat SOS 119 & profil medis darurat (*In Case of Emergency*) | [`emergency_sos_screen.dart`](mobile/lib/presentation/screens/emergency_sos_screen.dart), [`web/src/presentation/sos/`](web/src/presentation/sos) | Panggilan 119 bergantung pada dialer perangkat |
| **10. SOAP/RME & Berbagi QR** | Riwayat SOAP pasien, QR publik per SOAP sampai dicabut, salinan riwayat dokter, dan kirim privat saat video call | [`SOAP_SHARING.md`](docs/SOAP_SHARING.md), [`soap_rme_screen.dart`](mobile/lib/presentation/screens/soap_rme_screen.dart) | Ekspor SOAP berstatus **pratinjau** (bukan RME resmi bertanda tangan); SATUSEHAT nonaktif default; handshake 10 menit tetap tersedia di alur lain |

---

## Quick Start & Verifikasi

Ada dua jalur. Keduanya memakai kode yang sama; bedanya hanya di mana Supabase berada.

```bash
# Jalur A — semua lokal di Docker (paling cepat untuk mencoba/menilai)
docker compose up

# Jalur B — tanpa Docker, terhubung ke Supabase cloud milik Anda
./bantusehat setup cloud  # pasang dependensi, buat kunci internal, isi Supabase cloud + API key
./bantusehat dev          # web + backend lokal (Supabase cloud dari .env)

# Jalur C — produksi (Supabase cloud + HF Space + Vercel + GitHub Actions)
./bantusehat setup prod   # migrasi, seed, secret HF (tidak menimpa yang ada), deploy, kunci AI, secret GitHub
./bantusehat status --prod
```

Tidak yakin pilih yang mana? `./bantusehat setup` menanyakan jalurnya lalu menuntun. Docker lokal memakai kunci enkripsi dan kunci Supabase lokalnya sendiri, terpisah dari `.env`; backend produksi menolak kunci lokal itu.

**Pakai AI coding agent (asisten kode)?** Suruh ia membaca [`AGENTS.md`](AGENTS.md) — ia akan menanyakan jalur yang Anda mau lebih dulu, lalu menuntun lewat `./bantusehat` sendiri.

Perintah harian: `./bantusehat up | down | logs <layanan> | reset` (Docker), `./bantusehat doctor` (diagnosa), `./bantusehat test` (semua tes).

```bash
# Seluruh verifikasi arsitektur, tipe, dan tes
make test
```

Perintah verifikasi per komponen:
- **Backend:** `PYTHONPATH=.:backend .venv/bin/python -m pytest backend/tests/ -q`
- **Web:** `cd web && node scripts/check-architecture.mjs && npx tsc --noEmit && npm test`
- **Mobile:** `cd mobile && flutter analyze && flutter test`
- **Konsistensi Dokumentasi:** `.venv/bin/python scripts/verify_docs.py`

> Blueprint perencanaan historis (November 2026) diarsipkan di [`docs/archive/blueprint-2026-11.md`](docs/archive/blueprint-2026-11.md).
