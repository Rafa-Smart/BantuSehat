# Spesifikasi Desain: Fitur 5 — Radar Apotek & Faskes Terdekat BPOM / OpenStreetMap (Location-Aware Medical & Pharmacy Engine)

**Tanggal:** 27 Oktober 2026  
**Status:** In Review (Awaiting User Sign-off)  
**Standar Arsitektur:** Clean Architecture & Ponytail Architecture (Fat Use Cases, Thin Controllers <40 baris, Pure Python Domain)  
**Kepatuhan Regulasi:** UU Kesehatan RI No. 17/2023, PerBPOM No. 8/2021 tentang Pengawasan Obat & Makanan Daring (PSEF), dan UU PDP No. 27/2022  
**Platform Target:** Backend FastAPI, Web Browser Geolocation, & Mobile Client (Flutter / Android `ACCESS_FINE_LOCATION`)  

---

## 1. Ringkasan Eksekutif & Nilai Tambah

**Radar Apotek & Faskes Terdekat** adalah mesin geospasial cerdas yang menutup siklus (*closing the loop*) dari seluruh fitur diagnostik Healty (Chatbot Klinis Red-Flag, LabScan LOINC, DermaScan XAI, dan WoundScan).

Ketika sistem mendeteksi kondisi pasien (misal: luka bakar butuh salep perak sulfadiazin, atau lesi kulit berisiko tinggi butuh dokter spesialis Sp.DVE), sistem secara otomatis mengolah koordinat GPS pasien (`latitude`, `longitude`) untuk memetakan fasilitas kesehatan terdekat (RS IGD 24 Jam, Puskesmas, Klinik) dan Apotek resmi berizin BPOM, lengkap dengan estimasi jarak, rute navigasi instan (*Google Maps zero-cost schema*), nomor darurat 119, dan deep-link pembelian obat bebas ke e-farmasi resmi terakreditasi (K-24 Klik, GoApotik).

---

## 2. Alur Pengambilan Lokasi & Dukungan Multi-Platform (Web & Flutter/Android)

### A. Strategi Deteksi Lokasi Pasien
1. **Otomatis Melalui GPS (Primary - Lat/Lon):**
   - **Web:** Menggunakan Browser Geolocation API `navigator.geolocation.getCurrentPosition()`.
   - **Android / Flutter:** Menggunakan izin `ACCESS_FINE_LOCATION` dan `ACCESS_COARSE_LOCATION` melalui plugin geolocator.
   - Dikirim ke backend sebagai query/body: `lat: float`, `lon: float`, `radius_km: float = 5.0`.
2. **Pencarian Manual Alamat / Kota (Fallback jika GPS Dimatikan):**
   - Jika pasien menolak izin GPS atau berada di perangkat tanpa sensor GPS, disediakan input teks pencarian alamat/kota (misal: *"Kebayoran Baru, Jakarta Selatan"* atau *"Gubeng, Surabaya"*).
   - Backend menggunakan OpenStreetMap Nominatim Geocoder untuk mengonversi alamat menjadi koordinat `(lat, lon)` secara otomatis.

---

## 3. Strategi Data Hybrid: Supabase Spatial + Overpass OSM Live

Sistem mengadopsi pola **Hybrid Architecture**:
```
                        [ Request: lat, lon, radius_km, urgency ]
                                            │
                                            ▼
                       ┌─────────────────────────────────────────┐
                       │  FindNearbyFacilitiesUseCase            │
                       └────────────────────┬────────────────────┘
                                            │
               ┌────────────────────────────┴───────────────────────────┐
               ▼                                                        ▼
┌───────────────────────────────┐                       ┌───────────────────────────────┐
│  Tier 1: Supabase DB Lokal    │                       │  Tier 2: Overpass OSM Live    │
│  (Faskes Terverifikasi BPOM,  │                       │  (Pencarian Real-Time OSM     │
│   RS Rujukan Kemenkes,        │                       │   `amenity=pharmacy|hospital| │
│   Apotek K-24 / Kimia Farma)  │                       │   clinic` di seluruh dunia)   │
└──────────────┬────────────────┘                       └───────────────┬───────────────┘
               │                                                        │
               └────────────────────────────┬───────────────────────────┘
                                            │ Gabungkan & Dedup via Koordinat
                                            ▼
                       ┌─────────────────────────────────────────┐
                       │  Pure Python Haversine Spatial Sorting  │
                       │  - Hitung jarak presisi (km/meter)      │
                       │  - Estimasi waktu tempuh (menit)        │
                       │  - Urutkan dari yang terdekat           │
                       └────────────────────┬────────────────────┘
                                            │
                                            ▼
                       [ Output DTO: Sorted Facilities & Pharmacies ]
```

1. **Tier 1 (Internal Verified DB - Supabase `public.healthcare_facilities`):**
   - Menyimpan faskes terakreditasi Kemenkes, RS Rujukan Kanker, IGD 24 Jam, Puskesmas, dan jaringan apotek resmi (Kimia Farma, K-24, Century, Guardian) dengan data nomor telepon resmi, status 24 jam, dan ID faskes.
   - Sangat cepat (<15 ms), hemat bandwidth, dan offline-tolerant.
2. **Tier 2 (Fallback & Dynamic Overpass API OpenStreetMap):**
   - Endpoint: `https://overpass-api.de/api/interpreter`.
   - Mengambil node & way dengan tag `amenity in (pharmacy, hospital, clinic)`.
   - Memastikan faskes di pelosok atau daerah baru yang belum terindeks di database lokal tetap terlacak secara real-time dan 100% bebas biaya API.
