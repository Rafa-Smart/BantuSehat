# 06 — Performa Sistem (Bobot 10%)

Dokumen ini menyajikan hasil pengukuran performa yang **terukur langsung** pada lingkungan lokal serta metodologi pengulangannya.

---

## 1. Hasil Benchmark API (In-Process ASGI)

Diukur menggunakan [`scripts/benchmark_api.py`](../../scripts/benchmark_api.py) (30 iterasi setelah *warm-up*, tersimpan di [`docs/eval/api_benchmark.json`](../eval/api_benchmark.json)):

| Method & Endpoint | Status | p50 (ms) | p95 (ms) | Cakupan |
|---|---|---|---|---|
| `GET /health` | 200 | 2.226 | 3.323 | Probe kesiapan FastAPI |
| `GET /api/v1/screening/modules` | 200 | 3.097 | 3.730 | Daftar 35 modul skrining (cache in-memory) |
| `POST /api/v1/screening/tbc/next` | 200 | 9.190 | 11.364 | Evaluasi pertanyaan adaptif `ScreeningEngine` |

> **Batasan Jujur:** Angka di atas mengukur *overhead* pemrosesan aplikasi FastAPI secara *in-process* (ASGI) dan **tidak** mencakup *network RTT*, latensi kueri Supabase jarak jauh, maupun latensi inferensi Gemini API eksternal.

---

## 2. Optimasi Performa yang Diterapkan

- **Cache Katalog Skrining (TTL 300 detik):** [`ScreeningEngine`](../../backend/app/application/use_cases/screening/screening_engine.py) menyimpan modul yang sudah divalidasi di memori selama `CACHE_TTL_SECONDS = 300.0` agar tidak berulang kali melakukan *round-trip* ke Supabase.
- **Indeks Basis Data (49 Index):** Penggunaan indeks HNSW `pgvector`, GIN `tsvector`, dan B-tree komposit untuk mempercepat pencarian hybrid RAG, katalog obat, dan riwayat pasien ([`docs/rubric/08-database.md`](08-database.md)).
- **Kompresi & Resizing Gambar di Presentation Boundary:** Upload gambar komunitas otomatis di-thumbnail maks `1600x1600` dan dikompresi JPEG kualitas 85 ([`shared.py`](../../backend/app/presentation/api/v1/routers/community/shared.py)).

---

## 3. Cara Mengulang Benchmark

```bash
.venv/bin/python scripts/benchmark_api.py
# Benchmark scanner tambahan tersedia di:
# .venv/bin/python scripts/benchmark_scanners.py
```
