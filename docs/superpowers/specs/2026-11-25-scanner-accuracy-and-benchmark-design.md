# Desain: Peningkatan Akurasi 100% LabScan, DermaScan, & WoundScan + Benchmark Sample Publik

**Tanggal:** 2026-11-25  
**Status:** Draft untuk Review User  
**Scope:** Backend (`backend/app/**`), Data Sample (`data/sample_*`), Benchmark & Regression Tests (`scripts/`, `backend/tests/`)

---

## 1. Tujuan & Kriteria Keberhasilan

Meningkatkan akurasi ketiga pipeline pemindaian medis (**LabScan**, **DermaScan**, **WoundScan**) agar mencapai **100% akurasi pada seluruh sample benchmark** (baik sample lokal terstruktur maupun sample medis publik yang diunduh dari internet), tanpa menghilangkan fitur atau melanggar batasan keamanan/Clean Architecture.

- **LabScan**: 100% parameter laboratorium & nilai numerik terbaca benar pada sample teks, gambar (JPG/PNG), dan PDF hasil scan multi-format Indonesia, dengan evaluasi status (`NORMAL`, `LOW`, `HIGH`, `CRITICAL_LOW`, `CRITICAL_HIGH`) dan `is_panic` akurat sesuai LOINC Kemenkes.
- **DermaScan**: 100% klasifikasi kelas (`mel`, `bcc`, `akiec`, `bkl`, `nv`, `df`, `vasc`) dan level risiko (`low`, `moderate`, `high`) tepat pada seluruh sample uji (lokal + dataset publik ISIC/Wikimedia).
- **WoundScan**: 100% klasifikasi `wound_type_key` dan penanda `infection_signs` tepat pada seluruh sample uji (lokal + dataset luka publik Wikimedia/medis).

---

## 2. Arsitektur Perbaikan per Subsistem

