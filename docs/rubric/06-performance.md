# 06 — Performa Sistem (Bobot 10%)

Performa BantuSehat diukur di **dua tingkat**: pemrosesan aplikasi (in-process) dan jaringan sungguhan
(perangkat di Indonesia → backend → Supabase). Semua angka di bawah berasal dari skrip di repositori ini dan
dapat diulang; batasan dicatat terang-terangan di §5.

---

## 1. Di mana waktu habis (audit)

Topologi produksi: pengguna di Indonesia → web Vercel (fungsi `iad1`) → backend FastAPI di Hugging Face
Space (AS) → Supabase (`ap-south-1`, Mumbai). Query database sendiri cepat (rata-rata 0,1–10 ms menurut
`pg_stat_statements`); yang mahal adalah **jumlah perjalanan jaringan berurutan** di antara lapisan.
Audit menemukan enam penyebab utama, semuanya kini diperbaiki di kode:

| # | Penyebab | Bukti | Perbaikan |
|---|---|---|---|
| B1 | Backend membuka koneksi TCP+TLS baru ke Supabase di **setiap** panggilan (14 lokasi) | `httpx.AsyncClient()` per panggilan | Satu klien bersama per proses — [`pooled_client.py`](../../backend/app/infrastructure/http/pooled_client.py) |
| B2 | Setiap request memverifikasi token dengan memanggil `GET /auth/v1/user` (9.898 panggilan tercatat) | `SupabaseTokenVerifier` | Verifikasi tanda tangan **ES256 lokal** via JWKS ter-cache — [`supabase_jwks_token_verifier.py`](../../backend/app/infrastructure/auth/supabase_jwks_token_verifier.py) |
| B3 | Hampir semua endpoint pasien membaca tabel persetujuan di setiap request | `require_patient_consent` di 13 router | Cache "sudah setuju" 60 dtk, dibatalkan seketika saat menarik persetujuan — [`cached_patient_consent_repository.py`](../../backend/app/infrastructure/database/cached_patient_consent_repository.py) |
| B4 | Bacaan independen dijalankan berurutan (feed, komentar, DM) | 4 putaran per daftar | `asyncio.gather` → 1–2 putaran — [`posts_query_mixin.py`](../../backend/app/application/services/community/posts_query_mixin.py), [`comments_mixin.py`](../../backend/app/application/services/community/comments_mixin.py), [`community_dm_service.py`](../../backend/app/application/services/community_dm_service.py) |
| W1 | Web menjalankan 3 panggilan **berantai** (peran → persetujuan → profil) di **setiap** pindah halaman sebelum konten tampil | `use-shell-session.ts` | Endpoint `GET /api/v1/me/bootstrap` (paralel di server) + gerbang sesi ter-cache — [`get_session_bootstrap.py`](../../backend/app/application/use_cases/get_session_bootstrap.py), [`session-gate.ts`](../../web/src/data/session/session-gate.ts) |
| F1 | Flutter membuat `http.Client` terpisah di 13 tempat; startup menunggu server sebelum beranda | `service_locator.dart`, `healty_app.dart` | Satu klien bersama, cache persetujuan per akun saat startup, cache baca opt-in — [`api_client.dart`](../../mobile/lib/core/network/api_client.dart), [`file_consent_acceptance_cache.dart`](../../mobile/lib/data/datasources/file_consent_acceptance_cache.dart) |

Tambahan: kompresi GZip (respons ≥ 1 KB; streaming chat SSE dikecualikan), `pywebpush` dimuat saat
dibutuhkan (restart lebih cepat), dan migrasi
[`migration_rls_initplan_and_fk_indexes.sql`](../../scripts/migration_rls_initplan_and_fk_indexes.sql) yang
membuat 28 kebijakan RLS menghitung `auth.uid()` sekali per query dan menambah index untuk foreign key
yang belum ter-index (rollback teruji: [`scripts/rollback/`](../../scripts/rollback/)).

---

## 2. Hasil terukur — jaringan sungguhan

Diukur dari laptop di Indonesia ke Supabase Mumbai, 10 kali per baris, hanya endpoint publik baca:

| Mekanisme | Sebelum | Sesudah |
|---|---|---|
| Satu panggilan ke Supabase | p50 **416 ms** (maks 1.103 ms) — koneksi baru | p50 **167 ms** (maks 227 ms) — koneksi dipakai ulang |
| Verifikasi login per request | p50 **418 ms** — panggilan jaringan | **0,8 ms** — tanda tangan ES256 lokal |
| Cek persetujuan per request pasien | 1 panggilan Supabase | 0 panggilan selama cache 60 dtk |
| Gerbang web saat pindah halaman | 3 panggilan berantai | 0 panggilan (setelah lolos sekali) |

Contoh dampak gabungan pada satu request pasien dengan 2 query data, dihitung dari baris di atas:
**± 1,7 dtk → ± 0,33 dtk** waktu tunggu backend (auth 418 + consent 416 + 2 × 416 → 2 × 167 ms).

Produksi, endpoint publik, sebelum vs sesudah deploy (2026-12-23,
[`latency_sebelum.json`](../eval/latency_sebelum.json) → [`latency_sesudah.json`](../eval/latency_sesudah.json)):

