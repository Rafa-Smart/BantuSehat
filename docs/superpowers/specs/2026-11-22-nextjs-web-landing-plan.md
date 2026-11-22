# Rencana: HEALTY Web (Next.js) — Landing Page + Web App Responsif

**Tanggal:** 22 November 2026
**Status:** DIGANTIKAN oleh `2026-11-22-nextjs-web-master-plan.md`
**Jalur brainstorming:** Architectural
**Menggantikan:** `2026-11-21-web-app-landing-docker-plan.md` (basis Flutter Web dibatalkan; diganti Next.js)

---

## 1. Tujuan & Batasan

**Tujuan hari ini:** membangun **situs web HEALTY** yang terdiri dari:
1. **Landing page** bergaya situs produk pada umumnya: menjelaskan apa itu HEALTY, fitur, **cara menggunakan**, keamanan/regulasi, FAQ, dan tombol *Buka Aplikasi Web* / *Unduh APK*.
2. **Web App** (fully responsive). Di layar HP tampil **1:1 dengan aplikasi mobile**; di tablet/desktop memakai layout yang lebih lebar.

**Batasan (sesuai arahan Rafa):**
- Backend **tetap memakai Hugging Face** (`https://rafa-smart-ai-healty-backend.hf.space/api/v1`). Tidak ada backend baru, tidak ada perubahan endpoint.
- **Domain belum ada** → dikerjakan tanpa domain; semua URL lewat env var.
- **Fitur tambahan ditunda** (Portal Dokter, QR-RME Handshake, alarm/reminder native, widget, SOS tile).
- Arsitektur web **meniru backend & mobile**: Clean Architecture + Ponytail.

## 2. Fakta Repo yang Mempengaruhi Desain

| Temuan | Implikasi |
| :--- | :--- |
| Mobile memakai Clean Architecture: `domain/{entities,repositories,usecases}`, `data/{datasources,mappers,models,repositories}`, `presentation/{screens,state,widgets}`, `core/{network,theme,widgets}`. | Web memakai **peta folder yang sama** (§4). |
| Kontrak API lengkap ada di `api_endpoints.dart`: `triage/chat`, `triage/evaluate`, `lab/scan-text`, `lab/upload-doc`, `skin/analyze`, `wound/analyze`, `radar/nearby`, `radar/geocode`, `pharmacy/search`, `soap/preview`, `soap/export`, `privacy/consent`, `privacy/consent/withdraw`, `auth/me`. | Web mengonsumsi kontrak yang sama; tipe TS dicerminkan dari `backend/.../schemas` & model Dart. |
| Auth = **Supabase REST** langsung (tanpa SDK) + bearer token ke backend (`patient_security.py`). Backend mewajibkan **consent** (`require_patient_consent`) dan rate limit. | Web mengulang alur: login → consent → pakai fitur. Tanpa SDK Supabase (Ponytail). |
| `CORS_ORIGINS` backend hanya `localhost:3000/5173`. | Diselesaikan lewat **BFF proxy** di Next (§5), tanpa mengubah HF. |
| Token warna & font ada di `app_colors.dart` (navy/sky, triage hijau/kuning/merah, BPOM), font Outfit & Fira Sans (file `.ttf` ada di `mobile/assets/fonts`). | Dipindah ke Tailwind v4 `@theme` + `next/font/local` → tampilan 1:1. |
| `docker` & `docker-compose`, `node` tersedia. | Docker Compose dibuat untuk web. |

## 3. Teknologi (disiplin Ponytail)

- **Next.js (App Router) + React 19 + TypeScript strict + Tailwind v4**, Server Components secara default; `'use client'` hanya pada leaf interaktif (chat, upload, form).
- **Tanpa library yang bisa diganti TS native:** `fetch` bawaan (bukan axios), `crypto.randomUUID`, `Intl` untuk tanggal/angka, validasi input manual (bukan zod), state via React Context + `useReducer` (bukan Redux/Zustand/React Query), renderer markdown klinis kecil buatan sendiri (mirror `clinical_markdown_text.dart`), kompresi gambar dengan Canvas API.
- **Dev dependency saja:** Vitest (unit use case/mapper), Playwright (smoke test per breakpoint), ESLint.
- **Peta Radar:** tahap awal = daftar faskes + tombol "Buka di Peta" (link OSM/Google Maps). Library peta (Leaflet) hanya jika Rafa menyetujui sebagai pengecualian.

