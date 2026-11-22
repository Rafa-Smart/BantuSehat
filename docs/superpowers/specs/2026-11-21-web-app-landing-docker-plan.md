# Rencana: HEALTY Web (Landing Page + Web App Responsif) & Docker Compose

**Tanggal:** 21 November 2026
**Status:** DIGANTIKAN oleh `2026-11-22-nextjs-web-landing-plan.md` (web memakai Next.js, bukan Flutter Web)
**Jalur brainstorming:** Architectural

---

## 1. Hasil Analisis Repo (fakta, bukan asumsi)

| Temuan | Dampak |
| :--- | :--- |
| `mobile/web/` **sudah ada** (scaffold Flutter Web: `index.html`, `manifest.json`, icons). Title masih `healty_mobile`, description default. | Flutter Web bisa dipakai sebagai basis Web App. |
| Backend sudah live di Hugging Face: `https://rafa-smart-ai-healty-backend.hf.space/api/v1` (`api_endpoints.dart`), URL bisa di-override lewat `--dart-define=HEALTY_API_URL`. | Web tidak perlu server baru; cukup menunjuk ke HF. Instalasi juri = buka URL. |
| `CORS_ORIGINS` backend hanya `localhost:3000` dan `localhost:5173` (`backend/app/core/config.py`). | **Blocker:** Web yang di-host di domain lain akan diblokir browser. Wajib ditambah via env/Secret HF. |
| Auth session sudah punya conditional import (`auth_session_store.dart` + `_native` + `_stub`). | Sebagian arsitektur sudah siap web; perlu audit apakah `_stub` menyimpan sesi (bukan hanya in-memory). |
| File yang memakai API non-web: `dart:io`/`path_provider`/`MethodChannel` di `local_reminder_datasource`, `reminder_notification_service`, `android_emergency_service`, `location_service`, `native_google_identity_provider`, dan beberapa repository (upload `File`). | Perlu lapisan abstraksi per-platform (stub web). Ini inti pekerjaan teknis. |
| Dependensi: `image_picker`, `file_picker`, `url_launcher`, `flutter_map`, `geolocator`, `flutter_tts` mendukung web. `speech_to_text` & `google_sign_in` web terbatas/butuh konfigurasi. `path_provider` **tidak** mendukung web. | Daftar risiko kompatibilitas di §5. |
| Belum ada Dockerfile untuk web/backend lokal; hanya `deploy/huggingface/Dockerfile`. `docker`, `docker-compose`, `flutter`, `node` tersedia di mesin. | Docker Compose dibuat dari nol. |
| Mobile 1:1 sudah punya gaya "floating dock + glass cards", viewport sempit. | Perlu *responsive shell* agar desktop tidak sekadar kolom HP yang melar. |

## 2. Keputusan Arsitektur (rekomendasi)

**Web App = Flutter Web dari codebase `mobile/` yang sama** (bukan rewrite React).
- Alasan: permintaan "tampilan mobile 1:1 dengan di mobile" hanya terjamin kalau widget-nya *sama*. Rewrite React = dua UI yang harus disinkronkan terus dan berpotensi beda.
- Juga memperkuat penilaian *Logika Code* & *Kerapihan Code*: satu basis kode, tiga target (Android, Web, Desktop browser).

**Landing Page = situs statis terpisah** (HTML/CSS/JS ringan atau Vite+React+Tailwind), karena Flutter Web buruk untuk SEO, ukuran awal besar (~2–3 MB), dan landing harus tampil instan.

```
/            -> Landing Page (statis, cepat, SEO, tombol "Buka Aplikasi" & "Unduh APK")
/app/        -> Web App (Flutter Web, base-href /app/)
/api/*       -> (opsional lokal) proxy ke backend; default produksi langsung ke HF
```

### Perilaku responsif Web App (breakpoint)

| Lebar | Layout |
| :--- | :--- |
| `< 600px` (HP) | **Identik 1:1 dengan mobile**: floating dock bawah, satu kolom, semua widget sama. |
| `600–1023px` (tablet) | Konten maksimal ±720px di tengah, dock tetap, kartu 2 kolom bila cocok. |
| `≥ 1024px` (desktop) | Sidebar navigasi kiri (menggantikan dock), area konten maks ±1200px, grid 2–3 kolom untuk Home/Scanner, panel samping untuk SOAP/Chat. |

Implementasi: satu `ResponsiveShell` + util `Breakpoints` di `mobile/lib/core/responsive/`. Layar yang ada **tidak ditulis ulang**; hanya dibungkus dan diberi variasi grid. Jalur `< 600px` tidak boleh berubah (dijaga golden/widget test).

### Strategi kompatibilitas platform
Pola yang sudah dipakai repo (`*_stub.dart` / `*_native.dart` + conditional import) diperluas ke:
- Reminder/alarm/notifikasi → web: no-op + penyimpanan lokal berbasis browser (`shared_preferences`), UI tetap tampil, label "alarm native hanya di aplikasi Android".
- Emergency SOS Quick Tile / Home Widget → web: sembunyikan, tampilkan tombol SOS + `tel:119`.
- Upload gambar/dokumen → ganti `dart:io File` dengan `XFile.readAsBytes()` / `Uint8List` (lintas platform).
- Lokasi → `geolocator` web (butuh HTTPS; fallback input alamat via geocoding yang sudah ada).
- Google Sign-In → konfigurasi Web Client ID, fallback email/password tetap jalan.

