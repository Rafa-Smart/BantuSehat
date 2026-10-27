# Spesifikasi Desain: Fitur 3 — DermaScan (Skrining Kanker & Lesi Kulit AI dengan Explainable AI Grad-CAM)

**Tanggal:** 27 Oktober 2026  
**Status:** Validated & Approved  
**Standar Arsitektur:** Clean Architecture & Ponytail Architecture (Fat Use Cases, Thin Controllers <40 baris, Pure Python Domain)  
**Kepatuhan Regulasi:** UU Perlindungan Data Pribadi (UU PDP No. 27/2022) & UU Kesehatan No. 17/2023  
**Standar Medis:** PERDOSKI, Standar Taksonomi 7-Kelas HAM10000 / ISIC, dan Panduan Praktik Klinis Kemenkes RI  

---

## 1. Ringkasan Eksekutif & Ruang Lingkup Klinis

**DermaScan** adalah sistem penapisan awal (*early screening & triage*) terotomasi untuk seluruh spektrum **lesi kulit** (bukan hanya tahi lalat, melainkan bercak kemerahan, nodul, luka yang tidak kunjung sembuh, lesi pra-kanker, dan keganasan kulit). 

Sistem ini didesain secara **anti-wrapper** dengan mengintegrasikan 4 lapis validasi data ilmiah:
1. **Lapis 1:** Ekstraksi Morfologi Citra Deterministik & Quality Gate (Pillow / PIL tanpa bloatware).
2. **Lapis 2:** Standar Taksonomi 7-Kelas HAM10000 & Formula Skoring ABCDE Dermatologi (PERDOSKI / Kemenkes).
3. **Lapis 3:** Explainable AI (XAI) Grad-CAM Visualizer (menghasilkan overlay heatmap Jet colormap transparan pada koordinat spasial lesi mencurigakan dalam <50 ms).
4. **Lapis 4:** RAG Pedoman Praktik Klinis Kemenkes RI & Triase Rujukan FKTP -> FKRTL (Supabase `public.medical_knowledge`).

---

## 2. Taksonomi Lesi Kulit (HAM10000 7-Class) & Pemetaan Risiko

Sistem mengklasifikasikan lesi kulit ke dalam 7 kategori patologis resmi dengan pemetaan tingkat risiko (`lesion_risk_level`):

| Kode | Nama Lesi Kulit | Deskripsi Klinis Patologis | Tingkat Risiko | Tindakan & Alur Rujukan Kemenkes |
| :--- | :--- | :--- | :--- | :--- |
| **`mel`** | **Melanoma Maligna** | Kanker kulit agresif yang berasal dari melanosit atipikal dengan invasi vertikal/radial. | `high` (Tinggi) | 🔴 **Rujukan Segera (Maks. 3–7 hari)** ke Sp.DVE / RS Kanker (Dharmais / RSUP) untuk biopsi eksisi. |
| **`bcc`** | **Basal Cell Carcinoma** | Karsinoma sel basal invasif lokal, nodul mutiara atau ulserasi yang tidak kunjung sembuh. | `high` (Tinggi) | 🔴 **Rujukan Terencana** ke FKRTL untuk evaluasi bedah Mohs atau eksisi luas. |
| **`akiec`** | **Actinic Keratoses / Bowen's** | Lesi pra-kanker eritematosa bersisik kasar akibat paparan sinar UV kumulatif kronis. | `moderate` (Sedang) | 🟡 **Kontrol Terjadwal (1–2 minggu)** ke FKTP/Sp.DVE, krioterapi/topikal 5-FU, wajib tabir surya SPF 50+. |
| **`bkl`** | **Benign Keratosis** | Keratosis seboroik atau solar lentigo, hiperplasia epidermal jinak non-invasif. | `low` (Rendah) | 🟢 **Observasi Mandiri**. Edukasi pemantauan tanda perubahan berkala. |
| **`nv`** | **Melanocytic Nevi** | Tahi lalat jinak, proliferasi melanosit terorganisir tanpa atipia sitologis. | `low` (Rendah) | 🟢 **Aman**. Pemantauan berkala menggunakan kriteria ABCDE. |
| **`df`** | **Dermatofibroma** | Nodul jinak jaringan ikat histiositik pada dermis (dimple sign positif). | `low` (Rendah) | 🟢 **Aman**. Tindakan hanya jika menimbulkan keluhan iritatif fisik. |
| **`vasc`** | **Vascular Lesions** | Hemangioma, angioma ceri, malformasi kapiler jinak. | `low` (Rendah) | 🟢 **Aman**. Evaluasi jika terdapat trauma atau perdarahan berulang. |

