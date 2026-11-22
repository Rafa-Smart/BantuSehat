# HEALTY Web — Plan 3: Landing Page Publik & Panduan Pengguna

> **Untuk agen pelaksana:** WAJIB jalankan rencana ini tugas demi tugas menggunakan alur TDD (Test-Driven Development). Setiap tugas memakai checkbox (`- [ ]`) untuk pelacakan yang akurat.

**Tujuan:** Membangun Landing Page publik berstandar internasional untuk **HEALTY (MediCore AI)** yang disiapkan khusus untuk **Traspac Competition 2027**, menyajikan nilai keunggulan produk (CDSS, KMK 1186, BPOM PIONAS, Permenkes 24/2022, UU PDP No. 27/2022), halaman panduan lengkap interaktif (`/panduan`), halaman regulasi (`/privasi`, `/disclaimer-medis`), serta konfigurasi SEO/Open Graph/Sitemap berkinerja tinggi sesuai arsitektur Ponytail.

**Arsitektur & Konvensi:**
- Lapisan `src/presentation/landing/*` untuk komponen publik.
- Rute Next.js App Router: `src/app/page.tsx`, `src/app/panduan/page.tsx`, `src/app/privasi/page.tsx`, `src/app/disclaimer-medis/page.tsx`, `src/app/sitemap.ts`, `src/app/robots.ts`.
- Murni memanfaatkan token visual UI Kit dari Plan 2 (`FrostedGlassCard`, `BentoTile`, `ButtonInButton`, `GlassBackdrop`, `icons`).
- Bebas dependensi eksternal tambahan: accordion FAQ murni HTML `<details>`/`<summary>`, tipografi Outfit + Fira Sans.
- Bahasa Indonesia resmi standar medis & teknis.

**Spec Terkait:** `docs/superpowers/specs/2026-11-22-nextjs-web-master-plan.md` (Fase 4: Landing Page & Panduan).

---

## Peta Berkas Baru & Modifikasi

```
web/
├── src/
│   ├── app/
│   │   ├── layout.tsx                                    # Diperbarui: metadata Open Graph & Twitter Cards
│   │   ├── page.tsx                                      # Diperbarui: Landing Page lengkap
│   │   ├── sitemap.ts                                    # Sitemap XML dinamis
│   │   ├── robots.ts                                     # Robots.txt
│   │   ├── panduan/
│   │   │   └── page.tsx                                  # Panduan tutorial fitur lengkap
│   │   ├── privasi/
│   │   │   └── page.tsx                                  # Kebijakan Privasi UU PDP No. 27/2022
│   │   └── disclaimer-medis/
│   │       └── page.tsx                                  # Penafian Medis Resmi Kemenkes
│   └── presentation/
│       └── landing/
│           ├── public-navbar.tsx                         # Header publik sticky ber-indikator server
│           ├── hero-section.tsx                          # Hero klinis + preview mockup interaktif
│           ├── problem-solution-section.tsx              # Grid masalah faskes vs solusi MediCore AI
│           ├── bento-features-section.tsx                # Bento 6 modul fitur unggulan
│           ├── workflow-section.tsx                      # 4 langkah alur pakai
│           ├── security-compliance-section.tsx           # Kepatuhan UU PDP & model STRIDE
│           ├── faq-section.tsx                           # Accordion FAQ interaktif murni TS
│           └── public-footer.tsx                         # Footer hak cipta Traspac 2027
└── tests/
    └── unit/
        └── landing/
            ├── public-navbar.test.tsx
            ├── hero-section.test.tsx
            ├── problem-solution-section.test.tsx
            ├── bento-features-section.test.tsx
            ├── workflow-section.test.tsx
            ├── security-compliance-section.test.tsx
            ├── faq-section.test.tsx
            ├── public-footer.test.tsx
            ├── landing-page.test.tsx
            ├── panduan-page.test.tsx
            ├── policy-pages.test.tsx
            └── seo-metadata.test.ts
```

---

## Checklist Eksekusi TDD

### Task 1: Komponen `PublicNavbar` (Header Publik Sticky & Status Backend)