## 4. Arsitektur Folder (cermin mobile & backend)

```
web/
├── src/
│   ├── domain/                       # TS murni, tanpa import React/Next/fetch
│   │   ├── entities/                 # ChatMessage, LabReport, SkinResult, WoundResult, Facility, SoapRecord, PatientConsent, Medicine
│   │   ├── repositories/             # interface: IAuthRepository, IChatRepository, ILabRepository, ISkinRepository, IWoundRepository, IRadarRepository, ISoapRepository, IConsentRepository
│   │   └── usecases/                 # FAT use cases: ConductClinicalChat, AnalyzeLabDocument, AnalyzeSkinLesion, AnalyzeWound, FindNearbyFacilities, GenerateSoapRme, ExportSoapRecord, AcceptPrivacyNotice, SearchMedicines
│   ├── data/
│   │   ├── datasources/              # HealtyApiDatasource (satu-satunya tempat fetch ke /api/healty/*)
│   │   ├── models/                   # DTO persis bentuk JSON backend
│   │   ├── mappers/                  # DTO -> entity (mis. clinical_citation_mapper)
│   │   ├── repositories/             # implementasi interface domain
│   │   └── auth/                     # SupabaseAuthRepository (REST) + session cookie
│   ├── presentation/
│   │   ├── components/               # ui/ (GlassCard, ButtonInButton, BentoTile, TriageBadge), layout/ (AppShell, FloatingDock, Sidebar), feature/
│   │   └── state/                    # HealtyAppProvider (Context+useReducer), hooks per fitur
│   ├── core/
│   │   ├── config/                   # env tervalidasi (HEALTY_API_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
│   │   ├── network/                  # api-endpoints.ts (mirror api_endpoints.dart), http-client.ts, errors.ts
│   │   └── responsive/               # breakpoints
│   └── app/                          # ROUTE TIPIS (<40 baris/handler): hanya merakit komponen
│       ├── (marketing)/              # landing: /, /panduan, /privasi, /disclaimer-medis
│       ├── (auth)/masuk, /daftar, /lupa-sandi
│       ├── (app)/app/                # /app, /app/chat, /app/pindai, /app/radar, /app/rme, /app/pengaturan
│       └── api/healty/[...path]/route.ts   # BFF proxy tipis -> HF
├── public/                           # logo, mockup, OG image, favicon, (APK link via env)
├── tests/                            # unit (vitest) & e2e (playwright)
├── Dockerfile                        # multi-stage, output: standalone
└── .env.example
docker-compose.yml                    # di root repo
```

**Aturan dependensi (satu arah):** `app → presentation → domain ← data`. `domain` tidak mengenal Next/React/fetch. Page = controller tipis; logika bisnis (validasi pesan, penentuan urgensi, mapping hasil, aturan consent) hidup di **use case gemuk** di `domain/usecases`, persis pola `backend/app/application/use_cases` & `mobile/lib/domain/usecases`.

## 5. Integrasi Backend HF & Autentikasi