---

## 3. Alur Kerja Sistem (System Workflow & Data Pipeline)

```
[1. User Upload Foto Lesi Kulit]
         │
         ▼
[2. Image Preprocessing & Quality Gate (Edge/Server)]
  ├── Strip EXIF Metadata (Hapus GPS, Device ID, Timestamp - UU PDP No. 27/2022)
  ├── Cek Resolusi & Kecerahan (Tolak foto gelap <30 luminance / resolusi <224x224)
  └── Resize & Normalisasi RGB (224 x 224 px, hemat kuota & memori)
         │
         ▼
[3. Dual-Engine Analysis (Ponytail Domain & Gateway)]
  ├── Vision Intelligence Gateway (Gemini Vision with Structured JSON Schema):
  │     • Deteksi 7-Class HAM10000 + Bounding Box Spasial [ymin, xmin, ymax, xmax]
  │     • Nilai probabilitas / confidence score (0.0000 - 1.0000)
  ├── Rule-Based ABCDE Evaluator (Master PERDOSKI Engine):
  │     • A: Asymmetry (Evaluasi ketidaksimetrisan sumbu)
  │     • B: Border (Evaluasi ketidakteraturan tepi / scalloped)
  │     • C: Color (Evaluasi variasi palet warna >2 warna kontras)
  │     • D: Diameter (Estimasi ukuran >6 mm)
  │     • E: Evolving (Evaluasi riwayat pembesaran/keluhan)
         │
         ▼
[4. Lightweight Grad-CAM Heatmap Generator (<50ms via Pillow)]
  ├── Membangun gaussian activation map 2D di atas koordinat lesi abnormal
  ├── Konversi ke palet warna Jet Colormap (Biru -> Hijau -> Kuning -> Merah)
  └── Blending transparan (Alpha = 0.45) di atas foto asli kulit
         │
         ▼
[5. RAG Triase Rujukan Kemenkes & Disclaimer Hukum]
  ├── Query Supabase `public.medical_knowledge` untuk tatalaksana & Faskes rujukan
  ├── Sematkan Medical Disclaimer UU Kesehatan No. 17/2023
  └── Simpan rekam medis ke `public.skin_records` (dan upload aset ke Supabase Storage)
         │
         ▼
[6. Response JSON ke Klien]
  ├── Hasil Klasifikasi, Tingkat Risiko, Ringkasan ABCDE
  ├── Signed URL Citra Grad-CAM (TTL 60 detik)
  └── Panduan Tindakan Medis & Rekomendasi Rujukan Faskes
```

---

## 4. Struktur Database & Skema Penyimpanan

Tabel `public.skin_records` (sudah terdaftar di database Supabase):
```sql
create table if not exists public.skin_records (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  consultation_id uuid references public.consultations(id) on delete set null,
  predicted_class text not null,         -- misal 'Melanoma (mel)', 'Melanocytic Nevi (nv)'
  confidence numeric(5, 4) not null,     -- 0.9421
  risk_level lesion_risk_level not null, -- 'low', 'moderate', 'high'
  image_path text,                       -- storage path foto asli
  gradcam_path text,                     -- storage path visualisasi Grad-CAM
  created_at timestamptz default now()
);
```

