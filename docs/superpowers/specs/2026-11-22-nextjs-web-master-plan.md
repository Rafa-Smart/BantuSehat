# HEALTY Web (Next.js) — Master Plan

**Tanggal:** 22 November 2026
**Status:** DISETUJUI v3.1 (22 Nov 2026) — Leaflet disetujui, Google Sign-In ditunda. Implementasi dimulai lewat rencana tugas di `docs/superpowers/plans/`.
**Menggantikan:** `2026-11-22-nextjs-web-landing-plan.md` (v2, cakupan lebih sempit)
**Cara membaca:** §1 keputusan final → §2 cakupan → §3 arsitektur → §4 paritas desain → §5 dokumen/MarkItDown → §6 matriks fitur → §7 fase kerja (checklist) → §8 risiko → §9 hal yang butuh persetujuan.

---

## 1. Keputusan Final (dari Rafa)

| # | Keputusan |
| :- | :--- |
| 1 | Web memakai **Next.js** (App Router, React 19, TypeScript strict, Tailwind v4). |
| 2 | Arsitektur web **meniru backend & mobile**: Clean Architecture + **Ponytail** (tanpa library yang bisa diganti TS native, fat use case, thin route, batas server/client rapi). |
| 3 | Backend **tetap di Hugging Face** (`https://rafa-smart-ai-healty-backend.hf.space/api/v1`). Tidak ada backend baru. |
| 4 | **Bahasa Indonesia saja.** |
| 5 | Upload dokumen memakai **MarkItDown** (lihat §5). |
| 6 | **Semua fitur mobile wajib ada** di web (termasuk pengingat, SOS, adherence, peta). **Pengecualian: Google Sign-In ditunda**; login memakai **email + kata sandi** dulu. |
| 7 | **Desain 100% sama dengan mobile** (lihat §4 — cara membuktikannya). |
| 8 | Domain belum ada → semua URL lewat env var. |
| 9 | Selain Web App, dibuat **landing page** lengkap dengan panduan cara pakai. |
| 10 | Disiapkan **Docker Compose**. |
| 11 | Portal Dokter & QR-RME Handshake **bukan** bagian proyek ini (sub-proyek terpisah nanti). |
| 12 | **Leaflet disetujui** sebagai satu-satunya pengecualian Ponytail untuk peta Radar. |
| 13 | **Google Sign-In ditunda** (tidak perlu konfigurasi Redirect URL Supabase sekarang). |

## 2. Hasil Analisis Repo (dasar semua keputusan)

| Temuan | Dampak |
| :--- | :--- |
| Mobile punya 10 layar: `login`, `password_reset`, `privacy_consent`, `home`, `chat` (1.922 baris), `scanner_hub` (2.317), `radar` (1.881), `soap_rme` (1.209, label dock "Catatan"), `reminder` (2.044), `emergency_sos` (1.219). `home_clone_screen` tidak dirujuk `main.dart` (dikonfirmasi di Fase 0). | Total ±15 ribu baris UI yang harus direplikasi → dikerjakan per layar, bukan sekaligus. |
| Dock mobile: 5 item **Beranda, Chat, Pindai, Radar, Catatan**; mode 2 baris bila skala teks ≥ 1.2 atau lebar < 300; mode kontras tinggi. Widget inti: `FrostedGlassCard`, `ButtonInButton`, `BentoTile`, `GlassBackdrop`, `GlassSegmentedControl`, `FloatingNavDock`, `FocusOverlayComparisonSlider`. | Dibuat padanan React 1:1, termasuk perilaku aksesibilitasnya. |
| Token desain: `app_colors.dart` (60 baris), `app_typography.dart` (118), `app_decorations.dart` (84: double-bezel, glass inner/dense, eyebrow pill, floating dock). Font: **Outfit** & **Healty Sans (Fira Sans)** — berkas `.ttf` sudah ada. | Dipindah otomatis ke CSS (§4.1). |
| **MarkItDown sudah terpasang di backend HF**: `markitdown` ada di `backend/requirements.txt` & `deploy/huggingface/requirements.txt`; `document_extractor.py` memanggil CLI-nya untuk PDF/DOCX/XLSX; gambar PNG/JPG memakai Tesseract (`ind+eng`, `packages.txt`). Batas: 10 MB per berkas, body 11 MB, validasi magic-bytes, batas isi ZIP Office. | Web tidak perlu menjalankan MarkItDown sendiri (Python) — cukup mengunggah ke endpoint yang sudah ada (§5). |
| Auth = **Supabase REST** (tanpa SDK) → bearer token ke backend; backend mewajibkan **consent** & rate limit; refresh token single-flight (`_refreshing`). | Web mengulang alur persis (di server Next, bukan di browser). |
| `CORS_ORIGINS` backend hanya `localhost:3000/5173`. | Diatasi BFF proxy (§3.3) tanpa menyentuh HF. |
| Mobile memakai `speech_to_text` + `flutter_tts` (chat), `flutter_map` (radar), Google Sign-In, alarm native, widget Android, Quick Tile SOS. | Padanan web di §6. |
| Ada 25 berkas test Flutter (contract/race/security). Mis. `lab_repository_contract_test`, `soap_response_contract_test`, `url_security_policy_test`, `radar_request_race_test`. | Test setara dibuat di web (§7, tiap slice fitur). |
| Tersedia: `node` v26, `npm` 12, `docker`, `docker-compose`, `flutter`. | Semua bisa dijalankan lokal. |

