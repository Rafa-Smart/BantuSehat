# 02 — Database & Multi-Document RAG (M1–M2, P0)

Dokumen ini mendefinisikan infrastruktur data Supabase, skema database, penanganan ratusan/ribuan dokumen medis terpercaya, serta pipeline ekstraksi sitasi transparan.

---

## A. Skema Supabase & PostgreSQL (pgvector)
- [ ] **T2.1** Aktifkan ekstensi `pgvector` di Supabase. Buat tabel utama:
  - `profiles`: data demografis minimal pasien (id, umur, jenis_kelamin, riwayat_alergi, riwayat_penyakit_kronis, created_at).
  - `consultations`: riwayat sesi wawancara / anamnesis klinis (session_id, user_id, chief_complaint, triage_level, summary_soap, status).
  - `consultation_messages`: pesan multi-turn chat (id, session_id, sender [ai/user], message_text, citation_metadata, created_at).
  - `lab_records`: hasil ekstraksi tes darah OCR (id, session_id, test_name, value, unit, reference_range, status [rendah/normal/tinggi], is_user_edited).
  - `skin_records`: hasil skrining lesi kulit (id, session_id, predicted_class, confidence_score, risk_level, image_path, has_gradcam).
  - `wound_records`: hasil skrining pola visual luka (id, session_id, wound_type, healing_phase nullable, estimasi hari nullable, infection_signs, first_aid_steps, image_path). Foto tunggal tidak menetapkan fase atau durasi pemulihan; kolom lama dinetralkan oleh `migration_wound_healing_estimates_unknown.sql`.
  - `medicines`: katalog obat BPOM/Fornas (id, generic_name, brand_names, drug_class [bebas/bebas_terbatas/keras], indications, standard_dosage, contraindications, warning_level, online_search_query).
  - `medical_knowledge`: bank korpus ribuan chunk medis bervektor (lihat rincian kolom di bawah).
- [ ] **T2.2** Kolom Metadata Granular & Provenance (`medical_knowledge`):
  ```sql
  CREATE TABLE medical_knowledge (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    disease_name TEXT NOT NULL,
    icd_10_code VARCHAR(10),
    topic_category VARCHAR(50), -- misal: 'anamnesis', 'tanda_bahaya', 'terapi_obat', 'pemeriksaan_fisik'
    content_chunk TEXT NOT NULL,
    source_title TEXT NOT NULL,     -- misal: 'KMK No. HK.01.07/MENKES/1186/2022'
    source_chapter TEXT,            -- misal: 'Bab IV: Tata Laksana Demam Berdarah Dengue'
    page_number INTEGER NOT NULL,   -- nomor halaman asli dokumen fisik
    source_url TEXT,                -- tautan dokumen resmi pemerintah/institusi
    license TEXT NOT NULL,          -- misal: 'Public Domain / Pemerintah RI'
    embedding vector(768),          -- terkunci 768 dimensi untuk text-embedding-004
    ingested_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );
  ```
- [ ] **T2.3** Indeks Vektor & Fungsi Search:
  - Buat indeks HNSW: `CREATE INDEX ON medical_knowledge USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);`
  - Buat stored procedure `match_medical_guidelines(query_embedding vector(768), match_threshold float, match_count int, filter_topic text)`.
- [ ] **T2.4** Keamanan Row Level Security (RLS) & UU PDP:
  - RLS aktif di seluruh tabel pengguna: user A tidak bisa melihat konsultasi, lab, atau foto milik user B.
  - Bucket Storage privat (`medical-scans`) dengan RLS: URL gambar foto luka & lesi kulit hanya dapat diakses melalui *signed URL* berumur pendek (maksimal 60 detik).
  - DoD: Skrip SQL lengkap di `scripts/setup_supabase_db.sql` dapat dijalankan dari nol pada proyek baru tanpa error.

---

## B. Korpus & Multi-Document Ingestion Pipeline
- [ ] **T2.5** Pengumpulan Ratusan/Ribuan Dokumen Medis Resmi:
  1. **KMK No. HK.01.07/MENKES/1186/2022:** Panduan Praktik Klinis 144 penyakit primer di Puskesmas/FKTP (± 800 halaman).
  2. **Formularium Nasional (Fornas) Kemenkes RI:** Daftar terapi & obat resmi rujukan BPJS (± 300 halaman).
  3. **Buku Saku P3K & Perawatan Luka (Kemenkes / Palang Merah):** Protokol pembersihan luka, tanda infeksi, dan waktu penyembuhan.
  4. **MedlinePlus Health Topics & Drugs (NIH/NLM):** Monografi obat generik & edukasi penyakit bebas lisensi.
  5. **Buku Pedoman Triase Gawat Darurat (Kemenkes 2022):** Protokol Red Flag & penanganan ambulans 119.
  - Simpan dokumen mentah di `data/raw_docs/` (diabaikan oleh `.gitignore`); catat daftar inventaris di `data/sources.csv`.
- [ ] **T2.6** Skrip Ekstraksi & Chunking Bersih (`scripts/ingest_documents.py`):
  - Ekstraksi PDF dengan mempertahankan nomor halaman asli (PyPDF / pdfplumber).
  - Pembersihan artefak header/footer/nomor halaman acak.
  - Chunking semantik adaptif (300–600 token per chunk dengan overlap 50 token) terikat pada bab/sub-bab penyakit, bukan pemotongan acak di tengah kalimat.
- [ ] **T2.7** Batch Embedding & Upsert Idempotent:
  - Generate embedding via Google AI Studio (`text-embedding-004`).
  - Batching 50 chunk per request dengan *exponential backoff* untuk mencegah rate limit kuota gratis.
  - Sistem idempotent: jika skrip dijalankan ulang, tidak ada chunk duplikat (menggunakan hash konten).
- [ ] **T2.8** Seeding Tabel Obat (`scripts/seed_medicines.py`):
  - Ingest katalog obat BPOM/Fornas: nama generik, merk dagang umum, golongan (bebas, terbatas, keras), indikasi, kontraindikasi, aturan pakai resmi, dan kata kunci pencarian beli online.
  - DoD: Jumlah chunk dan dokumen tercatat transparan di `docs/research/corpus-stats.md`.

---

## C. Validasi Akurasi Retrieval (Anti-Halusinasi)
- [ ] **T2.9** Dataset Uji Klinis (Ground Truth):
  - Susun 50 skenario pertanyaan gejala awam (misal: "demam 3 hari bintik merah", "luka sayat pisau perih bernanah", "nyeri dada tembus ke punggung").
  - Tentukan secara manual bab dan halaman dokumen rujukan Kemenkes yang seharusnya ditemukan.
- [ ] **T2.10** Pengukuran Hit@k & Evaluasi Sitasi:
  - Ukur metrik Hit@3 dan Hit@5.
  - Jika kemiripan cosinus di bawah ambang (*threshold* misal < 0.65), sistem wajib mengembalikan status "Informasi belum tercakup dalam pedoman resmi Kemenkes" daripada mengarang bebas.
  - DoD: Laporan evaluasi retrieval lengkap di `docs/eval/retrieval.md`.