**BFF proxy** `app/api/healty/[...path]/route.ts`: browser memanggil same-origin `/api/healty/...`, server Next meneruskan ke HF dan menyisipkan `Authorization: Bearer`.
- **Menghilangkan masalah CORS** tanpa menyentuh HF.
- Sesi login disimpan sebagai **cookie `httpOnly; Secure; SameSite=Lax`** (token tidak terbaca JavaScript → aman dari XSS), sesuai kriteria *Keamanan Session*.
- Hanya meneruskan **allow-list path** (`triage/*`, `lab/*`, `skin/*`, `wound/*`, `radar/*`, `pharmacy/*`, `soap/*`, `privacy/*`, `auth/me`) dan membatasi ukuran body; proxy tidak membaca isi data medis dan tidak mencatatnya ke log (UU PDP).
- Login/refresh ke Supabase REST dilakukan di server (route handler `/api/auth/*`), bukan dari browser.
- Catatan: pada hosting serverless (mis. Vercel) body request dibatasi ±4,5 MB → gambar dikompres di klien (Canvas) sebelum upload. Pada Docker/Node tidak ada batas ini.
- **Cold start HF Space:** loading state yang jelas + ping `/health` saat landing dibuka untuk "membangunkan" backend.

## 6. Desain Responsif Web App

| Lebar | Layout |
| :--- | :--- |
| `< 640px` | **Replika 1:1 mobile**: kanvas gradient, kartu glass, **floating dock** bawah, satu kolom, tipografi & jarak sama dengan Flutter. |
| `640–1023px` | Konten di tengah maks ±720px, dock tetap, grid 2 kolom bila cocok. |
| `≥ 1024px` | **Sidebar kiri** menggantikan dock, konten maks ±1200px, Home/Scanner grid 2–3 kolom, Chat & RME dengan panel samping. |

Prinsip: komponen UI dibuat dari **desain mobile dulu**, lalu diperlebar (mobile-first Tailwind). Referensi visual 1:1 = layar Flutter yang ada (`home_screen`, `chat_screen`, `scanner_hub_screen`, `radar_screen`, `soap_rme_screen`, `login_screen`, `privacy_consent_screen`).

## 7. Spesifikasi Landing Page

Tujuan: pengunjung (juri/pasien) paham **apa, kenapa, dan cara pakainya** dalam <1 menit.

| Bagian | Isi |
| :--- | :--- |
| **Navbar** | Logo, Fitur, Cara Pakai, Keamanan, FAQ, tombol **Buka Aplikasi**. Hamburger di mobile. |
| **Hero** | Headline + sub-headline, CTA ganda (*Buka Aplikasi Web*, *Unduh APK*), mockup aplikasi. |
| **Masalah → Solusi** | Singkat: kenapa triase & rekam medis mandiri penting. |
| **Fitur (bento grid)** | Chat Triase Klinis, LabScan, DermaScan, WoundScan, Radar Faskes/Apotek, RME/SOAP — masing-masing ikon + 1 kalimat. |
| **Cara Menggunakan (3–4 langkah)** | Daftar/masuk → setujui privasi → pilih fitur → baca hasil & ke faskes. |
| **Halaman `/panduan`** | Tutorial per fitur, langkah bernomor + tangkapan layar, tips foto yang baik, arti warna triase (hijau/kuning/merah), kapan harus ke IGD. |
| **Keamanan & Regulasi** | Permenkes 24/2022, UU PDP 27/2022, KMK 1186/2022, Fornas BPOM; penegasan **CDSS, bukan pengganti dokter**. |
| **FAQ** | Akordeon (HTML `<details>`, tanpa library). |
| **Footer** | Tautan, disclaimer medis, privasi, kontak. |

Teknis: Server Components (HTML statis, cepat), metadata SEO + Open Graph, `sitemap.xml`, `robots.txt`, gambar `next/image`, aksesibilitas (kontras, fokus, landmark, `prefers-reduced-motion`). Target Lighthouse ≥ 90 (Performance & Accessibility).

## 8. Cakupan Web App (v1)

**Termasuk:** masuk/daftar/reset sandi, persetujuan privasi (consent/withdraw), Home, Chat Triase (dengan sitasi), Scanner Hub (LabScan, DermaScan, WoundScan), Radar Faskes & Apotek (input alamat/izin lokasi browser), RME/SOAP (pratinjau + ekspor), pengaturan & hapus akun, tombol SOS sederhana (`tel:119`).

**Ditunda:** reminder/alarm/adherence, widget & Quick Tile (khusus Android), Portal Dokter & QR-RME Handshake, peta interaktif (opsional), PWA/offline.

