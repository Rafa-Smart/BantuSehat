# MediCore AI — Blueprint Arsitektur Sistem & Spesifikasi Pemenang
> **Dokumentasi Master: Arsitektur Multi-Platform (Web + Mobile), RAG Medis Supabase, Backend FastAPI, On-Device AI, Sistem Farmasi & Navigasi Faskes**  
> Disiapkan untuk **Traspac Competition 2027** — Bidang *Web/Mobile Apps Developer*  
> Target Pengembang: Siswa SMK (Solo Developer) | Durasi Pengerjaan: ~68 Hari (9,7 Minggu)

> **Status penting (10 November 2026):** README ini adalah blueprint historis dan masih memuat rencana/klaim yang belum sesuai dengan implementasi. Jangan gunakan isinya sebagai bukti bahwa fitur telah selesai atau tervalidasi. DermaScan/WoundScan memakai layanan Gemini backend (bukan model on-device tervalidasi), Radar memakai data komunitas OSM kecuali ada entri fasilitas resmi yang terverifikasi, dan ekspor SOAP adalah pratinjau—bukan RME resmi atau dokumen bertanda tangan. Lihat [status fitur dan rollout](docs/PROGRESS.md) sebelum menjalankan atau mendemokan aplikasi.

---

## 1. STATUS IMPLEMENTASI SAAT INI

Proyek ini adalah prototipe Flutter dan FastAPI. Tes lokal memeriksa aturan dan kontrak kode, tetapi belum membuktikan layanan cloud, kelengkapan data, akurasi klinis, atau kesiapan produksi.

- **Chat dan triase:** aturan red flag berjalan di backend. Jawaban berbasis sumber memerlukan Gemini dan korpus Supabase yang sudah diverifikasi; saat sumber tidak tersedia, aplikasi memberi fallback triase dan menandai bila percakapan tidak tersimpan.
- **LabScan:** menerima beberapa format dokumen dan memetakan parameter yang dikenali oleh kamus lokal. Ini bukan OCR universal dan bukan audit LOINC yang selesai. Rentang perlu dicocokkan dengan laporan serta laboratorium asal.
- **DermaScan dan WoundScan:** meminta analisis ke Gemini di backend. Tidak ada model lesi TFLite yang aktif dan tidak ada Grad-CAM; kotak fokus hanya anotasi perkiraan. Hasil belum tervalidasi klinis independen.
- **Radar dan obat:** Radar menggabungkan sumber fasilitas resmi yang lolos verifikasi dengan data komunitas OSM. Katalog obat hanya menampilkan entri yang lolos provenance; stok, penjual, harga, dan tautan pembelian tidak diverifikasi.
- **SOAP:** hasil ekspor adalah pratinjau ringkasan otomatis. Belum menjadi RME resmi, belum memiliki tanda tangan tenaga kesehatan, dan belum punya verifikasi daring.
- **SATUSEHAT:** adapter tersedia sebagai fondasi, tetapi belum terhubung ke alur produk dan dinonaktifkan secara default.

Lihat [audit kesiapan dan rollout](docs/PROGRESS.md) serta [provenance data](docs/data-provenance-and-rollout.md) untuk bukti yang tersedia dan pekerjaan yang masih membutuhkan konfigurasi atau penelaah manusia. Jangan memakai dokumen rencana di bawah sebagai bukti bahwa fitur telah dibangun.

---

## 2. EKOSISTEM UTAMA (THE 8 PILLARS OF MEDICORE AI)

> Diagram berikut menggambarkan target rancangan lama. Sebagian komponen yang disebut (web React, model TFLite, OCR native di aplikasi, pembelian obat daring) belum tersedia pada implementasi repo ini.

