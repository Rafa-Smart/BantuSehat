# 09 — Dataset Foto Medis, Alur Scan & Galeri Demo Juri (P0)

Dokumen ini mengatur penyediaan **aset foto medis riil** (kanker kulit, lesi, luka, dan kertas lab), alur pengiriman citra dari aplikasi ke model AI, visualisasi anotasi/heatmap, serta fitur **Preset Galeri Demo** untuk penilaian juri Traspac 2027.

---

## 1. Katalog Dataset Foto Medis yang Disiapkan (`data/sample_scans/`)

Agar aplikasi dapat diuji secara instan oleh juri tanpa perlu mencari pasien nyata, sistem wajib menyertakan foto uji berlisensi resmi:

### A. Foto Kanker Kulit & Lesi (Dataset HAM10000 / ISIC Archive)
*Lisensi: CC-BY-NC 4.0 / Open Access ISIC Research*
* **Sampel 1: Melanocytic Nevi (`sample_nevi.jpg`)** — Tahi lalat jinak berpigmen simetris (Ground Truth: Benign / Risiko Rendah).
* **Sampel 2: Suspek Melanoma (`sample_melanoma.jpg`)** — Lesi asimetris, tepi bergerigi, variasi warna gelap (Ground Truth: Malignant / Perlu Rujukan Spesialis Segera).
* **Sampel 3: Basal Cell Carcinoma (`sample_bcc.jpg`)** — Lesi nodular translusen dengan telangiektasia.
* **Sampel 4: Benign Keratosis (`sample_benign_keratosis.jpg`)** — Lesi keratosis seboroik (Ground Truth: Jinak).

### B. Foto Luka (Medetec / Curated Clinical Set)
*Lisensi: Edukasi Medis / Public Clinical Domain*
* **Sampel 5: Luka Sayat Bersih (`sample_cut_superficial.jpg`)** — Luka tajam dangkal tepi rata; dataset demo tidak menetapkan fase atau waktu pemulihan.
* **Sampel 6: Luka Bakar Ringan Derajat 1 (`sample_burn_degree1.jpg`)** — Eritema kemerahan tanpa bula; dataset demo tidak menetapkan fase atau waktu pemulihan.
* **Sampel 7: Luka Lecet Terbuka (`sample_cut_superficial.jpg`)** — Luka gesek dangkal pada lutut/siku (Panduan pembersihan NaCl dan pembalutan steril).
* **Sampel 8: Luka dengan Tanda Infeksi (`sample_infected_wound.jpg`)** — Luka bernanah (*pus*), tepi merah meluas (Memicu tanda bahaya Red Flag rujukan Puskesmas).

### C. Dokumen Hasil Uji Laboratorium Kertas (Sintetis & Anonim)
* **Sampel 9: Lembar Tes Darah Lengkap DBD (`sample_lab_dengue.png` / `.pdf`)** — Trombositopenia (PLT: 38.000 /uL), Hematokrit meningkat (48%), Leukosit rendah (3.200 /uL).
* **Sampel 10: Lembar Tes Darah Anemia (`sample_lab_anemia.png` / `.pdf`)** — Hemoglobin rendah (Hb: 8.5 g/dL), Eritrosit rendah.
* **Sampel 11: Lembar Tes Darah Normal (`sample_lab_normal.png` / `.pdf`)** — Seluruh nilai dalam batas rujukan normal.

---

## 2. Alur Pengiriman & Pemrosesan Foto Hasil Scan

