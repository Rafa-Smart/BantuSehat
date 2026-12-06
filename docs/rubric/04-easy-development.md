# 04 — Easy Development (Bobot 10%)

Dokumen ini menjelaskan cara menyiapkan lingkungan pengembangan BantuSehat secara otomatis, konfigurasi variabel lingkungan tanpa rahasia, pengisian data awal (*seed data*), dan langkah verifikasi.

---

## 1. Setup Satu Perintah

Gunakan [`Makefile`](../../Makefile) atau [`scripts/bootstrap.sh`](../../scripts/bootstrap.sh):

```bash
make setup
```

Skrip tersebut melakukan 4 langkah berurutan:
1. Menyalin [`.env.example`](../../.env.example) → `.env` dan [`web/.env.example`](../../web/.env.example) → `web/.env.local` (jika belum ada).
2. Membuat `.venv` Python dan memasang [`backend/requirements.txt`](../../backend/requirements.txt).
3. Memasang dependensi web (`cd web && npm ci`).
4. Memasang dependensi mobile (`cd mobile && flutter pub get`).

---

## 2. Konfigurasi Environment

| File Contoh | Cakupan Variabel | Keterangan |
|---|---|---|
| [`.env.example`](../../.env.example) | Supabase URL/Key, Gemini API Key, Daily API Key, Telegram Bot Token, VAPID Web Push | Wajib untuk fitur cloud; tes unit backend berjalan tanpa kunci live |
| [`web/.env.example`](../../web/.env.example) | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Konfigurasi klien Next.js |

---

## 3. Seed Data & Skema Database

Skema dan data awal tersedia di direktori [`scripts/`](../../scripts) dan [`data/`](../../data):
- Skema inti: [`scripts/setup_supabase_db.sql`](../../scripts/setup_supabase_db.sql) + migrasi `scripts/migration_*.sql`
- Seed pengetahuan klinis & obat: [`scripts/seed_medical_knowledge.py`](../../scripts/seed_medical_knowledge.py), [`scripts/seed_medicines.py`](../../scripts/seed_medicines.py), [`scripts/seed_lab_guidelines.py`](../../scripts/seed_lab_guidelines.py)
- Sinkronisasi 35 modul skrining ke Supabase: [`scripts/sync_screening_to_supabase.py`](../../scripts/sync_screening_to_supabase.py)
- Seed fasilitas kesehatan & komunitas: [`scripts/seed_healthcare_facilities.py`](../../scripts/seed_healthcare_facilities.py), [`scripts/seed_community_demo_data.sql`](../../scripts/seed_community_demo_data.sql)

---

## 4. Menjalankan & Memverifikasi

```bash
make test     # Menjalankan tes backend, check-architecture + tsc web, dan flutter analyze + test
make verify   # Cek sinkronisasi ERD + validasi path/angka dokumen + make test
```