```
                                  +---------------------------------------+
                                  |            MEDICORE AI                |
                                  | "Platform Layanan Kesehatan Terpadu"  |
                                  +---------------------------------------+
                                                      |
           +------------------------------------------+------------------------------------------+
           |                                                                                     |
           ▼                                                                                     ▼
+------------------------------------+                                        +------------------------------------+
|       MOBILE CLIENT (FLUTTER)      |                                        |         WEB CLIENT (REACT)         |
|  - Kamera & On-Device TFLite       |                                        |  - Dashboard Pasien & Dokter       |
|  - Google ML Kit OCR Offline       |                                        |  - Upload PDF Lab & Foto Lesi      |
|  - GPS & Navigasi Google Maps      |                                        |  - Perkiraan Kotak Fokus Model     |
|  - Cetak Dokumen PDF SOAP          |                                        |  - Interaktif Table Editor Lab     |
+-----------------+------------------+                                        +------------------+-----------------+
                  |                                                                              |
                  +-----------------------------------+------------------------------------------+
                                                      | HTTPS / REST JSON (TLS 1.3)
                                                      ▼
+------------------------------------------------------------------------------------------------------------------+
|                                    FASTAPI BACKEND CORE (PYTHON 3.11+ ASGI)                                      |
|                                                                                                                  |
|  [Router /api/v1/triage]        --> Orkestrator Anamnesis Bertahap + Query RAG + Emergency Red Flags             |
|  [Router /api/v1/lab]           --> Ekstraksi Dokumen + Fuzzy Matching LOINC + Rule Engine Nilai Rujukan         |
|  [Router /api/v1/skin + wound]  --> Kotak Fokus Model + Panduan Pertolongan Pertama (P3K) Luka                   |
|  [Router /api/v1/pharmacy]      --> Rekomendasi Obat KMK 1186 + Direktori Beli Online & Offline                  |
|  [Router /api/v1/soap]          --> Kompilasi Dokumen Rekam Medis Standar SOAP                                   |
+-----------------------------------------------------+------------------------------------------------------------+
                                                      |
                         +----------------------------+----------------------------+
                         |                                                         |
                         ▼                                                         ▼
+--------------------------------------------------+      +--------------------------------------------------+
|          SUPABASE (CLOUD POSTGRESQL BAAS)        |      |             GOOGLE AI STUDIO (FREE TIER)         |
|                                                  |      |                                                  |
|  - pgvector: Indeks HNSW Ribuan Chunks KMK 1186  |      |  - text-embedding-004: Embedding Vektor 768 dim  |
|  - Auth: Autentikasi Pengguna & Sesi Token       |      |  - Gemini 1.5/2.0 Flash: Chat Anamnesis Klinis   |
|  - Storage: Bucket Foto Lesi & Dokumen Lab       |      |  - Kuota Gratis: 15 RPM, 1.500 RPD, Biaya Rp 0   |
|  - RLS: Enkripsi & Pembatasan Akses UU PDP       |      |                                                  |
+--------------------------------------------------+      +--------------------------------------------------+
                         |
                         ▼
+--------------------------------------------------+
|           OPENSTREETMAP OVERPASS API (GRATIS)    |
|  - Query Radius Faskes: amenity=hospital/clinic  |
|  - Query Radius Apotek: amenity=pharmacy         |
|  - Intent URL Launcher ke Google Maps Bawaan HP  |
+--------------------------------------------------+
```

---

## 3. SPESIFIKASI MODUL BARU: SISTEM FARMASI & REKOMENDASI OBAT (ONLINE & OFFLINE)

Setelah sesi wawancara klinis selesai, pasien tidak dibiarkan bingung mencari obat. Sistem mengaktifkan **Modul Panduan Farmasi**:

### A. Klasifikasi Obat Berdasarkan Aturan BPOM & Kemenkes RI
Sistem membedakan jenis obat secara tegas demi keselamatan pasien:
1. **Obat Bebas (Lingkaran Hijau):** 
   - Contoh: *Parasetamol (Penurun demam/nyeri), Antasida Doen (Nyeri lambung), Oralit (Diare)*.
   - Tindakan: Sistem memberikan panduan dosis aman, indikasi, dan kontraindikasi untuk penanganan mandiri.
2. **Obat Bebas Terbatas (Lingkaran Biru):**
   - Contoh: *CTM (Alergi/Gatal), Dextromethorphan (Batuk kering)*.
   - Tindakan: Disertai tanda peringatan resmi (P1 sampai P6).
