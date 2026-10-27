# 📋 Rencana Implementasi: Aplikasi Mobile Flutter Android (iOS-Grade Glassmorphism & Clean Architecture Ponytail)

> **Fitur:** Flutter Android Client dengan High-End Visual Design, Double-Bezel Glassmorphism, Bouncing Spring Physics, dan Koneksi Terpadu 6 Endpoint Backend FastAPI  
> **Arsitektur:** Clean Architecture Flutter (Domain, Data, Presentation) & Ponytail Standard (Fat State Holders, Thin Visual Widgets)  
> **Kepatuhan Desain:** 100% Sesuai `docs/design/components.html` (Petroleum Navy `#082838`, Arctic Sky `#5EA8CF`, Frosted Glass)  
> **Branch Kerja:** `feature/flutter-mobile-client`  

---

## 1. Komponen & Struktur Modul Baru (`mobile/`)

```
mobile/
├── pubspec.yaml
├── lib/
│   ├── core/
│   │   ├── theme/
│   │   │   ├── app_colors.dart         # Master palet warna Navy-800, Sky-500, Glass tokens
│   │   │   ├── app_typography.dart     # Plus Jakarta Sans text styles
│   │   │   └── app_decorations.dart    # Double-bezel, Frosted Glass blur, dan soft shadow presets
│   │   ├── network/
│   │   │   ├── api_endpoints.dart      # URL routing lengkap ke 6 router FastAPI
│   │   │   └── api_client.dart         # Dio/HTTP client dengan interceptor & timeout
│   │   └── widgets/
│   │       ├── frosted_glass_card.dart # Double-Bezel Frosted Glass Card (Outer Shell + Inner Core)
│   │       ├── bento_tile.dart         # Asymmetrical Bento Grid item dengan haptic & micro-press
│   │       ├── button_in_button.dart   # Island CTA Button dengan trailing circular icon
│   │       ├── xai_comparison_slider.dart # Interactive Slider Perbandingan Raw vs Grad-CAM
│   │       └── floating_nav_dock.dart  # Floating Frosted Glass Bottom Dock
│   ├── data/
│   │   ├── models/                     # DTO models JSON serialization
│   │   └── repositories/               # Implementasi pemanggil API backend
│   ├── presentation/
│   │   ├── state/                      # Fat State Notifiers (Home, Chat, Scanner, Radar, SOAP)
│   │   └── screens/
│   │       ├── home_screen.dart        # Dashboard utama, Bento Grid, Banner Red-Flag
│   │       ├── chat_screen.dart        # Konsultasi AI RAG dengan Bubble Chat & Sitasi
│   │       ├── scanner_hub_screen.dart # Pemindai Kamera & Galeri (LabScan, DermaScan, WoundScan)
│   │       ├── radar_screen.dart       # Radar Faskes GPS & Link E-Farmasi BPOM
│   │       └── soap_rme_screen.dart    # Lembar RME SOAP & Preview Rujukan
│   └── main.dart                       # Entry point aplikasi Flutter
└── test/
    └── widget_test.dart                # Automated UI & Component tests
```

---

## 2. Rencana Tahapan Eksekusi (TDD: Red-Green-Refactor)

- [x] **Task 1: Buat Git Branch Isolasi (`feature/flutter-mobile-client`)**
- [x] **Task 2: Inisialisasi Proyek Flutter di `mobile/` & Konfigurasi `pubspec.yaml`**
  - Scaffold Flutter project `mobile/` dengan package `id.healty.mobile`.
  - Tambahkan dependensi: `dio`, `image_picker`, `file_picker`, `geolocator`, `url_launcher`, `qr_flutter`, `google_fonts`.
- [x] **Task 3: Core Design System & Master Glassmorphism Tokens**
  - Buat `lib/core/theme/app_colors.dart` (Petroleum Navy `#082838`, Arctic Sky `#5EA8CF`, BPOM colors).
  - Buat `lib/core/theme/app_typography.dart` (Plus Jakarta Sans).
  - Buat `lib/core/theme/app_decorations.dart` (Double-Bezel & Frosted Glass formulas).
- [x] **Task 4: High-End UI Components (Double-Bezel, Haptic & Spring Physics)**
  - Buat `lib/core/widgets/frosted_glass_card.dart`:
    - Outer shell: `padding: 4px`, `borderRadius: 28px`, border semi-transparan.
    - Inner core: `BackdropFilter(blur: 24)`, white fill 0.40, soft drop shadow.
  - Buat `lib/core/widgets/bento_tile.dart` (Micro-press animated scale `0.97` + `HapticFeedback.lightImpact()`).
  - Buat `lib/core/widgets/button_in_button.dart` (Island CTA pill + trailing circle arrow icon).
  - Buat `lib/core/widgets/xai_comparison_slider.dart` (Slider geser perbandingan visual Grad-CAM).
  - Buat `lib/core/widgets/floating_nav_dock.dart` (Floating glass bottom dock detached from bottom).
- [x] **Task 5: Core Network & API Client Terhubung ke Backend FastAPI**
  - Buat `lib/core/network/api_endpoints.dart` (Mengarahkan ke 6 router: `/triage`, `/lab`, `/skin`, `/wound`, `/radar`, `/soap`).
  - Buat `lib/core/network/api_client.dart` (Dio client dengan default baseUrl `http://10.0.2.2:8000/api/v1` dan `http://127.0.0.1:8000/api/v1`).
- [x] **Task 6: Data Models & Service Repositories**
  - Buat data models untuk Chat Triase, LabScan LOINC, DermaScan XAI, WoundScan First Aid, Radar Faskes, dan SOAP RME.
- [x] **Task 7: State Management (Fat State Notifiers)**
  - Buat `HealtyAppState` yang mengelola data navigasi, hasil scan kamera/galeri, chat history, faskes radar, dan preview SOAP.
- [x] **Task 8: Implementasi 5 Layar Utama Berstandar High-End Visual**
  - `home_screen.dart`: Hero greeting, Bento Grid 2-kolom, Red-Flag Triage Banner, Recent SOAP card.
  - `chat_screen.dart`: Glass chat bubbles, citation badges, red-flag instant dial 119.
  - `scanner_hub_screen.dart`: Segmented pill tab, tombol fisik Kamera & Galeri, XAI slider, tabel LOINC, checklist luka.
  - `radar_screen.dart`: GPS detection, daftar faskes terdekat berjarak km, tombol Google Maps & telepon, katalog BPOM.
  - `soap_rme_screen.dart`: Interactive preview modal S-O-A-P Permenkes No. 24/2022, QR Code, dan tombol cetak HTML/PDF.
- [x] **Task 9: Main Entry Point & Smooth iOS-Grade Routing**
  - Konfigurasi `main.dart` dengan `BouncingScrollPhysics`, `ThemeData` kustom, dan Cupertino page transitions.
- [x] **Task 10: Pengujian Otomatis & Analisis Statis Flutter**
  - Jalankan `flutter test` dan `flutter analyze` (Pastikan 0 error, 0 warning).
- [ ] **Task 11: Commit, Merge ke `main` & Update `PROGRESS.md`**