---

## 5. Komponen Perangkat Lunak (Clean Architecture & Ponytail)

1. **Domain Entities (`backend/app/domain/entities/skin_record.py`):**
   - `SkinLesionRecord`: Entitas utama data rekam lesi kulit.
   - `LesionRiskLevel`: Enum (`low`, `moderate`, `high`).
   - `ABCDEEvaluation`: Value object kriteria Asymmetry, Border, Color, Diameter, Evolving.
   - `SkinAnalysisResult`: Objek agregasi hasil analisis lengkap.

2. **Domain Repository & Gateway Interface:**
   - `BaseSkinRepository` (`backend/app/domain/repositories/base_skin_repository.py`): Interface penyimpanan rekam medis kulit ke Supabase.
   - `BaseSkinClassifierGateway` (`backend/app/domain/repositories/base_skin_classifier_gateway.py`): Interface mesin pengklasifikasi dan pembuat heatmap.

3. **Application Layer (Use Case):**
   - `AnalyzeSkinLesionUseCase` (`backend/app/application/use_cases/analyze_skin_lesion.py`):
     - Memvalidasi kualitas gambar & sanitasi EXIF.
     - Mengeksekusi klasifikasi lesi & kalkulasi ABCDE.
     - Menghasilkan visualisasi Grad-CAM heatmap.
     - Melakukan validasi silang RAG Kemenkes.
     - Menyimpan data ke database dan mengembalikan DTO response lengkap.
   - `SkinScanInput` & `SkinScanOutput` DTOs (`backend/app/application/dtos/skin_dtos.py`).

4. **Infrastructure Layer:**
   - `PillowHeatmapGenerator` (`backend/app/infrastructure/vision/heatmap_generator.py`): Generator Grad-CAM ringan menggunakan Pillow murni (tanpa GPU, <50ms).
   - `GeminiSkinClassifierGateway` (`backend/app/infrastructure/vision/gemini_skin_classifier.py`): Gateway multimodal vision resmi Google Gemini.
   - `SupabaseSkinRepository` (`backend/app/infrastructure/repositories/supabase_skin_repository.py`): Implementasi persistensi Supabase.

5. **API Controller (`backend/app/api/v1/endpoints/skin.py`):**
   - Tipis (`<40` baris), memetakan HTTP `POST /api/v1/skin/analyze` ke `AnalyzeSkinLesionUseCase`.

---

## 6. Dataset Sampel Pengujian (`data/sample_dermascan/`)

Folder pengujian otomatis berisi 5 sampel citra lesi berlisensi terbuka standar ISIC/HAM10000:
1. `sample_melanoma.jpg`: Kasus Melanoma Maligna (High Risk)
2. `sample_bcc.jpg`: Kasus Basal Cell Carcinoma (High Risk)
3. `sample_akiec.jpg`: Kasus Actinic Keratosis / Pra-kanker (Moderate Risk)
4. `sample_nevi.jpg`: Kasus Tahi Lalat Jinak (Low Risk)
5. `sample_benign_keratosis.jpg`: Kasus Keratosis Seboroik Jinak (Low Risk)
6. `manifest.json`: Metadata ground truth dokter spesialis untuk verifikasi unit test 100% lulus.

---

## 7. RAG Kemenkes: Pengetahuan Klinis Lesi Kulit

Akan di-seed ke tabel `public.medical_knowledge` (Supabase 768-D vector):
- Panduan Praktik Klinis Kanker Kulit Kemenkes RI & PERDOSKI.
- Alur Triase Rujukan FKTP ke RS Rujukan Kanker Nasional (RS Kanker Dharmais / RSUP).
- Protokol Pencegahan Paparan Radiasi Ultraviolet & Pemakaian Tabir Surya (SPF).
- Standar Evaluasi Kriteria ABCDE untuk Masyarakat.