3. **Obat Keras & Antibiotik (Lingkaran Merah 'K'):**
   - Contoh: *Amoksisilin, Cefadroxil, Metformin, Amlodipine*.
   - Tindakan: **DILARANG DIJUAL BEBAS TANPA RESEP**. Sistem menyantumkan obat ini sebagai *"Draf Terapi Rujukan untuk Dokter"* yang akan dimasukkan ke dalam Catatan SOAP agar diresepkan oleh dokter resmi di Puskesmas/Klinik.

---

### B. Alur Pembelian Obat Online & Offline

```
[Hasil Analisis Gejala & Lab] 
              │
              ▼
[Sistem Rekomendasi Terapi (Berdasarkan KMK 1186 & BPOM)]
              │
       +------+-----------------------------------+
       |                                          |
       ▼ (Jalur Online)                           ▼ (Jalur Offline)
[Tautan E-Pharmacy Resmi]                  [Pencarian Apotek Terdekat via GPS]
- K24Klik / GoApotik / Halodoc             - OpenStreetMap Overpass API
- Deep-link otomatis ke pencarian obat     - Deteksi apotek dalam radius 500m - 3km
  misal: k24klik.com/cari/paracetamol        (Apotek K-24, Kimia Farma, Century, dll)
- Informasi estimasi harga eceran (HET)    - Menampilkan jarak, jam buka, nomor telepon
                                           - Tombol "Navigasi Langsung di Google Maps"
```

---

## 4. SPESIFIKASI RAG SUPABASE DENGAN SITASI SUMBER LENGKAP

Setiap rekomendasi diagnosis banding, tindakan, dan obat diikat oleh data korpus terpercaya:

### A. Sumber Korpus Data Medis:
1. **KMK No. HK.01.07/MENKES/1186/2022:** Panduan Praktik Klinis 144 Penyakit Primer di Indonesia.
2. **MedlinePlus Health Topics & Drugs:** Basis data ribuan monografi obat dan penyakit berlisensi domain publik.
3. **Formularium Nasional (Fornas) Kemenkes:** Daftar obat yang tersedia di faskes BPJS.

### B. Format Respon AI dengan Sitasi Sumber:
Saat pasien bertanya tentang gejala demam dan batuk:
> *"Berdasarkan keluhan demam hari ke-3 disertai batuk berdahak dan hasil tes laboratorium yang menunjukkan leukosit normal, kemungkinan kondisi mengarah pada **Infeksi Saluran Pernapasan Akut (ISPA) Non-Spesifik**.*
> 
> ***Sumber Rujukan:***  
> 📖 *KMK No. HK.01.07/MENKES/1186/2022 — Panduan Praktik Klinis Dokter di FKTP (Halaman 342: Tata Laksana ISPA).*  
> 
> ***Rekomendasi Tindakan & Obat:***  
> - *Istirahat cukup dan hidrasi cairan minimal 2 liter per hari.*  
> - *Parasetamol 500 mg (3x sehari sesudah makan bila demam/nyeri) [Obat Bebas].*  
> - *Gunakan masker dan pantau apakah ada sesak napas.*"

---

## 5. REPOSITORI & MODEL OPEN-SOURCE YANG DIGUNAKAN (TERVERIFIKASI)

Semua komponen berikut **100% GRATIS, OPEN-SOURCE, DAN BISA DI-DEVELOP SENDIRI**:

