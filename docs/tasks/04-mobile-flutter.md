# 04 — Mobile Flutter & On-Device AI (M3–M7, P0)

Dokumen ini mengatur pengembangan aplikasi Android/iOS dengan Flutter, mengimplementasikan Clean Architecture, On-Device TFLite, Google ML Kit OCR offline, serta keselarasan 100% dengan design system di `docs/design/components.html`.

---

## A. Fondasi, Arsitektur & Design System
- [ ] **T4.1** Inisialisasi proyek Flutter (Dart 3+), struktur Clean Architecture:
  `lib/{core, data, domain, presentation}`.
  - State management terpadu (Flutter Riverpod / BLoC).
  - Penanganan jaringan: `dio` dengan interceptor JWT Supabase & retry logic.
- [ ] **T4.2** Implementasi Design System Medis Terpadu (100% Mengikuti `docs/design/components.html`):
  - Setup `ThemeData` kustom:
    * Primary Navy: `#082838` (Tombol utama, ubin bento aktif).
    * Arctic Sky Blue: `#bfe0ec` (Pil tanggal aktif, aksen lingkaran `↗`).
    * Waveform Active Blue: `#5ea8cf` (Indikator slider waktu).
    * Background Studio: `#e3ecf1` ke `#d8e5ec`.
  - Reusable Widget:
    * `GlassContainer` (`BackdropFilter` blur 24px, border semi-transparan, specular highlight).
    * `BentoServiceGrid` (2x2 grid dengan ubin gelap *Therapeutic*).
    * `WaveformTimeRuler` (CustomPainter untuk garis tick audio + slider horizontal interaktif).
    * `HorizontalDatePicker` (Pil tanggal dengan aksen biru langit).
- [ ] **T4.3** Autentikasi & Penyimpanan Kredensial Aman:
  - Auth Supabase via `supabase_flutter`.
  - Simpan session token di `flutter_secure_storage` (Android Keystore / iOS Keychain).
- [ ] **T4.4** Lembar Persetujuan Pasien (Informed Consent):
  - Modal izin sebelum scan dokumen atau foto kulit/luka, sesuai kepatuhan UU PDP No. 27/2022.
  - Opsi hapus seluruh data sesi secara permanen.

---

## B. Fitur 1: Wawancara Chatbot AI & Triase Red Flag
- [ ] **T4.5** Antarmuka Chat Anamnesis Klinis:
  - Multi-turn conversation bubble (Bubble AI putih berbayang, Bubble Pasien Navy solid).
  - Kartu Sitasi Transparan: tombol pill yang dapat di-tap untuk melihat judul pedoman, bab, dan nomor halaman (misal: *KMK No. 1186/2022 Hal. 142*).
  - Quick Reply Chips untuk mempercepat jawaban pasien awam ("Ada bintik merah", "Tidak ada perdarahan").
- [ ] **T4.6** Emergency SOS Red Flag Alert:
  - Banner peringatan darurat merah menyala (`#dc2626`) yang otomatis muncul jika gejala berbahaya terdeteksi.
  - Tombol aksi satu sentuhan: *Panggil Ambulans 119* dan *Navigasi IGD Terdekat*.

---

## C. Fitur 2: Scan Dokumen Lab (OCR On-Device)
- [ ] **T4.7** Kamera & Ekstraksi Teks Offline:
  - Integrasi `google_mlkit_text_recognition` untuk memindai kertas tes darah tanpa koneksi internet.
- [ ] **T4.8** Tabel Review Interaktif (Pasien Dapat Mengoreksi):
  - Menampilkan hasil parsing lab (Hb, Leukosit, Trombosit, dsb.).
  - Kolom input yang dapat diedit jika ada salah baca OCR pada kertas lecek.
  - Penanda visual status: *Rendah (Merah)*, *Normal (Hijau)*, *Tinggi (Kuning/Merah)*.
  - Tombol sinkronisasi: "Simpan & Hubungkan ke Wawancara AI".

---