```
[Kamera Smartphone / Preset Demo Gallery]
                  │
                  ▼
[Frontend Quality Gate: Blur & Lighting Check]
                  │
                  ▼
[Stripping Metadata EXIF (Hapus GPS & Identitas Kamera - UU PDP)]
                  │
                  ▼
   +--------------+-------------------+
   │ (Mode Offline On-Device)         │ (Mode Server Multimodal)
   ▼                                  ▼
[TFLite 7-Class HAM10000]          [FastAPI Endpoint /api/v1/vision]
- Inferensi < 100 ms di HP         - Multimodal Analysis (Wound/Lab)
- Output Skor & Kelas Lesi         - Generasi Grad-CAM Heatmap
   │                                  │
   +--------------+-------------------+
                  │
                  ▼
[Penyimpanan Terenkripsi di Supabase Storage]
- Bucket privat: `medical-scans/{user_id}/{session_id}/`
- Akses hanya via Signed URL (Kadaluarsa dalam 60 detik)
                  │
                  ▼
[Antarmuka Visual Hasil Scan Interaktif (Dual-View)]
- Tampilan berdampingan: [Foto Asli] vs [Heatmap Grad-CAM / Anotasi Bounding Box]
- Ringkasan Terstruktur: Pola Visual Luka / Temuan Foto / Batas Penilaian / Tanda Bahaya
```

---

## 3. Rincian Tugas Khusus (Task Breakdown)

### A. Kurasi & Penyimpanan Aset (`data/sample_scans/`)
- [ ] **T9.1** Unduh dan siapkan 11 file foto sampel medis di atas (resolusi 512x512 atau 1024x1024 teroptimasi).
- [ ] **T9.2** Buat manifest JSON `data/sample_scans/manifest.json`:
  ```json
  [
    {
      "id": "sample_mel_01",
      "category": "skin_lesion",
      "title": "Suspek Melanoma Ganas",
      "ground_truth": "Melanoma",
      "risk_level": "Tinggi (Rujukan Segera)",
      "file_path": "assets/demo_scans/sample_mel_01.jpg",
      "source": "ISIC 2018 Archive #ISIC_0024306",
      "clinical_notes": "Lesi berpigmen asimetris >6mm dengan tepi tidak teratur."
    }
  ]
  ```
- [ ] **T9.3** Salin aset ke bundle aplikasi Flutter (`assets/demo_scans/`) agar juri bisa menguji secara *offline* tanpa perlu upload foto sendiri.

### B. Fitur "Preset Galeri Demo Juri" di UI Mobile & Web
- [ ] **T9.4** Di setiap layar scan (Scan Kulit, Scan Luka, Scan Lab), sediakan tombol cepat:
  👉 **"⚡ Pilih Foto Contoh Medis (Mode Demo Lomba)"**
- [ ] **T9.5** Bottom Sheet / Modal pemilih foto sampel:
  - Juri dapat memilih salah satu dari sampel (Melanoma, Tahi Lalat Biasa, Luka Bakar, Tes Darah DBD).
  - Foto otomatis dimuat ke alur pemindaian, model langsung mengeksekusi inferensi, dan hasil visual langsung muncul dalam < 1 detik.
- [ ] **T9.6** Dual-View Image Comparison Slider:
  - Komponen interaktif sebelum/sesudah: slider untuk membandingkan **Citra Foto Asli** vs **Peta Panas Grad-CAM Heatmap / Anotasi Bounding Box Lab**.

### C. Keamanan Pengiriman Citra (UU PDP No. 27/2022)
- [ ] **T9.7** Sanitasi Citra: Hapus seluruh tag EXIF (terutama koordinat GPS tempat foto diambil dan model smartphone) menggunakan `exif-stripper` / PIL sebelum upload ke server.
- [ ] **T9.8** Privasi Storage: Foto tidak pernah disimpan di bucket publik; akses file hanya melalui token signed URL 60 detik.
- [ ] **T9.9** Opsi Penghapusan Permanen: Tombol "Hapus Foto Medis Ini dari Server" pada riwayat konsultasi.

---

## 4. Definition of Done (DoD)
1. Folder `assets/demo_scans/` berisi minimal 8 foto medis berkualitas tinggi dengan lisensi terbuka yang terdokumentasi.
2. Tombol "Pilih Foto Contoh Medis" di aplikasi Flutter dan Web berfungsi mulus mengalirkan data ke model tanpa error.
3. Hasil scan menampilkan visual perbandingan foto asli dengan peta atensi Grad-CAM / anotasi medis.
4. Laporan kepatuhan privasi citra tercatat di `docs/security/threat-model.md`.
