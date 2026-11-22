# Plan 8: Layar Radar Faskes & Apotek BPOM Terdekat (/app/radar)

## Ringkasan Eksekutif & Tujuan
Mengimplementasikan layar **Radar Faskes & Apotek BPOM Terdekat (`/app/radar`)** pada subsistem Web HEALTY (MediCore AI) untuk kompetisi Traspac 2027 (Target Skor 95-98/100 Juara 1 Mutlak).
Layar ini menyediakan 2 tab kerja utama dengan paritas 1:1 visual & fungsional terhadap Flutter mobile client (`mobile/lib/presentation/screens/radar_screen.dart`):
1. **Radar Faskes (Fasilitas Kesehatan Terdekat)**:
   - Pencarian berbasis geolokasi koordinat (Latitude & Longitude) dengan radius fleksibel (5, 10, 25, 50 km).
   - Filter segmented fasilitas: Semua, Rumah Sakit, Puskesmas, Klinik, Apotek.
   - Deteksi fasilitas darurat dengan badge khusus (IGD 24 Jam), penanda jarak dinamis (< 1 km dalam meter, >= 1 km dalam desimal km).
   - Aksi cepat navigasi peta: Google Maps & OpenStreetMap directions, dan dialer darurat (`tel:...`).
   - Pencarian lokasi manual / geocoding kota atau alamat alternatif bila izin lokasi GPS ditolak pengguna.
2. **Direktori Obat Resmi BPOM**:
   - Pencarian instan/debounce obat terdaftar BPOM (nama generik, merk dagang, indikasi penyakit).
   - Filter klasifikasi golongan obat resmi Kemenkes/BPOM: Bebas (Hijau), Bebas Terbatas (Biru), Keras / Resep Dokter (Merah - K).
   - Badge validasi Nomor Izin Edar (NIE BPOM), tanggal verifikasi & kadaluarsa izin edar.
   - Peringatan regulasi resep dokter & tautan rujukan resmi PIONAS / e-Katalog.

---

## Arsitektur & Prinsip Desain
- **Framework**: Next.js 16 (App Router), React 19, TypeScript strict mode, Tailwind CSS v4.
- **Ponytail Architecture**: Zero external UI/map runtime component libraries.
- **Clean Architecture Layers**:
  - `domain/entities/radar.ts`: Entitas murni `RadarFacility`, `BpomMedicine`, `DrugClassification`, `GeocodedLocation`, `RadarNearbyResult`.
  - `domain/repositories/radar-repository.ts`: Kontrak repository `IRadarRepository`.
  - `domain/usecases/find-nearby-facilities.ts`: Fat use case pencarian fasilitas kesehatan dengan validasi koordinat dan radius.
  - `domain/usecases/search-bpom-medicines.ts`: Fat use case pencarian katalog obat BPOM dengan filter golongan dan sanitasi query.
  - `domain/usecases/geocode-address.ts`: Fat use case geocoding alamat atau nama kota manual.
  - `data/radar/`:
    - `radar-mappers.ts`: Parser respons data dengan validasi mutlak contract invariants dari backend.
    - `radar-client.ts`: Client HTTP berbasis `fetch` ke BFF endpoint (`POST /api/healty/radar/nearby`, `GET /api/healty/radar/geocode`, `GET /api/healty/pharmacy/search`).
    - `radar-repository-impl.ts`: Implementasi repository dengan penanganan error aman Bahasa Indonesia.
  - `presentation/radar/`:
    - Komponen modular: Header (`RadarHeader`), Tab Segmented (`RadarSegmentedControl`), Category Chips (`RadarCategoryChips`), Location Status Banner (`RadarLocationBanner`), Facility Card (`FacilityCard`), Emergency Callout (`EmergencyFacilityBanner`), Medicine Card (`MedicineCard`), Medicine Search Input & Filters (`MedicineSearchBar`), dan Master Screen (`RadarScreen`).
  - `app/app/radar/page.tsx`: Halaman Next.js App Router terintegrasi dalam `AppShell`.