### A. LabScan (`DocumentExtractor` & `loinc_kemenkes_dictionary.py`)
1. **Image Preprocessing sebelum Tesseract OCR**:
   - Tambahkan helper `_preprocess_lab_image_for_ocr(image_bytes_or_path)` di [`DocumentExtractor`](file:///home/rafasmart/Projects/personal/PROJECTS/HEALTY/backend/app/infrastructure/ocr/document_extractor.py):
     - Auto-orientasi EXIF (`ImageOps.exif_transpose`).
     - Konversi ke grayscale (`"L"`), upscale minimum width `1600px` dengan `LANCZOS` untuk teks kecil.
     - Tingkatkan kontras (`ImageEnhance.Contrast(1.6)`) dan ketajaman (`ImageEnhance.Sharpness(1.4)`) sebelum menjalankan Tesseract (`--psm 6` / `ind+eng`).
2. **Table-Aware & Multi-Line Parser**:
   - Normalisasi baris teks OCR sebelum regex:
     - Gabungkan baris yang hanya berisi nama tes di satu baris dengan angka + unit di baris berikutnya.
     - Tangani format angka Indonesia (`38.000` untuk ribuan vs `8.2` atau `8,2` untuk desimal) secara konsisten sesuai konteks parameter (misal Trombosit/Leukosit ribuan vs Hemoglobin/HbA1c desimal).
     - Perluas alias lokal di [`loinc_kemenkes_dictionary.py`](file:///home/rafasmart/Projects/personal/PROJECTS/HEALTY/backend/app/infrastructure/standards/loinc_kemenkes_dictionary.py) (misal `Hb`, `Hgb`, `Ht`, `Hct`, `PLT`, `Trombosit`, `WBC`, `AL`, `GDS`, `GDP`, `GDPP`, `Chol Total`, `TG`, `AU`, `Cr`, `Ur`, `SGOT`, `SGPT`).
3. **Sample Baru LabScan**:
   - Tambahkan sample **gambar JPG/PNG** dan **PDF** lembar hasil lab realistis multi-format (Dengue kritis, Anemia mikrositik, Metabolik DM, Normal) ke `data/sample_scans/` dan perbarui `data/sample_scans/manifest.json`.

### B. DermaScan (`GeminiSkinClassifierGateway` & `GroqSkinClassifierGateway`)
1. **Image Normalization**:
   - Pastikan gambar input dinormalisasi ke JPEG bersih (auto-orientasi EXIF, ukuran terstandar max `1024px` agar detail tepi & warna lesi tajam tanpa melebihi batas payload).
2. **Differential Visual Rubric di Prompt Vision**:
   - Perbarui prompt pada [`GeminiSkinClassifierGateway`](file:///home/rafasmart/Projects/personal/PROJECTS/HEALTY/backend/app/infrastructure/vision/gemini_skin_classifier.py) dan [`GroqSkinClassifierGateway`](file:///home/rafasmart/Projects/personal/PROJECTS/HEALTY/backend/app/infrastructure/vision/groq_skin_classifier.py) dengan kriteria pembeda eksplisit antar-kelas yang sering tertukar:
     - `mel` vs `nv` vs `bkl`: pigmentasi heterogen/hitam-cokelat tua/biru-abu dengan tepi asimetris tidak teratur (`mel`) vs simetris homogen (`nv`) vs permukaan keratotik/waxy stuck-on (`bkl`).
     - `bcc` vs `akiec`: nodul berkilau (*pearly rolled border*) / telangiektasia / ulserasi sentral (`bcc`) vs plak bersisik kemerahan kasar di kulit terpapar matahari (`akiec`).
     - `df` (nodul fibrotik keras kecokelatan) & `vasc` (lesi vaskular merah-ungu berbatas tegas).
3. **Confidence-Gated Crop Verification**:
   - Jika pass pertama menghasilkan `confidence < 0.78` atau memprediksi kelas borderline (`bkl`/`nv`/`akiec` ketika `asymmetry_detected` atau `border_irregular` bernilai `true`), lakukan **pass kedua pada crop `focal_box`** (diperbesar dengan padding 15%) untuk memverifikasi ulang kelas dan fitur ABCDE.

### C. WoundScan (`GeminiWoundClassifierGateway` & `GroqWoundClassifierGateway`)
1. **Visual Rubric Pembeda Derajat Luka Bakar & Jenis Luka**:
   - Perbarui prompt pada [`GeminiWoundClassifierGateway`](file:///home/rafasmart/Projects/personal/PROJECTS/HEALTY/backend/app/infrastructure/vision/gemini_wound_classifier.py) dan [`GroqWoundClassifierGateway`](file:///home/rafasmart/Projects/personal/PROJECTS/HEALTY/backend/app/infrastructure/vision/groq_wound_classifier.py) dengan kriteria pembeda tegas:
     - `burn_degree_1`: eritema/kemerahan kulit utuh **tanpa** lepuh/bula dan tanpa jaringan hangus.
     - `burn_degree_2`: tampak **bula/lepuh berisi cairan** atau dasar merah lembap mengkilap (*blister / partial thickness*).
     - `burn_degree_3`: kulit **hangus/putih pucat/hitam kecokelatan kering (*eschar*)** atau kerusakan jaringan dalam (*full thickness*).
     - `cut_superficial` vs `cut_deep`: sayatan linear dangkal bersih tanpa lemak/otot terlihat vs luka menganga dalam.
     - `infected_wound`: tampak **nanah/pus kuning-kehijauan, eksudat keruh, atau selulitis menyebar** (dan wajib `infection_signs: true`).
     - `puncture_wound` & `diabetic_ulcer`: luka tusuk kecil dalam vs ulkus kronis pada ekstremitas bawah.
2. **Consistency Guard**:
   - Sinkronkan `infection_signs` bila `wound_type_key == "infected_wound"` dan pastikan seluruh output tetap mematuhi [`WOUND_TAXONOMY`](file:///home/rafasmart/Projects/personal/PROJECTS/HEALTY/backend/app/domain/services/wound_taxonomy.py) dan guard anti-fabrikasi di [`test_vision_provider_fail_closed.py`](file:///home/rafasmart/Projects/personal/PROJECTS/HEALTY/backend/tests/test_vision_provider_fail_closed.py).

---

## 3. Akuisisi Sample Publik dari Internet & Benchmark Loop 100%

1. **Pengumpulan Sample Publik (`data/sample_dermascan/`, `data/sample_woundscan/`, `data/sample_scans/`)**:
   - Mengunduh gambar medis berlisensi terbuka dari internet (Wikimedia Commons / ISIC public medical assets) untuk kasus nyata **DermaScan** (melanoma, BCC, actinic keratosis, seborrheic keratosis, nevus, vascular lesion) dan **WoundScan** (luka bakar derajat 1/2/3, luka sayat, luka terinfeksi pus, ulkus).
   - Membuat sample gambar & PDF lembar lab medis realistis di `data/sample_scans/`.
   - Menyimpan seluruh metadata & expected ground-truth di masing-masing `manifest.json`.
2. **Script Benchmark End-to-End (`scripts/benchmark_scanners.py`)**:
   - Menjalankan seluruh sample **LabScan** (teks + gambar + PDF), **DermaScan** (lokal + internet), dan **WoundScan** (lokal + internet) terhadap use case & gateway nyata.
   - Menghitung akurasi per subsistem, mencetak tabel hasil per file (expected vs predicted), dan melaporkan setiap mismatch.
   - Melakukan iterasi perbaikan pada preprocessing, parser LOINC, dan rubric prompt hingga benchmark mencapai **100% akurasi di seluruh sample**.
3. **Regression Unit Tests (`pytest`)**:
   - Menambahkan unit test deterministik untuk OCR preprocessing, multi-line/Indonesian-number LabScan parsing, dan DermaScan/WoundScan consistency guard agar selalu lolos offline CI.

---

## 4. Batasan & Keamanan

- **Ponytail & Clean Architecture**: Logika parsing & taxonomy tetap di Domain/Application/Infrastructure sesuai layer; router tetap tipis (`< 40` baris).
- **Fail-Closed Safety**: Tetap mempertahankan aturan bahwa tanpa API key yang valid, Vision gateway gagal eksplisit (tidak pernah mengembalikan prediksi tiruan), dan tidak membuat diagnosis medis pasti.