3. **Haversine Distance Calculator (Pure Python):**
   - Menghitung jarak geodesic rumus trigonometri bola bumi tanpa ketergantungan library berat:
     $$d = 2r \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta \phi}{2}\right) + \cos(\phi_1)\cos(\phi_2)\sin^2\left(\frac{\Delta \lambda}{2}\right)}\right)$$
   - Menghasilkan jarak presisi dalam kilometer/meter dan estimasi waktu berkendara (asumsi kecepatan rata-rata perkotaan 25–40 km/jam).

---

## 4. Keamanan Regulasi Obat BPOM & Deep-Link E-Farmasi

Sistem mematuhi secara ketat **Peraturan BPOM No. 8 Tahun 2021**:

| Golongan Obat BPOM | Contoh Obat | Status Pembelian Online | Aksi Radar Healty |
| :--- | :--- | :--- | :--- |
| **Bebas (Lingkaran Hijau)** | Parasetamol, Oralit, Povidone Iodine, Antasida | **Boleh Online (PSEF)** | Menyediakan tautan langsung (*deep-link*) ke e-farmasi resmi: K24Klik & GoApotik |
| **Bebas Terbatas (Lingkaran Biru)** | Cetirizine tablet, Salep Miconazole, Dextromethorphan | **Boleh Online (PSEF Terdaftar)** | Menyediakan *deep-link* disertai *box peringatan P.No 1-6* resmi BPOM |
| **Keras (Lingkaran Merah Huruf K)** | Antibiotik (Amoxicillin, Ciprofloxacin), Salep Perak Sulfadiazin (SSD), Antihipertensi, ATS | **DILARANG BELI BEBAS ONLINE** | **KUNCI PEMBELIAN ONLINE**. Menampilkan label tegas: *"Wajib Resep Dokter"*, menonaktifkan link beli bebas, dan mengarahkan rute navigasi ke faskes terdekat |

### Format Deep-Link E-Farmasi Resmi:
- **K-24 Klik:** `https://www.k24klik.com/cari/{query_nama_obat}`
- **GoApotik:** `https://www.goapotik.com/cari?query={query_nama_obat}`
- **Rute Google Maps Gratis:** `https://www.google.com/maps/dir/?api=1&destination={lat},{lon}`

---

## 5. Skema Database Supabase Baru (`public.healthcare_facilities`)

```sql
create type facility_type as enum ('hospital', 'clinic', 'puskesmas', 'pharmacy');

create table if not exists public.healthcare_facilities (
  id uuid default gen_random_uuid() primary key,
  name text not null,                    -- contoh: "RSUP Dr. Cipto Mangunkusumo", "Apotek Kimia Farma Salemba"
  type facility_type not null,
  is_24_hours boolean default false,
  has_emergency_room boolean default false, -- IGD 24 Jam
  phone_number text,                     -- contoh: "021-1500115"
  address text not null,
  latitude double precision not null,
  longitude double precision not null,
  verified_bpom boolean default true,    -- Penanda apotek resmi berizin SIA / SIPA
  source text default 'kemenkes_verified',
  created_at timestamptz default now()
);

-- Indeks spasial koordinat untuk filtering cepat (B-Tree composite lat-lon)
create index if not exists idx_healthcare_facilities_coords
  on public.healthcare_facilities (latitude, longitude);
```

---

## 6. Arsitektur Komponen Perangkat Lunak (Clean & Ponytail Architecture)

```
backend/app/
├── domain/
│   ├── entities/
│   │   └── facility.py                         # FacilityType, HealthcareFacility, PharmacyProductLink
│   └── repositories/
│       └── base_facility_repository.py         # Interface abstraksi query faskes & geocoding
├── application/
│   ├── dtos/
│   │   └── radar_dtos.py                       # RadarQueryInput, RadarFacilityOutput, GeocodeInput
│   └── use_cases/
│       ├── find_nearby_facilities.py           # Fat Use Case: Hybrid Query + Haversine + BPOM Linker
│       └── geocode_address.py                  # Geocoding Use Case (Nominatim Address -> Coords)
├── infrastructure/
│   ├── spatial/
│   │   ├── haversine_calculator.py             # Pure Python Haversine Distance & Duration Estimator
│   │   └── osm_overpass_gateway.py             # HTTP Gateway ke Overpass API OpenStreetMap
│   └── database/
│       └── supabase_facility_repository.py     # Query Supabase public.healthcare_facilities
└── presentation/
    ├── api/v1/schemas/
    │   └── radar_schemas.py                    # Pydantic v2 schemas untuk request/response
    └── api/v1/routers/
        └── radar_router.py                     # Thin Controller (<40 lines)
```

### Thin Controller Contract (`radar_router.py` < 40 baris):
- `POST /api/v1/radar/nearby`: Menerima lat, lon, radius, filter tipe (hospital/puskesmas/pharmacy), dan daftar rekomendasi obat.
- `GET /api/v1/radar/geocode`: Menerima query teks nama kota/alamat dan mengembalikan lat/lon.

---

## 7. Verifikasi & Pengujian Otomatis

Rencana pengujian terotomasi (`backend/tests/run_tests.py`):
1. **Unit Test Haversine:** Menghitung jarak Monas ke RSCM (harus presisi ~2.5 km).
2. **Unit Test BPOM Drug Guard:** Memastikan obat keras (Amoxicillin/Antibiotik) ditandai `is_prescription_required=True` dan link beli dinonaktifkan / dialihkan ke faskes.
3. **Unit Test Hybrid Fallback:** Memastikan sistem tetap mengembalikan faskes saat Overpass timeout (mengandalkan Supabase internal).
4. **Integration Test ASGI Endpoint:** Memverifikasi response payload `POST /api/v1/radar/nearby` berstatus HTTP 200 dengan format JSON yang valid.