---

## Rincian Tugas & Rencana Eksekusi

### Task 1: Domain Entities, Repositories & Use Cases
- Buat `web/src/domain/entities/radar.ts`:
  - `FacilityType`: `'hospital' | 'puskesmas' | 'clinic' | 'pharmacy' | 'all'`.
  - `DrugClassification`: `'bebas' | 'bebasTerbatas' | 'keras'`.
  - `RadarFacility`: `id`, `name`, `type`, `address`, `city?`, `latitude`, `longitude`, `distanceKm`, `isOpen24h?`, `hasEmergency?`, `phone?`, `googleMapsUrl?`, `emergencyPhoneUrl?`, `source?`.
  - `BpomMedicine`: `id?`, `genericName`, `brandNames`, `drugClass`, `indication`, `standardDosage`, `warnings?`, `canPurchaseOnline`, `onlineSearchQuery?`, `isPrescriptionRequired`, `bpomRegistrationNumber?`, `sourceUrl?`, `verifiedAt?`, `registrationExpiresAt?`.
  - `GeocodedLocation`: `latitude`, `longitude`, `displayName`.
  - `RadarNearbyResult`: `userLatitude`, `userLongitude`, `radiusKm`, `totalFound`, `facilities`, `emergencyFacility?`, `recommendedMedicines`, `dataWarnings`.
  - Helper functions: `formatDistanceKm(km: number): string`, `getFacilityTypeLabel(type: string): string`, `getDrugClassificationLabel(cls: DrugClassification): string`, `parseDrugClassification(val: string): DrugClassification`.
- Buat `web/src/domain/repositories/radar-repository.ts`:
  - Interface `IRadarRepository`.
- Buat `web/src/domain/usecases/find-nearby-facilities.ts`:
  - `FindNearbyFacilitiesUseCase`: validasi koordinat (-90 s/d 90, -180 s/d 180), radius (0.5 s/d 50 km).
- Buat `web/src/domain/usecases/search-bpom-medicines.ts`:
  - `SearchBpomMedicinesUseCase`: validasi query minimal 1 karakter, limit 1 s/d 50.
- Buat `web/src/domain/usecases/geocode-address.ts`:
  - `GeocodeAddressUseCase`: validasi string nama kota / alamat minimal 2 karakter.
- Buat tes unit:
  - `web/tests/unit/radar/radar-entities.test.ts`
  - `web/tests/unit/radar/radar-usecases.test.ts`
- Commit & push: `feat(radar): implement domain entities, repository contracts, and use cases`.

### Task 2: Data Layer — Strict Contract Mappers, Client & Repository
- Buat `web/src/data/radar/radar-mappers.ts`:
  - `parseRadarNearbyResponse`: memetakan fasilitas, emergency facility, recommended medicines, dan data warnings.
  - `parseGeocodeResponse`: memetakan lat, lng, displayName.
  - `parseMedicineSearchResponse`: memetakan obat-obatan BPOM terdaftar.
- Buat `web/src/data/radar/radar-client.ts`:
  - `RadarClient` interface & `DefaultRadarClient` memanggil `/api/healty/radar/nearby`, `/api/healty/radar/geocode`, `/api/healty/pharmacy/search`.
- Buat `web/src/data/radar/radar-repository-impl.ts`:
  - Implementasi `IRadarRepository` dengan pemetaan error ramah pengguna dalam Bahasa Indonesia.
- Buat tes unit & kontrak:
  - `web/tests/unit/radar/radar-mappers.test.ts`
  - `web/tests/contract/radar-contract.test.ts`
- Commit & push: `feat(radar): implement data mappers, client, and repository with contract validation`.