## 3. Arsitektur

### 3.1 Struktur folder (cermin mobile `domain/data/presentation/core`)

```
web/
├── src/
│   ├── domain/                         # TS murni — dilarang import react/next/fetch/data/presentation
│   │   ├── entities/                   # chat, lab, skin, wound, facility, soap, medicine, reminder, adherence, consent, ice-profile, citation
│   │   ├── repositories/               # IAuthRepository, IChatRepository, ILabRepository, ISkinRepository, IWoundRepository,
│   │   │                               # IRadarRepository, IMedicineRepository, ISoapRepository, IReminderRepository,
│   │   │                               # IConsentRepository, IAccountRepository
│   │   └── usecases/                   # FAT: conduct-clinical-chat, analyze-lab-document, analyze-skin-lesion, analyze-wound,
│   │                                   # find-nearby-facilities, search-medicines, generate-soap-rme, export-soap-record,
│   │                                   # accept-patient-privacy-notice, delete-my-account, sync-reminders,
│   │                                   # schedule-medication-reminder, schedule-wound-care-reminder, record-adherence,
│   │                                   # get-active-reminders, get-adherence-logs, calculate-adherence-analytics
│   ├── data/
│   │   ├── datasources/                # medical-remote (satu-satunya pemanggil /api/healty/*), local-reminder, local-emergency
│   │   ├── models/                     # DTO = bentuk JSON backend
│   │   ├── mappers/                    # DTO→entity, validasi KETAT seperti parseLabScanResponse, clinical-citation, trusted-medicine
│   │   ├── repositories/               # implementasi interface domain
│   │   └── auth/                       # supabase-auth (REST, server-side) + session cookie
│   ├── presentation/
│   │   ├── components/
│   │   │   ├── ui/                     # FrostedGlassCard, ButtonInButton, BentoTile, GlassBackdrop, GlassSegmentedControl,
│   │   │   │                           # FloatingNavDock, FocusOverlayComparisonSlider, EmptyStateCard, TabStateBuilder, ClinicalMarkdownText
│   │   │   ├── layout/                 # AppShell, SideNav (≥1024px), PageTransition
│   │   │   └── features/               # chat/, scan/, radar/, soap/, reminder/, sos/, auth/, settings/
│   │   └── state/                      # HealtyAppProvider (Context + useReducer) — padanan healty_app_state.dart
│   ├── core/
│   │   ├── config/                     # env tervalidasi (server-only)
│   │   ├── network/                    # api-endpoints.ts (mirror api_endpoints.dart), http-client.ts, errors.ts (pesan Indonesia sama dgn mobile), url-security-policy.ts
│   │   ├── theme/                      # tokens.css (DIHASILKAN) + tokens.ts
│   │   └── responsive/                 # breakpoints
│   └── app/                            # ROUTE TIPIS (<40 baris/handler)
│       ├── (marketing)/                # /, /panduan, /privasi, /disclaimer-medis
│       ├── (auth)/                     # /masuk, /lupa-sandi, /atur-ulang-sandi, /auth/callback
│       ├── (app)/app/                  # /app, /app/chat, /app/pindai, /app/radar, /app/catatan, /app/pengingat, /app/pengaturan
│       ├── sos/                        # /sos — tanpa login (padanan SOS bypass login di mobile), tersedia offline
│       └── api/{healty/[...path],auth/*}/route.ts   # BFF
├── public/                             # fonts (salinan dari mobile/assets/fonts), ikon, manifest, sw.js, og-image
├── tests/{unit,contract,e2e,visual}/
├── scripts/                            # sync-design-tokens.mjs, check-architecture.mjs
├── Dockerfile  └── .env.example
docker-compose.yml  (root repo)
```