- [x] Tulis test di `web/tests/unit/landing/public-navbar.test.tsx`:
  - Render logo HEALTY (MediCore AI), link navigasi (#fitur, #cara-pakai, #keamanan, #faq, /panduan).
  - Render indikator status sistem ("Sistem Aktif" / dot hijau).
  - Render tombol CTA *Buka Aplikasi* (`/app` atau `/masuk`) dan *Unduh APK* (`/apk/healty.apk`).
  - Menu mobile hamburger/toggle yang aksesibel.
- [x] Implementasikan `web/src/presentation/landing/public-navbar.tsx` menggunakan `FrostedGlassCard` atau container frosted sticky.
- [x] Jalankan `npm test tests/unit/landing/public-navbar.test.tsx` hingga PASS.

### Task 2: Komponen `HeroSection` (Value Proposition Klinis & Mockup Interaktif)

- [x] Tulis test di `web/tests/unit/landing/hero-section.test.tsx`:
  - Render badge akreditasi: "Inovasi Kesehatan Traspac 2027 • KMK 1186 & BPOM".
  - Render headline utama: "Asisten Triase & Skrining Klinis Terakreditasi AI".
  - Render subheadline kredibilitas klinis dan tombol CTA ganda (*Buka Aplikasi* & *Unduh APK*).
  - Render visual kartu mockup simulasi rekam medis / triase terakreditasi.
- [x] Implementasikan `web/src/presentation/landing/hero-section.tsx`.
- [x] Jalankan `npm test tests/unit/landing/hero-section.test.tsx` hingga PASS.

### Task 3: Komponen `ProblemSolutionSection` (Tantangan Kesehatan vs Solusi)

- [x] Tulis test di `web/tests/unit/landing/problem-solution-section.test.tsx`:
  - Render 3 masalah faskes primer (antrean panjang, rekam medis tercecer, keraguan triase).
  - Render 3 solusi teknologi HEALTY (triase instan terakreditasi, RME/SOAP otomatis Permenkes 24/2022, radar GPS faskes 119 SOS).
- [x] Implementasikan `web/src/presentation/landing/problem-solution-section.tsx`.
- [x] Jalankan `npm test tests/unit/landing/problem-solution-section.test.tsx` hingga PASS.

### Task 4: Komponen `BentoFeaturesSection` (Bento 6 Modul Fitur Unggulan)

- [x] Tulis test di `web/tests/unit/landing/bento-features-section.test.tsx`:
  - Render 6 modul fitur memakai `BentoTile` & `FrostedGlassCard`:
    1. Chat Triase Klinis AI (KMK 1186)
    2. Scanner Hub 3-in-1 (LabScan, DermaScan, WoundScan)
    3. Radar Faskes & Apotek OSM
    4. Auto-Generated Lembar RME & SOAP
    5. Pengingat Obat Exact Alarm & Kepatuhan
    6. Emergency SOS 119 & Profil ICE
- [x] Implementasikan `web/src/presentation/landing/bento-features-section.tsx`.
- [x] Jalankan `npm test tests/unit/landing/bento-features-section.test.tsx` hingga PASS.

### Task 5: Komponen `WorkflowSection` ("Cara Pakai 4 Langkah")

- [x] Tulis test di `web/tests/unit/landing/workflow-section.test.tsx`:
  - Render 4 langkah bernomor:
    1. Masuk & Setujui Privasi
    2. Konsultasi Triase atau Pindai Dokumen/Luka
    3. Temukan Faskes Terdekat & Rekomendasi Obat
    4. Simpan Lembar SOAP & Jadwalkan Pengingat
- [x] Implementasikan `web/src/presentation/landing/workflow-section.tsx`.
- [x] Jalankan `npm test tests/unit/landing/workflow-section.test.tsx` hingga PASS.

### Task 6: Komponen `SecurityComplianceSection` (Keamanan & Regulasi UU PDP)

- [x] Tulis test di `web/tests/unit/landing/security-compliance-section.test.tsx`:
  - Render 4 pilar keamanan data: Kepatuhan UU PDP No. 27/2022, Sanitasi Log PII, Enkripsi TLS 1.3, dan Model Ancaman STRIDE.
- [x] Implementasikan `web/src/presentation/landing/security-compliance-section.tsx`.
- [x] Jalankan `npm test tests/unit/landing/security-compliance-section.test.tsx` hingga PASS.

### Task 7: Komponen `FaqSection` & `PublicFooter`

- [x] Tulis test di `web/tests/unit/landing/faq-section.test.tsx` dan `web/tests/unit/landing/public-footer.test.tsx`:
  - `FaqSection`: pertanyaan & jawaban seputar akurasi AI, privasi data pasien, integrasi faskes, dan offline emergency via `<details>`/`<summary>`.
  - `PublicFooter`: copyright Traspac Competition 2027, link ke `/panduan`, `/privasi`, `/disclaimer-medis`, GitHub repo, status HF.
- [x] Implementasikan `web/src/presentation/landing/faq-section.tsx` dan `web/src/presentation/landing/public-footer.tsx`.
- [x] Jalankan `npm test tests/unit/landing/faq-section.test.tsx tests/unit/landing/public-footer.test.tsx` hingga PASS.

### Task 8: Halaman Landing Lengkap (`web/src/app/page.tsx`)

- [x] Tulis test di `web/tests/unit/landing/landing-page.test.tsx` yang memverifikasi seluruh komponen terangkai utuh di halaman utama.
- [x] Perbarui `web/src/app/page.tsx` menyatukan `PublicNavbar`, `HeroSection`, `ProblemSolutionSection`, `BentoFeaturesSection`, `WorkflowSection`, `SecurityComplianceSection`, `FaqSection`, dan `PublicFooter` dalam kanvas `GlassBackdrop`.
- [x] Jalankan `npm test tests/unit/landing/landing-page.test.tsx` hingga PASS.

### Task 9: Halaman Tutorial Lengkap (`web/src/app/panduan/page.tsx`)

- [x] Tulis test di `web/tests/unit/landing/panduan-page.test.tsx`:
  - Verifikasi panduan langkah demi langkah 6 modul fitur.
  - Verifikasi panduan tips foto (LabScan tidak silau, DermaScan jarak 10-15cm, WoundScan pencahayaan terang).
  - Verifikasi panduan arti kode warna triase (Merah/Kuning/Hijau) dan tanda bahaya darurat.
- [x] Implementasikan `web/src/app/panduan/page.tsx`.
- [x] Jalankan `npm test tests/unit/landing/panduan-page.test.tsx` hingga PASS.

### Task 10: Halaman Regulasi (`/privasi` & `/disclaimer-medis`)

- [x] Tulis test di `web/tests/unit/landing/policy-pages.test.tsx`:
  - `/privasi`: hak subjek data UU PDP No. 27/2022, pemrosesan data medis, penghapusan akun berjenjang.
  - `/disclaimer-medis`: status CDSS skrining non-diagnosis, batas tanggung jawab, rujukan kegawatdaruratan 119.
- [x] Implementasikan `web/src/app/privasi/page.tsx` dan `web/src/app/disclaimer-medis/page.tsx`.
- [x] Jalankan `npm test tests/unit/landing/policy-pages.test.tsx` hingga PASS.

### Task 11: SEO, Metadata, Sitemap, & Robots

- [x] Perbarui `web/src/app/layout.tsx` dengan metadata komprehensif (title, description, keywords, Open Graph, Twitter Cards).
- [x] Buat `web/src/app/sitemap.ts` yang menghasilkan sitemap XML untuk rute publik (`/`, `/panduan`, `/privasi`, `/disclaimer-medis`, `/masuk`, `/sos`).
- [x] Buat `web/src/app/robots.ts` yang mengizinkan perayapan halaman publik dan memblokir `/api/` serta `/app/`.

### Task 12: Verifikasi Menyeluruh & Build Produksi

- [x] Jalankan seluruh pipeline verifikasi:
  ```bash
  cd web && npm run verify
  cd web && npm run build
  ```
- [x] Pastikan 100% tes unit lulus, ESLint bersih, TypeScript valid, dan rute publik ter-prerender statis secara optimal.