## 3. Docker Compose

Tujuan: **`docker compose up` → buka `http://localhost:8080`** tanpa Flutter/Node terpasang.

```
docker/
  web.Dockerfile        # multi-stage: flutter build web -> build landing -> nginx:alpine
  nginx.conf            # / -> landing, /app/ -> flutter (SPA fallback), gzip, cache assets, security headers
backend.Dockerfile      # (profile local-api) FastAPI uvicorn dari backend/
docker-compose.yml
.env.example            # tambah HEALTY_API_URL, CORS_ORIGINS, WEB_PORT
.dockerignore
```

Service:
- `web` (default): nginx menyajikan landing + Flutter Web. `HEALTY_API_URL` dimasukkan sebagai build arg, default **HF produksi**.
- `api` (profile `local-api`): backend lokal dengan `.env`, healthcheck `/health`; dipakai bila juri ingin 100% offline dari HF. Perintah: `docker compose --profile local-api up`.
- Healthcheck di keduanya, `restart: unless-stopped`, image non-root bila memungkinkan.

Hosting publik (gratis, dipilih nanti): Cloudflare Pages / GitHub Pages / Vercel untuk statis, atau Space Docker kedua di HF. Backend tetap di HF.

## 4. Fase Pekerjaan (urut, tiap fase bisa diverifikasi)

| Fase | Isi | Verifikasi |
| :--- | :--- | :--- |
| **0. Audit & baseline** | `flutter analyze`, jalankan 96 tes, `flutter build web` pertama untuk melihat daftar error kompatibilitas. | Daftar error web tercatat; baseline tes hijau. |
| **1. Web-compat** | Stub/conditional import untuk file di §1, ganti `File` → bytes, perbaiki `index.html`/`manifest.json` (nama, tema, PWA). | `flutter build web` sukses; `flutter analyze` bersih; tes tetap 96 hijau. |
| **2. CORS & konfigurasi** | `CORS_ORIGINS` dibaca dari env (JSON list) + dokumentasi Secret HF; tes backend CORS. | Preflight dari origin web lulus; 283 tes backend tetap hijau. |
| **3. Responsive shell** | `Breakpoints`, `ResponsiveShell` (dock ↔ sidebar), grid adaptif Home/Scanner/Radar/SOAP/Chat/Reminder. | Widget test per breakpoint; uji visual 390 / 768 / 1280px. |
| **4. Landing page** | Hero, 5 fitur, kepatuhan regulasi + disclaimer CDSS, mockup, CTA "Buka Aplikasi" & "Unduh APK", responsif penuh. | Lighthouse (Performance/Accessibility ≥ 90), cek 3 lebar layar. |
| **5. Docker Compose** | File di §3, `.env.example`, bagian README "Jalankan dalam 1 perintah". | `docker compose up` bersih dari nol; `curl` landing, `/app/`, `/health`. |
| **6. Deploy publik & dokumentasi** | Deploy statis + set CORS di HF, update README/docs. | URL publik bisa dibuka, login & triase jalan end-to-end. |
| *Sub-proyek B (nanti)* | Portal Dokter + QR-RME Handshake (spesifikasi terpisah, dibahas setelah A selesai). | — |

> Portal Dokter/QR sengaja **dipisah** dari rencana ini agar tiap sub-proyek punya spec → plan → implementasi sendiri.

## 5. Risiko & Mitigasi

| Risiko | Mitigasi |
| :--- | :--- |
| CORS memblokir web → semua API gagal | Fase 2 sebelum deploy; uji preflight otomatis. |
| `google_sign_in` / `speech_to_text` tidak mulus di web | Fallback email/password; mic disembunyikan bila tidak didukung. |
| Kamera/GPS butuh HTTPS | Hosting publik wajib HTTPS; localhost dikecualikan browser. |
| Ukuran awal Flutter Web besar & cold start HF Space | Landing statis cepat sebagai gerbang; build `--wasm`/CanvasKit dievaluasi; tampilkan splash/skeleton; ping `/health` saat landing dibuka untuk "membangunkan" Space. |
| Regresi mobile akibat refactor | Jalur `< 600px` tidak diubah; seluruh tes (96 Flutter + 283 backend) wajib hijau di tiap fase. |
| Sesi/token tersimpan di web (XSS) | Audit `auth_session_store_stub`; gunakan penyimpanan sesi minimal + CSP header di nginx. |

## 6. Di Luar Cakupan (YAGNI)
Rewrite UI ke React, SSR/Next.js, push notification web, iOS build, Portal Dokter/QR (sub-proyek B).

## 7. Pertanyaan Terbuka (butuh keputusan Rafa)
1. **Teknologi landing page:** HTML/CSS/JS statis (paling ringan, tanpa build) atau Vite + React + Tailwind?
2. **Hosting publik:** Cloudflare Pages / GitHub Pages / Vercel, atau Space Docker kedua di Hugging Face?
3. **Docker:** apakah profil backend lokal (`local-api`) perlu, atau cukup web yang menunjuk ke HF?
4. **Domain/URL final** sudah ada (untuk CORS & link landing), atau pakai subdomain gratis dulu?
