# Spesifikasi Desain Arsitektur: Aplikasi Mobile Flutter Android (iOS-Grade Glassmorphism & High-Performance Clean Architecture)

**Tanggal:** 27 Oktober 2026  
**Status:** In Review (Awaiting User Sign-off)  
**Standar Arsitektur:** Clean Architecture Flutter (Domain, Data, Presentation) & iOS-Grade Design System  
**Kepatuhan Desain:** 100% Ekstrak dari `docs/design/components.html` dan `docs/design/design.jpg`  
**Platform Target:** Android (Min SDK 24, Target SDK 34), Flutter 3.47+ / Dart 3.13+  
**Lokasi Direktori:** `mobile/` di root repositori `HEALTY`  

---

## 1. Ringkasan Eksekutif & Karakteristik Visual

Aplikasi mobile **Healty / MediCore AI** dirancang khusus untuk menghadirkan pengalaman pengguna kelas dunia (*world-class iOS-grade fluidity*) di sistem operasi Android. 

Aplikasi ini mengadopsi prinsip **True Optical Glassmorphism** (bukan sekadar transparansi biasa, melainkan *frosted glass* berlapis blur optik, inset border highlight, dan dual shadow difus) yang dipadukan dengan palet warna **Petroleum Navy (`#082838`)** dan aksen **Nordic Arctic Sky Blue (`#5EA8CF`)**.

### Pengalaman Pengguna "Super Smooth Like iOS":
1. **Fisika Pegas Alami (*Spring Physics*):** Seluruh scrollable view menggunakan `BouncingScrollPhysics(parent: AlwaysScrollableScrollPhysics())` dengan elastisitas khas iOS.
2. **Umpan Balik Taktil (*Haptic Micro-Feedback*):** Setiap penekanan tombol (*press feedback*), pemilihan tab, dan pemicu kamera memicu getaran mikro haptik `HapticFeedback.lightImpact()`.
3. **Transisi Halaman Mulus:** Transisi layar mengadopsi kurva perlambatan `Curves.easeOutCubic` dan efek geser Cupertino (*iOS Slide Transition*).
4. **Interaksi Manual Kamera & Galeri Asli:** Sesuai instruksi pengguna, input gambar foto lab, kulit, dan luka menggunakan antarmuka pemilih Kamera & Galeri bawaan perangkat (`image_picker` dan `file_picker` untuk berkas PDF hasil lab).

---

## 2. Master Design Tokens & Formula Glassmorphism

