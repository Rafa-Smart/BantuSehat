# 06 — Farmasi, Apotek & Faskes Terdekat (M6–M8, P1)

Dokumen ini mengatur sistem rekomendasi obat resmi BPOM, tautan pembelian online/offline, serta penemuan Fasilitas Kesehatan terdekat (Apotek, Puskesmas, Rumah Sakit) menggunakan koordinat GPS dan OpenStreetMap.

---

## A. Prinsip Keselamatan Obat & Regulasi Farmasi
- Rekomendasi obat **hanya** diambil dari tabel `medicines` bersumber resmi (Fornas Kemenkes / BPOM / MedlinePlus) yang dicocokkan dengan konteks temuan RAG.
- **Obat Bebas (Hijau):**
  - Tampilkan indikasi, dosis umum dari kemasan resmi, aturan pakai (sebelum/sesudah makan), dan kontraindikasi.
  - Tampilkan tautan pembelian online resmi (e-Pharmacy) yang terdaftar di PSEF Kemenkes.
- **Obat Bebas Terbatas (Biru):**
  - Wajib menyertakan tanda peringatan resmi BPOM (P No. 1 s/d P No. 6).
- **Obat Keras & Antibiotik (Merah 'K'):**
  - **DILARANG** menyediakan tombol beli online dan dilarang menghitung dosis individual tanpa resep.
  - Ditampilkan sebagai *"Draf Rekomendasi Terapi"* yang otomatis dimasukkan ke dalam Catatan Rekam Medis SOAP untuk dikonsultasikan langsung ke Dokter di Puskesmas / Faskes.
- **Filter Keselamatan Deterministik:**
  - Evaluasi profil pasien: usia anak (<12 tahun), status kehamilan/menyusui, riwayat alergi obat, dan gangguan ginjal/hati kronis. Jika terpicu, kunci rekomendasi mandiri dan arahkan ke dokter.

---

## B. Integrasi Pembelian Obat Online & Offline
- [ ] **T6.1** Finalisasi Skema & Seeding `medicines` (dari T2.10):
  - Memuat nama generik, merk dagang umum, kelas terapi, status BPOM, indikasi, dosis acuan, dan URL pencarian marketplace resmi.
- [ ] **T6.2** Endpoint Rekomendasi Farmasi (`POST /api/v1/pharmacy/recommend`):
  - Menerima session_id hasil wawancara/lab/luka.
  - Mengembalikan daftar rekomendasi obat bersumber dengan pemisahan tegas antara obat bebas (swamedikasi) dan obat keras (rujukan dokter).
- [ ] **T6.3** Tautan Pembelian Online Resmi (E-Pharmacy):
  - Deep-link pencarian ke mitra apotek berizin PSEF:
    * K24Klik: `https://www.k24klik.com/cari/{nama_obat}`
    * GoApotik: `https://www.goapotik.com/produk/{nama_obat}`
    * Halodoc Toko Kesehatan: `https://www.halodoc.com/obat-dan-vitamin/{nama_obat}`
  - Seluruh tautan berlabel tegas: *"Tautan Pencarian Eksternal, Bukan Afiliasi Komersial"*.

---

## C. Radar Fasilitas Kesehatan Terdekat (Apotek, Puskesmas, RS)
- [ ] **T6.4** Query Overpass OpenStreetMap Multi-Faskes:
  - Query terpadu fasilitas kesehatan:
    * `amenity=pharmacy` (Apotek)
    * `amenity=clinic` (Puskesmas / Klinik Pratama)
    * `amenity=hospital` (Rumah Sakit Umum / IGD)
  - Pencarian radius bertahap: 1.5 km -> 3 km -> 5 km (menyesuaikan kepadatan wilayah).
  - Pembatasan request & *User-Agent* jelas: `MediCoreAI-StudentProject/1.0`.
- [ ] **T6.5** Penanganan Ketidaklengkapan Data & Fallback Caching:
  - Jika jam buka atau nomor telepon kosong di OSM, tampilkan label "Data jam operasional belum tercatat".
  - Mekanisme Fallback jika Overpass timeout (> 3 detik): sistem langsung membuka URL intent Google Maps bawaan smartphone.
- [ ] **T6.6** Tombol Navigasi & Rute Langsung:
  - Mobile (Flutter): Intent URL langsung ke aplikasi Google Maps: `google.navigation:q={lat},{lng}` atau `geo:{lat},{lng}?q={nama_faskes}`.
  - Web (React): Buka tab baru ke `https://www.google.com/maps/search/?api=1&query={lat},{lng}`.
- [ ] **T6.7** Privasi Lokasi (UU PDP):
  - Koordinat GPS hanya diproses pada sesi aktif untuk menghitung jarak Euclidean/Haversine, **tidak pernah disimpan secara permanen** di database server.

---

## DoD Fase
1. Dari hasil wawancara muncul rekomendasi obat bersumber resmi BPOM.
2. Obat bebas memiliki tombol tautan beli online resmi; obat keras dikunci dari pembelian online.
3. Fasilitas kesehatan (Apotek, Puskesmas, Rumah Sakit) terdekat dalam radius GPS tampil beserta tombol navigasi ke Google Maps.