## 9. Docker Compose

```
docker-compose.yml
web/Dockerfile         # stage deps -> build (output: standalone) -> runner node:alpine, user non-root
.dockerignore
.env.example           # HEALTY_API_URL (default HF), SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, WEB_PORT, APK_URL
```
- `docker compose up --build` → buka `http://localhost:3000`.
- Service `web` dengan healthcheck, `restart: unless-stopped`, secret hanya via env (tidak di-bake ke image).
- Profil opsional `local-api` (backend lokal) **tidak dibuat sekarang**, karena backend memakai HF.

## 10. Fase Pekerjaan

| Fase | Isi | Verifikasi |
| :--- | :--- | :--- |
| **0. Fondasi** | Scaffold `web/`, Tailwind `@theme` dari `app_colors.dart`, font lokal, struktur folder §4, env, ESLint/TS strict. | `npm run build` & lint bersih. |
| **1. Core & Data** | `api-endpoints.ts`, `http-client`, tipe/DTO/mapper, BFF proxy + allow-list, auth Supabase REST + cookie httpOnly. | Unit test mapper/http-client; uji proxy lawan HF (`/health`). |
| **2. Domain** | Entity, interface repository, use case gemuk + unit test. | Vitest hijau. |
| **3. UI kit & Shell** | GlassCard, ButtonInButton, BentoTile, TriageBadge, FloatingDock ↔ Sidebar, state provider. | Cek visual 390/768/1280. |
| **4. Landing page** | Semua section §7 + `/panduan`, `/privasi`, `/disclaimer-medis`, SEO. | Lighthouse ≥ 90, cek 3 lebar. |
| **5. Auth & consent** | Masuk/daftar/reset, layar consent, route guard (middleware). | E2E: login → consent → home. |
| **6. Fitur app** | Chat → Scanner Hub (Lab, Derma, Wound) → Radar → RME/SOAP → Pengaturan. Satu fitur per iterasi, 1:1 dengan mobile. | E2E smoke per fitur melawan HF. |
| **7. Docker & dokumentasi** | Dockerfile, compose, README (cara jalan + struktur), update `docs/PROGRESS.md`. | `docker compose up` dari nol; curl `/` dan `/api/healty/health`. |

Tiap fase: lint + type-check + test hijau sebelum lanjut. **Checklist Ponytail** dijalankan di akhir tiap fase (library tak perlu? handler <40 baris? query/logic hanya di use case? batas server/client benar?).

## 11. Risiko & Mitigasi

| Risiko | Mitigasi |
| :--- | :--- |
| Cold start HF Space terlihat seperti web rusak | Skeleton/loading informatif, ping `/health` dari landing, pesan error ramah. |
| Alur Supabase (refresh token, recovery, Google Sign-In) rumit di web | v1: email+password & reset sandi; Google Sign-In ditunda. |
| Batas body hosting serverless | Kompres gambar di klien; Docker/Node untuk demo. |
| Rate limit/consent backend menolak request | Tangani 401/403/429/503 di `errors.ts` dengan pesan Indonesia yang sama seperti mobile. |
| Drift UI web vs mobile | Token desain satu sumber (`app_colors.dart` → `@theme`), review visual berdampingan. |
| Menambah npm package tanpa perlu | Review Ponytail tiap fase; daftar dependency dijaga minimal. |

## 12. Pertanyaan Terbuka
1. **Cakupan §8** sudah sesuai? (khususnya: reminder/alarm & Google Sign-In ditunda.)
2. **Auth/BFF:** setuju memakai BFF proxy + cookie httpOnly (rekomendasi), atau browser langsung ke HF (butuh `CORS_ORIGINS` HF diubah)?
3. **Peta Radar:** cukup daftar + tombol "Buka di Peta", atau izinkan Leaflet sebagai pengecualian Ponytail?
4. **Bahasa:** hanya Indonesia, atau perlu Inggris juga?