## D. Fitur 3: Scan Kulit & Lesi Kanker (On-Device TFLite)
- [ ] **T4.9** Inferensi Offline TFLite (`tflite_flutter`):
  - Memuat model 7-Class HAM10000 / ISIC (`model_skin.tflite`).
  - Preprocessing gambar: resize ke 224x224, normalisasi mean/std sesuai pipeline training.
  - Waktu inferensi on-device wajib terukur nyata (< 100 ms di Snapdragon 720G / setara).
- [ ] **T4.10** Kamera Viewfinder & Quality Gate:
  - Reticle melingkar dengan indikator otomatis: *Fokus Tajam* & *Pencahayaan Baik*.
- [ ] **T4.10b** Tombol Cepat "Preset Galeri Demo Juri":
  - Tombol aksi mengambang pada layar scan untuk memuat foto sampel riil (Melanoma, Tahi Lalat Jinak, Basal Cell Carcinoma, Luka Bakar, Tes Darah DBD) dari folder aset aplikasi (`assets/demo_scans/`), memungkinkan juri menguji tanpa perlu foto pasien langsung.
- [ ] **T4.11** Tampilan Hasil & Grad-CAM Heatmap:
  - Persentase keyakinan model dan tingkat risiko (*Risiko Rendah / Perlu Evaluasi Spesialis*).
  - Switcher tab & Interactive Comparison Slider: *Citra Asli* vs *Explainable AI (Grad-CAM Heatmap)*.

---

## E. Fitur 4: Modul Foto Luka & Estimasi Sembuh (Wound Assessment)
- [ ] **T4.12** Kamera Viewfinder Khusus Luka:
  - Reticle fokus luka dengan deteksi batas lesi.
- [ ] **T4.13** Hasil Analisis Luka & Estimasi Waktu Penyembuhan:
  - Menampilkan Tipe Luka: Sayat, Lecet, Bakar Ringan, dsb.
  - Fase Penyembuhan: Inflamasi, Proliferasi (granulasi), atau Maturasi (epitelisasi).
  - Estimasi Durasi Sembuh: Rentang hari realistis (misal: *3–7 hari*).
  - Kartu Langkah P3K Mandiri: Cara membersihkan luka (NaCl/air bersih), pengolesan antiseptik aman, penutupan perban steril.
  - Peringatan Tanda Infeksi: Deteksi nanah, bau, atau pembengkakan hebat dengan rekomendasi langsung ke Puskesmas.

---

## F. Fitur 5: Rekomendasi Terpadu, Apotek & Faskes (Puskesmas / RS)
- [ ] **T4.14** Katalog Obat Berdasarkan Regulasi BPOM:
  - Obat Bebas (Hijau): Dosis aman, kontraindikasi, tombol *Beli Online* (deep-link ke K24Klik/GoApotik).
  - Obat Keras (Merah K): Tombol beli online dikunci permanen; label tegas *"Wajib Resep Dokter"*.
- [ ] **T4.15** Radar Faskes & Apotek Terdekat via GPS:
  - Integrasi lokasi perangkat (`geolocator`).
  - Menampilkan daftar fasilitas kesehatan terdekat (Apotek, Puskesmas, Klinik, Rumah Sakit) radius 500m – 5km.
  - Tombol rute instan: Intent URL ke aplikasi Google Maps bawaan smartphone.

---

## G. Fitur 6: Rekam Medis SOAP & Ekspor PDF
- [ ] **T4.16** Dual-View Ringkasan:
  - Tab 1: Ringkasan Ramah Pasien (Bahasa awam sederhana).
  - Tab 2: Catatan Klinis SOAP Standar (Subjective, Objective, Assessment, Plan).
- [ ] **T4.17** Generator PDF Cetak (`pdf`, `printing`):
  - Dokumen rapi standar FKTP mencantumkan riwayat wawancara, nilai abnormal lab, temuan luka/kulit, diferensial diagnosis KMK 1186, dan nomor sesi unik.
  - Siap dicetak langsung ke printer klinik atau disimpan dalam format PDF.

---

## DoD Fase
Seluruh 6 fitur inti berjalan di perangkat Android nyata, build release APK sukses tanpa crash izin ditolak, dan tampilan antarmuka 100% konsisten dengan `docs/design/components.html`.