### 3.2 Aturan Ponytail yang ditegakkan secara otomatis
- Arah dependensi: `app → presentation → domain ← data`. **`scripts/check-architecture.mjs`** (TS/JS native, tanpa lib) memindai impor dan **gagal di CI/test** bila `domain` mengimpor `react|next|data|presentation`, atau `presentation` memanggil `fetch` langsung.
- Tanpa axios/zod/Redux/React Query/lodash/slugify/uuid/date-fns. Native: `fetch`, `FormData`, `crypto.randomUUID`, `Intl`, Web Speech API, Notification API, Canvas, `<details>`.
- Server Component default; `'use client'` hanya di leaf interaktif.
- Route handler/page < 40 baris; logika bisnis hanya di use case.
- **Daftar dependensi runtime dibatasi:** `next`, `react`, `react-dom`, `leaflet` (satu-satunya pengecualian, disetujui). Dev: `typescript`, `tailwindcss`, `eslint`, `vitest`, `@playwright/test`.

### 3.3 BFF (Next sebagai proxy tipis) & Sesi
- Browser hanya bicara ke origin sendiri: `/api/healty/*` → diteruskan ke HF dengan `Authorization: Bearer`. **Tidak ada masalah CORS**, HF tidak diubah.
- **Allow-list path** (`triage/*`, `lab/*`, `skin/*`, `wound/*`, `radar/*`, `pharmacy/*`, `soap/*`, `privacy/*`, `reminders/*`, `auth/me`), batas body 11 MB (sama dengan backend), isi data medis **tidak dicatat** (UU PDP).
- Login/refresh/recovery ke Supabase REST dijalankan di server. Token disimpan di **cookie `httpOnly; Secure; SameSite=Lax`** (tak terbaca JS). Refresh otomatis single-flight (padanan `_refreshing`); `InvalidRefreshSession` → logout bersih.
- Perlindungan CSRF: cek `Origin` + header kustom pada request mutasi.
- Header keamanan (CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` untuk kamera/geolokasi/mikrofon) di `next.config`.
- **Cold start HF Space:** landing mengirim `GET /health` agar Space bangun; UI memakai skeleton + pesan ramah.

## 4. Paritas Desain 100% — Cara Mengerjakan & Membuktikan

> **Catatan jujur:** "piksel identik" mutlak tidak mungkin antar renderer (Flutter/Skia vs mesin browser: anti-aliasing teks beda sub-piksel). Target yang **dapat dibuktikan**: tata letak, jarak, ukuran font, warna, radius, bayangan, dan perilaku identik dengan toleransi ≤ 1–2 px dan selisih visual otomatis ≤ ambang yang ditetapkan. Itulah definisi "100% sama" di rencana ini.

### 4.1 Satu sumber token (anti-drift)
`scripts/sync-design-tokens.mjs` **membaca** `app_colors.dart`, `app_typography.dart`, `app_decorations.dart` dan menghasilkan `core/theme/tokens.css` (CSS variables + `@theme` Tailwind). Test `tokens-in-sync` gagal bila token Dart berubah tetapi CSS belum dibangkitkan ulang. Radius, blur (sigma 16 → `blur(16px)`), alpha putih, dan bayangan dikonversi persis (mis. `0x172A5660`, blur 24, offset y 10).

### 4.2 Inventaris & porting widget
Tiap widget inti dibuat sebagai komponen React dengan prop sama, **dikerjakan sebelum layar** (Fase 3). Perilaku aksesibilitas ikut: `Semantics` → ARIA, `highContrast` → `@media (prefers-contrast: more)`, skala teks → `rem`, dock 2 baris saat sempit.

### 4.3 Referensi visual dari mobile
- **Fase 0 (spike):** tentukan sumber tangkapan layar referensi yang paling andal — (a) `flutter run -d chrome` pada viewport 390×844, (b) perangkat/emulator Android via `adb`, atau (c) golden test Flutter. Hasil dipilih berdasar apa yang benar-benar berjalan di mesin Rafa.
- Tangkapan referensi per layar × per state (loading / kosong / terisi / error / modal) disimpan di `web/tests/visual/reference/`.

### 4.4 Verifikasi otomatis & manual
- Playwright `toHaveScreenshot` (viewport 390×844, DPR sama) membandingkan web vs referensi dengan `maxDiffPixelRatio` terdefinisi (ditetapkan saat Fase 0 setelah melihat noise anti-aliasing).
- **Checklist paritas per layar** (wajib dicentang sebelum slice dianggap selesai): jarak & padding · ukuran/berat/spasi huruf · warna & opasitas · radius & bayangan · ikon (padanan Material Icons) · state loading/kosong/error · transisi & durasi animasi · perilaku scroll (bouncing) · fokus/keyboard · label aksesibilitas · teks Indonesia identik.
- Perbandingan berdampingan (mobile vs web) dilampirkan di `docs/design-parity/` sebagai bukti.

### 4.5 Responsif tanpa merusak 1:1
| Lebar | Perilaku |
| :--- | :--- |
| `< 640px` | **Identik mobile.** Dock melayang bawah, satu kolom. Area uji paritas utama. |
| `640–1023px` | Konten dipusatkan (maks ±720px) di atas kanvas yang sama, dock tetap. |
| `≥ 1024px` | `SideNav` kiri menggantikan dock (5 menu sama), konten maks ±1200px, grid 2–3 kolom, panel samping untuk Chat/Catatan. Gaya komponen tetap sama. |

## 5. Upload Dokumen — MarkItDown

**Hasil pencarian GitHub:** [`microsoft/markitdown`](https://github.com/microsoft/markitdown) — library & CLI Python (MIT) yang mengonversi PDF, DOCX, PPTX, XLSX, HTML, dll. ke Markdown. Opsi lain yang dipertimbangkan (IBM `docling`, `unstructured`) tidak dipilih: MarkItDown **sudah terintegrasi, teruji, dan terdeploy** di backend HF (`test_document_extractor_safety.py`), sehingga tidak ada pekerjaan/risiko tambahan.

**Alur (tanpa menjalankan Python di web):**
```
Browser: pilih berkas (pdf/docx/xlsx/png/jpg/jpeg), cek ekstensi & ukuran ≤ 10 MB, pilih jenis kelamin
   → POST multipart /api/healty/lab/upload-doc   (BFF streaming, batas 11 MB, tanpa logging isi)
      → HF FastAPI: validasi magic-bytes & isi ZIP Office
         → PDF/DOCX/XLSX: MarkItDown CLI → Markdown   |  PNG/JPG: Tesseract (ind+eng)
            → parser LOINC Kemenkes → status low/normal/high/panic → (Gemini mini-token) → respons
   ← LabScanResponse → mapper KETAT (port parseLabScanResponse) → UI LabScan
```
- Web **tidak** mengonversi dokumen sendiri; MarkItDown tetap di backend (satu implementasi, perilaku sama dengan mobile).
- Mapper web mengulang semua invarian `parseLabScanResponse` (hitungan abnormal/panic konsisten, rentang rujukan valid, status ∈ {low, normal, high, panic}) dan gagal aman dengan pesan sama.
- Jalur teks (`lab/scan-text`) disertakan bila layar mobile memakainya (dikonfirmasi saat inventaris Fase 0).
- Foto besar dikompres di klien (Canvas) bila melewati batas hosting; Docker/Node tidak memiliki batas ini.

## 6. Matriks Fitur — Semua Wajib Ada

| Fitur mobile | Padanan web | Catatan |
| :--- | :--- | :--- |
| Login email/sandi, reset sandi | `/masuk`, `/lupa-sandi`, `/atur-ulang-sandi` via Supabase REST (server) | Tautan recovery diarahkan ke `/atur-ulang-sandi`. |
| ~~Google Sign-In~~ | **DITUNDA** (sub-proyek berikutnya) | Tombol Google tidak ditampilkan di web v1; login email + kata sandi saja. |
| Persetujuan privasi (consent/withdraw) | Layar consent + route guard | Backend memblokir fitur tanpa consent. |
| Home (kartu aksi, SOS, kartu pengingat, analitik kepatuhan) | `/app` | 1:1 mobile. |
| Chat triase klinis + sitasi + riwayat | `/app/chat` | Markdown klinis dirender komponen buatan sendiri. |
| **Suara**: speech-to-text & text-to-speech | **Web Speech API** (`SpeechRecognition`, `speechSynthesis`) | Native tanpa library; tombol mikrofon disembunyikan bila browser tak mendukung. |
| LabScan (upload dokumen) | `/app/pindai` → tab Lab | §5. |
| DermaScan (kamera/galeri + kotak fokus model + slider) | tab Derma, `<input capture>` / galeri, `FocusOverlayComparisonSlider` | Disclaimer skrining dipertahankan. |
| WoundScan (+ saran P3K, pengingat rawat luka) | tab Luka | Tombol 1-ketuk jadwalkan pengingat. |
| Radar Faskes & Apotek + pencarian obat BPOM | `/app/radar` + **Leaflet** (OSM) | Geolokasi browser (butuh HTTPS/localhost) + fallback geocode alamat. |
| Catatan: SOAP/RME pratinjau + ekspor HTML | `/app/catatan` | Ekspor dibuka di modal yang sama; cetak via `window.print()`. |
| **Pengingat obat & rawat luka** | `/app/pengingat`; simpan lokal + `reminders/sync` | Browser **tidak** bisa alarm tepat saat tertutup → (1) `Notification API` + timer saat PWA/tab terbuka, (2) **ekspor `.ics` dengan VALARM** (TS murni, Ponytail) agar alarm OS/kalender berbunyi andal. Batasan ditampilkan jujur di UI. |
| Analitik kepatuhan 7 hari + streak | Port murni `calculate-adherence-analytics` | Streak 90 hari, sama dengan mobile. |
| Emergency SOS + profil ICE | `/sos` tanpa login, `tel:119`, bagikan lokasi, ICE di penyimpanan lokal, **tersedia offline** (service worker) | Padanan "SOS bypass login". |
| Widget layar utama Android | Kartu "Pengingat berikutnya" + **PWA installable** | Widget OS tidak ada di browser. |
| Quick Settings Tile SOS | **Shortcut PWA "Darurat SOS"** (long-press ikon) + rute `/sos` | Padanan terdekat di web. |
| Pengaturan: hapus akun, kebijakan, konfigurasi server | `/app/pengaturan` | Hapus akun butuh login ulang ≤ 5 menit (aturan backend). Konfigurasi server = opsi pengembang tersembunyi. |

## 7. Fase Kerja (Checklist)

Ukuran: **S** ≤ ½ hari · **M** ~1 hari · **L** 2–3 hari · **XL** > 3 hari. Setiap fase wajib lolos: `lint` + `tsc --noEmit` + `vitest` + `check-architecture` + **Checklist Ponytail**.

### Fase 0 — Spike & Inventaris (M)
- [ ] Daftar rute/state/modal dari `main.dart` + semua layar; konfirmasi `home_clone_screen` tak dipakai.
- [ ] Pilih & uji metode tangkapan layar referensi (§4.3); simpan baseline pertama.
- [ ] Catat setiap string UI Indonesia, ikon, dan jalur API per layar (jadi daftar kerja per slice).
- [ ] Verifikasi `GET /health` HF & uji manual `lab/upload-doc` dengan contoh dokumen (cek MarkItDown berjalan).
- [ ] Tetapkan versi Next/React/Tailwind & Node image Docker.
- **Selesai bila:** dokumen inventaris + baseline referensi tersedia.

### Fase 1 — Fondasi (M)
- [ ] Scaffold `web/`, TS strict, ESLint, Tailwind v4, struktur §3.1.
- [ ] `sync-design-tokens.mjs` + test sinkron; font lokal (Outfit, Fira Sans) via `next/font/local`.
- [ ] `check-architecture.mjs`; env tervalidasi; `.env.example`.
- **Selesai bila:** halaman kosong ber-kanvas gradient benar; semua skrip hijau.

### Fase 2 — Core: Jaringan, BFF, Auth (L)
- [ ] `api-endpoints.ts`, `http-client.ts`, `errors.ts` (pesan sama dengan mobile), `url-security-policy.ts` + test setara `url_security_policy_test`, `api_client_error_test`.
- [ ] BFF `/api/healty/[...path]` (allow-list, batas body, tanpa log isi) + uji lawan HF.
- [ ] Auth Supabase REST (server): masuk, daftar, refresh single-flight, keluar, permintaan pemulihan; cookie httpOnly; CSRF; test setara `auth_repository_test`.
- **Selesai bila:** login nyata ke Supabase & panggilan `GET /health` lewat proxy berhasil.

### Fase 3 — UI Kit 1:1 & App Shell (L)
- [ ] 7 widget inti + EmptyState, TabStateBuilder, ClinicalMarkdownText.
- [ ] `AppShell` + `FloatingNavDock` (5 item, 2 baris, kontras tinggi) + `SideNav` ≥1024px + transisi halaman.
- [ ] Halaman katalog komponen internal untuk uji visual berdampingan.
- **Selesai bila:** tiap komponen lolos checklist paritas §4.4.

### Fase 4 — Landing Page & Panduan (L)
- [ ] Navbar, Hero (CTA *Buka Aplikasi* & *Unduh APK*), Masalah→Solusi, Bento fitur, **Cara Pakai 4 langkah**, Keamanan & Regulasi, FAQ (`<details>`), Footer.
- [ ] `/panduan`: tutorial per fitur (langkah bernomor + tangkapan layar, tips foto, arti warna triase, kapan ke IGD), `/privasi`, `/disclaimer-medis`.
- [ ] SEO: metadata, Open Graph, `sitemap.xml`, `robots.txt`; aksesibilitas; `prefers-reduced-motion`.
- **Selesai bila:** Lighthouse Performance & Accessibility ≥ 90 di 390/768/1280px.

### Fase 5 — Layar Auth & Consent (M)
- [ ] `/masuk`, `/lupa-sandi`, `/atur-ulang-sandi`, `/auth/callback`, layar consent 1:1.
- [ ] `middleware` penjaga rute `/app/*` (butuh sesi + consent); `/sos` terbuka.
- **Selesai bila:** E2E masuk → consent → Home; paritas login/consent lolos.

### Fase 6 — Fitur (irisan vertikal; tiap irisan = domain → data → UI → paritas → E2E)
| Irisan | Isi | Ukuran |
| :--- | :--- | :-: |
| 6a | Home + kartu aksi + state provider | M |
| 6b | Chat + sitasi + riwayat + suara (STT/TTS) + saran pengingat 1-ketuk | XL |
| 6c | Scanner Hub: **LabScan (MarkItDown)**, DermaScan (+slider), WoundScan | XL |
| 6d | Radar: Leaflet, geolokasi, geocode, pencarian obat | L |
| 6e | Catatan: SOAP pratinjau + ekspor | L |
| 6f | Pengingat, kepatuhan, notifikasi, `.ics`, sinkronisasi | XL |
| 6g | SOS + ICE + offline | L |
| 6h | Pengaturan: hapus akun, kebijakan, opsi server | M |

Tiap irisan menyertakan: test kontrak mapper (port dari test Flutter yang setara), test race/anti-balapan permintaan bila ada (`*_request_race_test`), E2E smoke melawan HF, dan checklist paritas layar.

### Fase 7 — Responsif ≥640px & PWA (L)
- [ ] Layout tablet/desktop tiap layar (§4.5), panel samping Chat/Catatan.
- [ ] `manifest.webmanifest` (shortcut SOS & Pengingat), `sw.js` tulisan sendiri (cache shell + `/sos` offline).
- **Selesai bila:** uji 390/768/1280/1920px; app terpasang sebagai PWA.

### Fase 8 — QA Paritas, A11y & Performa (M)
- [ ] Suite visual penuh vs referensi; laporan selisih di `docs/design-parity/`.
- [ ] Audit a11y (keyboard, fokus, ARIA, kontras tinggi, skala teks), Lighthouse app ≥ 90.
- [ ] Uji end-to-end seluruh matriks §6 lawan HF.

### Fase 9 — Docker, Dokumentasi, Siap Deploy (M)
- [ ] `web/Dockerfile` multi-stage (`output: standalone`, user non-root), `docker-compose.yml` (service `web`, healthcheck, `restart`, env dari `.env`, secret tidak di-bake).
- [ ] README web (jalankan lokal & Docker, struktur, aturan Ponytail), update `docs/PROGRESS.md`.
- [ ] Panduan deploy tanpa domain (URL sementara) + daftar yang diubah saat domain tersedia (Redirect URL Supabase, `APK_URL`).
- **Selesai bila:** `docker compose up --build` dari nol → `http://localhost:3000` berfungsi penuh.

## 8. Risiko & Mitigasi

| Risiko | Mitigasi |
| :--- | :--- |
| Volume UI besar (±15 ribu baris Dart) | Irisan vertikal per layar + checklist paritas; urutan dari yang paling sering dipakai. |
| Beda render Flutter vs browser | Definisi "100% sama" terukur (§4); ambang diff ditetapkan di Fase 0. |
| Browser tak bisa alarm tepat waktu saat tertutup | Notifikasi saat terbuka + ekspor `.ics` VALARM; batasan ditampilkan transparan. |
| ~~Google Sign-In butuh konfigurasi Supabase~~ | Ditunda; tidak ada risiko di v1. |
| HF Space cold start | Ping `/health` dari landing, skeleton, pesan ramah. |
| Batas body hosting serverless (±4,5 MB) | Kompres gambar di klien; demo via Docker/Node (tanpa batas). |
| Geolokasi/kamera/mikrofon wajib HTTPS | `localhost` dikecualikan browser; hosting publik harus HTTPS. |
| Drift token desain | Pembangkitan otomatis + test sinkron (§4.1). |
| Dependensi membengkak | `check-architecture` + review Ponytail tiap fase; daftar runtime dibatasi 4 paket. |
| Data medis bocor lewat log proxy | Proxy tidak mencatat body/header sensitif; uji otomatis. |

## 9. Keputusan Persetujuan (selesai)
1. **Leaflet:** disetujui.
2. **Google Sign-In:** ditunda; v1 hanya email + kata sandi.
3. **Definisi "100% sama" terukur (§4):** diterima (lanjut dikerjakan).
4. **Sumber tangkapan referensi desain:** diputuskan di Fase 0.

**Dekomposisi rencana implementasi** (satu rencana per subsistem, masing-masing menghasilkan perangkat lunak yang bisa diuji): Plan 1 = Fase 1–2 (Fondasi + Core/BFF/Auth) → Plan 2 = Fase 3 (UI Kit & Shell) → Plan 3 = Fase 4 (Landing) → Plan 4 = Fase 5 (Auth UI) → Plan 5.x = Fase 6 (satu rencana per irisan fitur) → Plan 6 = Fase 7–9. Rencana Plan 1: `docs/superpowers/plans/2026-11-22-web-foundation-core.md`.