### Task 3: Presentational Components — Header, Segmented Control, Filter Chips & Location Banner
- Buat `web/src/presentation/radar/radar-header.tsx`: Judul `RADAR KESEHATAN`, `Fasilitas & Apotek Terdekat`, glyph `⌗`.
- Buat `web/src/presentation/radar/radar-segmented-control.tsx`: Tab toggle `Radar Faskes` vs `Direktori Obat BPOM`.
- Buat `web/src/presentation/radar/radar-category-chips.tsx`: Filter kategori faskes (Semua, Rumah Sakit, Puskesmas, Klinik, Apotek) dan radius (5 km, 10 km, 25 km, 50 km).
- Buat `web/src/presentation/radar/radar-location-banner.tsx`: Status GPS aktif / lokasi manual, tombol deteksi ulang koordinat / tombol buka dialog lokasi manual.
- Buat tes unit:
  - `web/tests/unit/radar/radar-header.test.tsx`
  - `web/tests/unit/radar/radar-category-chips.test.tsx`
- Commit & push: `feat(radar): implement radar header, segmented control, category chips, and location banner`.

### Task 4: Presentational Components — Facility Card & Emergency Callout
- Buat `web/src/presentation/radar/emergency-facility-banner.tsx`:
  - Banner mencolok untuk fasilitas gawat darurat terdekat (IGD 24 Jam), tombol hubungi nomor darurat, dan rute navigasi cepat.
- Buat `web/src/presentation/radar/facility-card.tsx`:
  - Kartu faskes: Nama, kategori badge (Rumah Sakit, Puskesmas, dll.), alamat lengkap, badge `Buka 24 Jam` / `IGD Siaga`, jarak format `X m` atau `X.X km`.
  - Tombol aksi: Telepon (`tel:...`) dan Petunjuk Arah (`https://maps.google.com/?q=...` / OpenStreetMap fallback).
- Buat tes unit:
  - `web/tests/unit/radar/facility-card.test.tsx`
- Commit & push: `feat(radar): implement facility card and emergency facility banner`.

### Task 5: Presentational Components — BPOM Medicine Directory & NIE Badges
- Buat `web/src/presentation/radar/medicine-search-bar.tsx`:
  - Input pencarian obat, filter golongan obat (Semua, Obat Bebas, Bebas Terbatas, Obat Keras).
- Buat `web/src/presentation/radar/medicine-card.tsx`:
  - Kartu obat: Nama generik, merk dagang, badge golongan obat berwarna, Nomor Izin Edar resmi (NIE BPOM), indikasi, dosis acuan, peringatan penggunaan, rujukan resmi PIONAS BPOM.
- Buat tes unit:
  - `web/tests/unit/radar/medicine-card.test.tsx`
- Commit & push: `feat(radar): implement BPOM medicine card and search directory components`.

### Task 6: Master Radar Screen & Route Integration (/app/radar)
- Buat `web/src/presentation/radar/radar-screen.tsx`:
  - Stateful master component: geolokasi browser dengan fallback Jakarta Pusat (Monas), manajemen state tab, pencarian faskes sekitar, pencarian geocoding manual, pencarian obat BPOM, skeleton loading & empty states.
- Buat `web/src/app/app/radar/page.tsx`:
  - Halaman App Router Next.js 16 dibungkus dalam `AppShell` (`currentPath="/app/radar"`).
- Buat tes unit:
  - `web/tests/unit/radar/radar-screen.test.tsx`
- Commit & push: `feat(radar): implement master RadarScreen and /app/radar route integration`.

### Task 7: Full Pipeline Verification & Remote Push
- Jalankan verifikasi lengkap:
  - `npm run verify` di direktori `web/` (`tokens:check`, `arch:check`, `lint`, `typecheck`, `test`).
  - `npm run build` di direktori `web/` (memastikan 24/24 static route ter-prerender tanpa error).
- Perbarui `docs/PROGRESS.md`.
- Merge `feature/web-radar-facilities` ke `main` dan push commit-by-commit ke `origin/main`.