| Endpoint | Sebelum p50 | Sesudah p50 | Catatan |
|---|---|---|---|
| `GET /health` | 294 ms | 296 ms | Tanpa DB/login: murni jarak jaringan ke HF (AS) — memang tidak berubah |
| `GET /screening/modules` | 287 ms | 297 ms | Dari cache memori; kini dikompresi gzip (`content-encoding: gzip`) |
| `GET /ready` | 1.264 ms | 1.251 ms | Satu probe DB yang sengaja selalu segar |

Endpoint publik tidak memakai login, persetujuan, atau bacaan berantai, jadi angkanya sama — sesuai
harapan. Penghematan B1–B4 berlaku pada endpoint pasien yang login; ukur dengan
`scripts/measure_latency.py --login --label sesudah-login` (akun uji, password di prompt tersembunyi).

**Diulang langsung ke produksi, 25 Desember 2026** setelah deploy ulang backend
([`latency_sekarang.json`](../eval/latency_sekarang.json)): `GET /health` 297 ms, `GET /screening/modules`
298 ms — stabil, tidak ada regresi. `GET /ready` sekarang **200 OK** (sebelumnya 503): pengecekan skema
usang `triage_legacy_low_acuity_revoked` yang keliru menandai data pasien aktif (urgensi `green`/`yellow`,
nilai yang masih berlaku, bukan sisa data lama) sebagai "tidak siap" sudah dihapus dari
[`check_system_readiness.py`](../../backend/app/application/use_cases/check_system_readiness.py). Waktunya
sendiri tetap ±1,2 dtk — sesuai desain probe yang sengaja selalu segar (§5), bukan regresi performa.

## 3. Hasil terukur — in-process (overhead aplikasi)

[`scripts/benchmark_api.py`](../../scripts/benchmark_api.py), 30 iterasi setelah warm-up, diulang 25
Desember 2026 ([`docs/eval/api_benchmark.json`](../eval/api_benchmark.json)). Perbaikan kecil saat
mengulang: skrip ini belum meng-*override* dependency pembatas laju (`patient_rate_limit`) yang
ditambahkan belakangan pada endpoint skrining, sehingga baris ketiga gagal dengan "Identitas pasien
tidak valid" — sudah ditambal dengan mock yang sama seperti dependency lain di skrip ini:

| Endpoint | p50 (ms) | p95 (ms) |
|---|---|---|
| `GET /health` | 1,6 | 2,0 |
| `GET /api/v1/screening/modules` (35 modul, cache memori) | 6,5 | 7,4 |
| `POST /api/v1/screening/tbc/next` (mesin skrining adaptif) | 12,9 | 15,5 |

---

## 4. Observabilitas: setiap respons membawa rinciannya sendiri

Backend menambahkan header `Server-Timing` di setiap respons (diteruskan oleh proxy web), misalnya:

```
Server-Timing: auth;desc="n=1";dur=0.8, db;desc="n=2";dur=341.2, app;dur=352.0
```

Artinya: 1 verifikasi token (0,8 ms), 2 panggilan database (total 341 ms), total pemrosesan 352 ms. Header
ini hanya berisi label dan durasi — tanpa URL, ID, atau data pasien
([`request_timing.py`](../../backend/app/core/request_timing.py),
[`server_timing.py`](../../backend/app/presentation/server_timing.py)). Terlihat langsung di DevTools →
Network → Timing.

---

## 5. Batasan jujur dan keputusan desain

- **Jarak fisik tetap ada.** Backend (AS) dan Supabase (Mumbai) berjauhan, sehingga setiap query yang
  tidak ter-cache tetap ± 170 ms. Memindahkan backend ke region Mumbai menghapus biaya ini tetapi
  memerlukan hosting berbayar; Hugging Face Spaces hanya menyediakan region US/EU, dan Vercel Python tidak
  mendukung OCR `tesseract`/`poppler` serta membatasi upload 4,5 MB. Keputusan saat ini: tetap di HF
  (gratis, semua fitur jalan) dan mengurangi **jumlah** perjalanan di kode.
- **Verifikasi token lokal.** Token yang sudah logout tetap sah sampai kedaluwarsa (default 1 jam) — perilaku
  standar JWT. Operasi sensitif (hapus akun) tetap memeriksa sesi ke Supabase.
- **Cache persetujuan 60 dtk** akurat karena backend berjalan sebagai satu proses; penarikan persetujuan
  membatalkan cache seketika, dan penghitung generasi menolak bacaan lama yang selesai belakangan.
- **Cache klien hanya mempercepat tampilan.** Pengalihan ke halaman persetujuan/onboarding selalu dari data
  segar, dan backend tetap memeriksa setiap request.

---

## 6. Cara mengulang

```bash
# Latensi jaringan nyata (p50/p95 + rincian Server-Timing); --login untuk endpoint pasien (akun uji)
.venv/bin/python scripts/measure_latency.py --label sekarang

# Overhead in-process
.venv/bin/python scripts/benchmark_api.py
.venv/bin/python scripts/benchmark_scanners.py

# Tes yang mengunci perilaku performa
PYTHONPATH=backend:. .venv/bin/python -m pytest backend/tests/test_performance_plumbing.py \
  backend/tests/test_session_bootstrap.py backend/tests/test_cached_patient_consent_repository.py
(cd web && npx vitest run tests/unit/shell/session-gate.test.ts)
(cd mobile && flutter test test/api_client_read_cache_test.dart)
```