| Komponen Fitur | Model / Library Open-Source | Lisensi | Tautan Resmi GitHub / Package |
| :--- | :--- | :--- | :--- |
| **Scan Kanker Kulit** | HAM10000 MobileNetV2 (`.tflite`) | MIT / CC-BY | [DefineDan/ml-skin-cancer](https://github.com/DefineDan/ml-skin-cancer-classification-model) |
| **Model TFLite Keras** | MobileNet Lesion Classifier | Apache 2.0 | [36605958/Skin-Cancer-Tflite](https://github.com/36605958/Skin-Cancer-Classification-Tflite-Model) |
| **Anotasi DermaScan** | Kotak perkiraan fokus dari output model vision; bukan Grad-CAM atau penjelasan kausal | Implementasi lokal |
| **Dataset Kanker Kulit** | ISIC Archive (>70.000 citra) | CC0 / CC-BY | [isic-archive.com](https://www.isic-archive.com/) |
| **OCR Lab di Mobile** | Google ML Kit Text Recognition v2 | Free Native | [pub.dev/packages/google_mlkit_text_recognition](https://pub.dev/packages/google_mlkit_text_recognition) |
| **OCR Lab di Website** | PyTesseract / PaddleOCR | Apache 2.0 | [PaddlePaddle/PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) |
| **Rontgen Dada (CXR)** | TorchXRayVision DenseNet-121 | Apache 2.0 | [mlmed/torchxrayvision](https://github.com/mlmed/torchxrayvision) |
| **Vektor DB & RAG** | PostgreSQL + pgvector extension | Open Source | [supabase/pgvector](https://github.com/pgvector/pgvector) |
| **Backend API** | FastAPI + Pydantic v2 + Uvicorn | MIT | [tiangolo/fastapi](https://github.com/tiangolo/fastapi) |
| **Mobile Client** | Flutter SDK (Dart) | BSD-3 | [flutter.dev](https://flutter.dev) |
| **Web Client** | Vite + React + Tailwind CSS | MIT | [vitejs.dev](https://vitejs.dev) |
| **Peta Faskes & Apotek** | OpenStreetMap Overpass API | ODbL (Free) | [wiki.openstreetmap.org/wiki/Overpass_API](https://wiki.openstreetmap.org/wiki/Overpass_API) |
| **AI LLM & Embedding** | Gemini 1.5 Flash & text-embedding-004 | Free Tier | [aistudio.google.com](https://aistudio.google.com/) |

---

## 6. SKEMA LENGKAP POSTGRESQL DI SUPABASE (DENGAN TABEL OBAT & APOTEK)

Jalankan script DDL ini di SQL Editor Supabase Anda:

```sql
-- 1. AKTIFKAN EKSTENSI VEKTOR
create extension if not exists vector;

-- 2. TABEL PROFIL PENGGUNA (UU PDP)
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  birth_date date,
  gender text check (gender in ('male', 'female')),
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 3. TABEL RAG MEDIS: PEDOMAN KEMENKES KMK 1186 & MEDLINEPLUS
create table public.medical_knowledge (
  id bigserial primary key,
  disease_title text not null,
  category text not null,               -- misal: 'Penyakit Tropis', 'Pencernaan', 'Kulit'
  source_doc text not null,              -- 'KMK No. HK.01.07/MENKES/1186/2022'
  source_page int,                       -- Nomor halaman dokumen resmi
  content_chunk text not null,          -- Teks deskripsi gejala, lab, dan tatalaksana
  embedding vector(768) not null        -- Output dari Gemini text-embedding-004
);

-- Buat index HNSW untuk pencarian vektor super kilat (<15 ms)
create index on public.medical_knowledge using hnsw (embedding vector_cosine_ops);

-- 4. TABEL SESI WAWANCARA & REKAM MEDIS SOAP
create table public.consultations (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  chief_complaint text not null,
  triage_level text check (triage_level in ('green', 'yellow', 'red')) default 'green',
  transcript jsonb not null default '[]'::jsonb,
  soap_note jsonb,                       -- { subjective, objective, assessment, plan }
  cited_sources jsonb default '[]'::jsonb, -- Daftar rujukan resmi yang dipakai
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 5. TABEL RIWAYAT LAB
create table public.lab_records (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  consultation_id uuid references public.consultations(id) on delete set null,
  test_name text not null,
  extracted_value numeric not null,
  unit text not null,
  ref_min numeric,
  ref_max numeric,
  status text check (status in ('low', 'normal', 'high')),
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 6. TABEL RIWAYAT SCAN KULIT (DERMA RECORDS)
create table public.skin_records (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  consultation_id uuid references public.consultations(id) on delete set null,
  predicted_class text not null,         -- misal: 'Melanoma', 'Nevus', 'Basal Cell Carcinoma'
  confidence numeric not null,
  risk_level text check (risk_level in ('low', 'moderate', 'high')),
  image_url text,
  gradcam_url text,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 7. TABEL REFERENSI OBAT RESMI (KATALOG BPOM & KMK 1186)
create table public.medicines (
  id bigserial primary key,
  name text not null,                    -- contoh: "Parasetamol 500 mg"
  classification text check (classification in ('Bebas', 'Bebas Terbatas', 'Keras', 'Herbal')) not null,
  indication text not null,
  standard_dosage text not null,
  warnings text,
  online_buy_url text,                   -- Tautan pencarian apotek online
  created_at timestamp with time zone default timezone('utc'::text, now())
);

-- 8. FUNGSI PENCARIAN SEMANTIK RAG (COSINE SIMILARITY)
create or replace function match_medical_guidelines (
  query_embedding vector(768),
  match_threshold float,
  match_count int
)
returns table (
  id bigint,
  disease_title text,
  source_doc text,
  source_page int,
  content_chunk text,
  similarity float
)
language sql stable
as $$
  select
    medical_knowledge.id,
    medical_knowledge.disease_title,
    medical_knowledge.source_doc,
    medical_knowledge.source_page,
    medical_knowledge.content_chunk,
    1 - (medical_knowledge.embedding <=> query_embedding) as similarity
  from medical_knowledge
  where 1 - (medical_knowledge.embedding <=> query_embedding) > match_threshold
  order by similarity desc
  limit match_count;
$$;

-- 9. PENGAMANAN DATA PRIBADI (ROW LEVEL SECURITY - UU PDP NO. 27/2022)
alter table public.profiles enable row level security;
alter table public.consultations enable row level security;
alter table public.lab_records enable row level security;
alter table public.skin_records enable row level security;

create policy "Users read and edit their own profile" on public.profiles for all using (auth.uid() = id);
create policy "Users access their own consultations" on public.consultations for all using (auth.uid() = user_id);
create policy "Users access their own lab records" on public.lab_records for all using (auth.uid() = user_id);
create policy "Users access their own skin records" on public.skin_records for all using (auth.uid() = user_id);
```

---

## 7. STRUKTUR FOLDER LENGKAP MONOREPO

Seluruh proyek diatur dalam struktur monorepo rapi di `/home/rafasmart/Projects/personal/PROJECTS/HEALTY/`:

```text
HEALTY/
│
├── backend/                       # FASTAPI SERVER (PYTHON 3.11+)
│   ├── app/
│   │   ├── api/
│   │   │   ├── v1/
│   │   │   │   ├── triage.py      # Sesi wawancara & integrasi RAG Supabase
│   │   │   │   ├── lab.py         # Parser OCR dokumen & fuzzy matching LOINC
│   │   │   │   ├── vision.py      # Grad-CAM generator & scan lesi/luka
│   │   │   │   ├── pharmacy.py    # Rekomendasi obat & direktori apotek
│   │   │   │   └── report.py      # Generator rekam medis SOAP
│   │   ├── core/
│   │   │   ├── config.py          # Environment variables (Supabase URL, Gemini Key)
│   │   │   └── security.py        # Token validation & sanitasi input
│   │   ├── models/                # Pydantic schemas untuk request/response
│   │   ├── services/
│   │   │   ├── rag_service.py     # Logika panggil Gemini Embed & RPC pgvector
│   │   │   ├── gemini_service.py  # Prompt engine Gemini Flash
│   │   │   └── gradcam_service.py # PyTorch Grad-CAM calculation
│   │   └── data/
│   │       ├── loinc_ranges.json  # Kamus nilai normal tes darah
│   │       └── red_flags.json     # Kata kunci kedaruratan medis
│   ├── requirements.txt
│   └── main.py                    # Entrypoint FastAPI (Port 8000)
│
├── mobile/                        # FLUTTER MOBILE APP (ANDROID APK)
│   ├── assets/
│   │   ├── models/
│   │   │   ├── skin_cancer.tflite # Model HAM10000 MobileNet (~15 MB)
│   │   │   └── labels_skin.txt    # 7 label lesi kulit
│   │   └── data/
│   │       └── loinc_ranges.json  # Kamus rujukan offline
│   ├── lib/
│   │   ├── core/                  # Network, theme, constant
│   │   ├── data/                  # ML Kit datasource, TFLite runner, API client
│   │   ├── domain/                # Entities & business usecases
│   │   └── presentation/          # BLoC/State + UI screens (Derma, Lab, Chat, Map)
│   └── pubspec.yaml
│
├── web/                           # WEBSITE CLIENT (VITE + REACT + TAILWIND)
│   ├── src/
│   │   ├── components/            # Bento Grid dashboard, ChatBox, PDF Viewer
│   │   ├── pages/                 # Home, LabScanner, DermaScanner, PharmacyFinder
│   │   └── services/              # Axios API client ke FastAPI & Supabase
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.ts
│
├── scripts/                       # TOOLING & AUTOMATION
│   ├── ingest_kemenkes_rag.py     # Script memotong PDF KMK 1186 & embed ke Supabase
│   └── setup_supabase_db.sql      # DDL database PostgreSQL Supabase
│
└── README.md                      # Blueprint Utama Proyek (File ini)
```

---

## 8. SKENARIO PITCHING & DEMO LANGSUNG (1ST PLACE STRATEGY)

Saat mempresentasikan aplikasi ini di hadapan dewan juri Traspac Competition, jalankan alur demo berikut:

1. **Detik 00:00 – 00:20 (The Urgent Hook):**  
   Tunjukkan lembaran hasil lab darah asli yang membingungkan dan foto bercak kulit di tangan. Jelaskan bahwa masyarakat awam kerap panik (*cyberchondria*) atau terlambat periksa ke dokter.
2. **Detik 00:21 – 00:50 (Showcase Offline On-Device AI di Mobile):**  
   Matikan WiFi HP. Buka aplikasi Flutter:
   - Arahkan kamera ke bercak kulit -> Dalam **0,06 detik** keluar hasil klasifikasi 7-kelas lesi kulit.
   - Arahkan kamera ke kertas lab -> Dalam **0,2 detik** Google ML Kit mengekstrak Hemoglobin (9.2 g/dL - Rendah) dan Leukosit (13.500 /uL - Tinggi).  
   *Juri kagum karena aplikasi bekerja 100% lokal, privasi aman, tanpa beban server.*
3. **Detik 00:51 – 01:30 (Showcase RAG Kemenkes & Sesi Wawancara):**  
   Nyalakan kembali internet. Tunjukkan data lab dan kulit tadi otomatis masuk ke sesi wawancara AI.
   Tanyakan keluhan demam. AI menjawab dengan **menampilkan kutipan dokumen resmi Kemenkes (KMK No. 1186/2022 Halaman 145)** di layar!
4. **Detik 01:31 – 02:00 (Showcase Fitur Farmasi & Maps Terdekat):**  
   Tunjukkan rekomendasi obat penurun panas bebas BPOM + tombol **"Beli Online di K24Klik"** dan daftar **Apotek Kimia Farma / K-24 terdekat** dalam radius 800 meter dengan rute Google Maps.
5. **Detik 02:01 – 02:30 (Puncak Demo: PDF Catatan SOAP untuk Dokter):**  
   Klik **"Cetak Ringkasan Medis"**. Muncul dokumen PDF resmi standar SOAP berlogo Puskesmas yang siap ditunjukkan ke dokter umum.
6. **Penutup:**  
   *"MediCore AI bukan dokter pengganti, melainkan jembatan cerdas yang menyelamatkan waktu dokter dan memberikan literasi kesehatan terpercaya bagi masyarakat Indonesia."*

---

Dokumen ini adalah **panduan mutlak (Source of Truth)** untuk seluruh tahapan pembangunan proyek MediCore AI.
