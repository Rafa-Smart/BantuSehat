# 📋 Rencana Implementasi: Fitur 5 Radar Apotek & Faskes Terdekat BPOM / OpenStreetMap

> **Fitur:** Radar Faskes & Apotek Terdekat (Spatial Geolocation, Haversine, Overpass OSM, BPOM Drug Safety)  
> **Arsitektur:** Clean Architecture & Ponytail Architecture (Fat Use Cases, Thin Controller <40 baris, Pure Python Domain)  
> **Kepatuhan Medis & Regulasi:** UU Kesehatan RI No. 17/2023, PerBPOM No. 8/2021 (PSEF Daring), UU PDP No. 27/2022  
> **Branch Kerja:** `feature/pharmacy-faskes-radar`  

---

## 1. Komponen & Struktur Modul Baru

```
backend/app/
├── domain/
│   ├── entities/
│   │   └── facility.py                         # FacilityType, HealthcareFacility, PharmacyProductLink, RadarQueryResult
│   └── repositories/
│       └── base_facility_repository.py         # Interface abstraksi database & external gateway
├── application/
│   ├── dtos/
│   │   └── radar_dtos.py                       # RadarQueryInput, RadarFacilityOutput, GeocodeInput, GeocodeOutput
│   └── use_cases/
│       ├── find_nearby_facilities.py           # Fat Use Case: Hybrid Query + Haversine + BPOM Linker Guard
│       └── geocode_address.py                  # Geocoding Use Case (Nominatim Address -> Coords)
├── infrastructure/
│   ├── spatial/
│   │   ├── haversine_calculator.py             # Pure Python Haversine Distance & Duration Estimator
│   │   └── osm_overpass_gateway.py             # HTTP Gateway ke Overpass API OpenStreetMap (Live Real Search)
│   └── database/
│       └── supabase_facility_repository.py     # Query Supabase public.healthcare_facilities
└── presentation/
    ├── api/v1/schemas/
    │   └── radar_schemas.py                    # Pydantic v2 schemas untuk request/response
    └── api/v1/routers/
        └── radar_router.py                     # Thin Controller (<40 lines)
```

---

## 2. Rencana Tahapan Eksekusi (TDD: Red-Green-Refactor)

- [ ] **Task 1: Buat Git Branch Isolasi (`feature/pharmacy-faskes-radar`)**
- [ ] **Task 2: Migrasi & Seeding Database Supabase `public.healthcare_facilities`**
  - Buat tabel `public.healthcare_facilities` dengan tipe enum `facility_type`.
  - Buat script seeding `scripts/seed_healthcare_facilities.py` berisi daftar faskes utama di kota-kota Indonesia (RSCM, RSUD Soetomo, RS Hasan Sadikin, RSUP Wahidin, RSUP Sardjito, jaringan Apotek Kimia Farma, Apotek K-24, Century, Guardian) dengan koordinat GPS akurat.
- [ ] **Task 3: Domain Entities & Repository Interfaces**
  - Buat `app/domain/entities/facility.py` (Domain models, immutable dataclasses, zero framework dependencies).
  - Buat `app/domain/repositories/base_facility_repository.py` (Base interfaces untuk Supabase Repo dan OSM Gateway).
- [ ] **Task 4: Spatial Engine — Haversine Distance & Duration Estimator**
  - Buat `app/infrastructure/spatial/haversine_calculator.py` (Pure Python math, formula geodesic bola bumi, estimasi waktu jalan kaki & berkendara).
- [ ] **Task 5: Overpass OpenStreetMap Gateway (Live Real-Time Search)**
  - Buat `app/infrastructure/spatial/osm_overpass_gateway.py` yang mengirimkan query Overpass QL berpresisi tinggi (`node["amenity"~"pharmacy|hospital|clinic"](around:{radius},{lat},{lon})`).
  - Dilengkapi parsing detail (nama faskes, operator, status 24 jam `opening_hours=24/7`, telepon).
- [ ] **Task 6: Nominatim Geocoding Gateway (Manual City/Address to Coords)**
  - Implementasikan resolusi alamat teks menjadi `(latitude, longitude)` untuk pasien tanpa GPS.
- [ ] **Task 7: Supabase Facility Repository Implementation**
  - Buat `app/infrastructure/database/supabase_facility_repository.py` untuk query database faskes terverifikasi.
- [ ] **Task 8: Application DTOs & Fat Use Cases (`FindNearbyFacilitiesUseCase` & `GeocodeAddressUseCase`)**
  - Buat `app/application/dtos/radar_dtos.py`.
  - Buat `app/application/use_cases/find_nearby_facilities.py`:
    - Pencarian sungguhan (Hybrid: cari di database lokal + live Overpass OSM).
    - Deduplikasi berdasarkan nama dan jarak (<50 meter).
    - Urutkan dengan kalkulator Haversine.
    - Terapkan **BPOM Drug Guard**: Obat bebas diberikan deep-link resmi (K-24 / GoApotik), obat keras dikunci & diarahkan ke faskes terdekat dengan rute Google Maps.
  - Buat `app/application/use_cases/geocode_address.py`.
- [ ] **Task 9: Thin API Controller (`radar_router.py`) & Route Registration**
  - Buat `app/presentation/api/v1/schemas/radar_schemas.py`.
  - Buat `app/presentation/api/v1/routers/radar_router.py` (<40 baris).
  - Daftarkan router di `backend/app/main.py` dan inject dependencies di `backend/app/presentation/dependencies.py`.
- [ ] **Task 10: Pengujian Otomatis Menyeluruh (Comprehensive Test Suite)**
  - Tambahkan unit tests dan integration tests di `backend/tests/run_tests.py`:
    - Test Haversine distance accuracy.
    - Test OSM Gateway query builder & parser.
    - Test BPOM drug classification & deep-link security.
    - Test Geocoding address resolver.
    - Test live FastAPI ASGI endpoint `POST /api/v1/radar/nearby` and `GET /api/v1/radar/geocode`.
- [ ] **Task 11: Eksekusi Migrasi & Verifikasi Akhir**
  - Pastikan seluruh test (20+ tests) lulus 100%.
- [ ] **Task 12: Merge ke `main` & Dokumentasi di `PROGRESS.md`**