Diambil langsung dari spesifikasi master di [`docs/design/components.html`](file:///home/rafasmart/Projects/personal/PROJECTS/HEALTY/docs/design/components.html):

| Token Desain | Nilai Hex / Formula | Deskripsi Penggunaan |
| :--- | :--- | :--- |
| **Studio Canvas BG** | `#E3ECF1` -> `#D8E5EC` | Gradien radial latar belakang lembut studio foto medis |
| **Primary Navy** | `#082838` (Navy-800) | Warna utama brand, tombol CTA aktif, kartu bento kontras tinggi |
| **Ultra Dark Navy** | `#051C27` (Navy-900) | Teks judul utama & border aksen gelap |
| **Arctic Sky Blue** | `#5EA8CF` (Sky-500) | Aksen interaktif, slider XAI, ikon aktif, indikator status |
| **Ice Soft Sky** | `#BFE0EC` (Sky-300) | Pill tanggal, background bubble chat pengguna |
| **Text Body** | `#1D3E50` | Teks paragraf dan label klinis |
| **Text Muted** | `#6E8796` | Keterangan sekunder, kode LOINC, timestamp |
| **BPOM Bebas** | `#22C55E` (Hijau) | Badge obat bebas aman dibeli daring |
| **BPOM Terbatas** | `#0EA5E9` (Biru) | Badge obat bebas terbatas dengan kotak peringatan |
| **BPOM Keras** | `#EF4444` (Merah K) | Badge obat keras wajib resep dokter |

### Formula Glassmorphism di Flutter:
```dart
ClipRRect(
  borderRadius: BorderRadius.circular(28.0),
  child: BackdropFilter(
    filter: ImageFilter.blur(sigmaX: 24.0, sigmaY: 24.0),
    child: Container(
      decoration: BoxDecoration(
        color: Colors.white.withOpacity(0.40),
        borderRadius: BorderRadius.circular(28.0),
        border: Border.all(
          color: Colors.white.withOpacity(0.75),
          width: 1.2,
        ),
        boxShadow: const [
          BoxShadow(
            color: Color(0x14082838),
            blurRadius: 28.0,
            offset: Offset(0, 12),
          ),
        ],
      ),
      child: child,
    ),
  ),
)
```

---

## 3. Struktur Layar Utama & 6 Fitur Klinis Terpadu

Navigasi aplikasi menggunakan **Floating Frosted Glass Bottom Dock** dengan 4 tab utama + 1 hub pemindai:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        STRUKTUR LAYAR FLUTTER                          │
├────────────────────────────────────────────────────────────────────────┤
│ 1. BERANDA (Home Dashboard)                                            │
│    - Header: Salam ramah, status sinkronisasi, dan tanggal pill        │
│    - Emergency Alert Banner (Tombol Cepat Triase Red-Flag 119)         │
│    - 2-Column Bento Grid:                                              │
│      • [🔬 LabScan]       -> Ekstraksi Darah & Kamus LOINC Kemenkes     │
│      • [🔍 DermaScan]     -> Kanker Kulit & Heatmap Grad-CAM           │
│      • [🩹 WoundScan]     -> Foto Luka, Infeksi Pus & First Aid        │
│      • [📍 Radar Faskes]  -> Puskesmas, RS IGD & Apotek Terdekat       │
│    - Kartu Rekam Medis Terakhir (Quick Preview SOAP)                   │
│                                                                        │
│ 2. KONSULTASI AI (Clinical Chatbot)                                    │
│    - Chat anamnesis multi-turn dengan streaming respons responsif     │
│    - Bubble chat bernuansa frosted glass                               │
│    - Citation Pill resmi: [KMK 1186/2022, Bab ..., Hal. ...]           │
│    - Banner Kedaruratan Otomatis (jika triase merah)                   │
│                                                                        │
│ 3. HUB PEMINDAI KLINIS (Scanner Hub: Lab / Derma / Wound)              │
│    - Segmented Pill Tab: [Lab Darah | Kulit Derma | Foto Luka]        │
│    - Tombol input fisik: [📷 Buka Kamera] & [🖼️ Buka Galeri HP]       │
│    - DermaScan Interactive Comparison Slider (Geser Citra vs Grad-CAM) │
│    - WoundScan Checklist Pertolongan Pertama & Anti-Mitos Kemenkes     │
│    - LabScan Tabel LOINC Kuantitatif & Alarm Panic Value               │
│                                                                        │
│ 4. RADAR FASKES & APOTEK (Spatial Radar)                               │
│    - Deteksi lokasi GPS pengguna (dengan izin Android / Geocoder kota) │
│    - Kartu Rumah Sakit, IGD 24 Jam, Puskesmas, dan Apotek terdekat     │
│    - Tombol [🗺️ Buka Rute Google Maps] & [📞 Panggil Faskes/119]      │
│    - Katalog Obat BPOM & Tautan e-Farmasi K-24 / GoApotik              │
│                                                                        │
│ 5. REKAM MEDIS ELEKTRONIK (SOAP Permenkes No. 24/2022)                 │
│    - Interactive Preview Modal S-O-A-P                                 │
│    - QR Code Verifikasi Keaslian Dokumen Medis                         │
│    - Hash Kriptografis SHA-256 Integritas                              │
│    - Tombol [📄 Cetak Surat Rujukan / Unduh PDF]                       │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Arsitektur Kode Flutter (`mobile/lib/`)

```
mobile/
├── pubspec.yaml
├── lib/
│   ├── core/
│   │   ├── theme/
│   │   │   ├── app_colors.dart         # Master palet warna Navy-800, Sky-500, Glass fill
│   │   │   ├── app_decorations.dart    # BoxDecorations frosted glass & soft shadow
│   │   │   └── app_typography.dart     # Plus Jakarta Sans styling
│   │   ├── network/
│   │   │   ├── api_endpoints.dart      # URL routing ke FastAPI backend
│   │   │   └── api_client.dart         # HTTP Dio client dengan error handling
│   │   └── widgets/
│   │       ├── frosted_glass_card.dart # Widget universal kartu kaca frosted
│   │       ├── bento_tile.dart         # Widget ubin bento dengan animasi scaling
│   │       ├── xai_comparison_slider.dart # Widget perbandingan citra vs Grad-CAM
│   │       └── floating_nav_dock.dart  # Dock navigasi mengambang kaca
│   ├── data/
│   │   ├── models/                     # DTO parsial API (Triage, Lab, Derma, Wound, Radar, SOAP)
│   │   └── repositories/               # Implementasi pemanggil API backend
│   ├── presentation/
│   │   ├── state/                      # State Management (ChangeNotifier/Cubit)
│   │   └── screens/
│   │       ├── home_screen.dart        # Dashboard utama & Bento Grid
│   │       ├── chat_screen.dart        # Konsultasi AI RAG
│   │       ├── scanner_hub_screen.dart # Pemindai multimodal (Lab, Derma, Wound)
│   │       ├── radar_screen.dart       # Radar Faskes & Apotek BPOM
│   │       └── soap_rme_screen.dart    # Lembar RME SOAP & Preview Rujukan
│   └── main.dart
```

---

## 5. Dependensi Pustaka Pilihan (`pubspec.yaml`)

- `dio: ^5.4.0` — HTTP client tangguh untuk komunikasi ke FastAPI backend.
- `image_picker: ^1.1.2` — Akses kamera dan galeri foto smartphone.
- `file_picker: ^8.0.0` — Pemilih berkas PDF/Excel untuk LabScan.
- `geolocator: ^11.0.0` — Pengambil koordinat GPS presisi pasien untuk Radar Faskes.
- `url_launcher: ^6.2.5` — Membuka tautan Google Maps, panggilan darurat `tel:119`, dan e-farmasi resmi.
- `qr_flutter: ^4.1.0` — Render QR Code verifikasi RME di layar HP.
- `google_fonts: ^6.2.1` — Memuat font resmi Plus Jakarta Sans & Outfit.
- `flutter_animate: ^4.5.0` — Animasi mikro pegas iOS-grade yang sangat ringan dan mulus.

---

## 6. Verifikasi & Pengujian Kualitas

1. **Flutter Analyze Verification:** Memastikan seluruh kode Dart lolos analisis statis tanpa error dan tanpa warning (`flutter analyze`).
2. **Widget Tests:** Memastikan seluruh komponen kaca (`FrostedGlassCard`), navigasi dock, dan perender SOAP dapat dirender dengan sempurna di emulator/perangkat Android.
