# 08 — Penggunaan Database (Bobot 10%)

Dokumen ini merangkum skema basis data PostgreSQL/Supabase, ERD yang dihasilkan otomatis, strategi pengindeksan, migrasi, dan *Row Level Security* (RLS).

---

## 1. Entity Relationship Diagram (ERD)

ERD lengkap dihasilkan langsung dari DDL SQL (`scripts/setup_supabase_db.sql` + `scripts/migration_*.sql`) melalui [`scripts/generate_erd.py`](../../scripts/generate_erd.py) dan disimpan di:
- **[`docs/database/ERD.md`](../database/ERD.md)** (**49 tabel**, **66 relasi foreign key** terdeteksi otomatis).

Verifikasi sinkronisasi ERD dapat dijalankan kapan saja:
```bash
.venv/bin/python scripts/generate_erd.py --check
```

---

## 2. Strategi Indeks (59 Index Statis)

Berdasarkan `scripts/*.sql`, terdapat **59 `CREATE INDEX`** statis (belum termasuk `CREATE UNIQUE INDEX` dan index foreign key otomatis) yang dikelompokkan untuk pola kueri utama:
- **Vector & Full-Text Search:** Indeks `HNSW` pada kolom embedding `pgvector` serta indeks `GIN` pada kolom `tsvector` untuk [`medical_knowledge`](../../scripts/migration_medical_knowledge_hybrid_search.sql) dan [`medicines`](../../scripts/migration_medicines_hybrid_search.sql).
- **Kueri Pasien & Riwayat:** Indeks pada `user_id`, `consultation_id`, dan `created_at` untuk riwayat skrining, pengingat dosis, dan pengukuran deteksi dini (`patient_measurement_records` v1–v6).
- **Komunitas & Konsultasi:** Indeks pada status moderasi, slot dokter, serta `thread_id` DM.

---

## 3. Row Level Security (RLS) & Migrasi

- **61 Policy RLS** tersebar di **15 file SQL** untuk mengisolasi data pribadi pasien (`auth.uid() = user_id`), DM, dan hak akses dokter/admin pada akses langsung ke database. Backend memakai *service-role key* yang melewati RLS dan memeriksa kepemilikan di kode aplikasi.
- **Migrasi Inkremental:** Tersimpan berurutan per fitur di [`scripts/`](../../scripts) (`migration_*.sql`), disertai skrip sinkronisasi modul skrining [`scripts/sync_screening_to_supabase.py`](../../scripts/sync_screening_to_supabase.py).
