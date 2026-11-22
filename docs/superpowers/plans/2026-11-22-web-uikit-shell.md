# HEALTY Web — Plan 2: UI Kit 1:1 Paritas Mobile & App Shell

> **Untuk agen pelaksana:** WAJIB jalankan rencana ini tugas demi tugas menggunakan alur TDD (Test-Driven Development). Setiap tugas memakai checkbox (`- [ ]`) untuk pelacakan yang akurat.

**Tujuan:** Membangun seluruh pustaka komponen visual (UI Kit) dan kerangka aplikasi responsif (`AppShell`) untuk subsistem web **HEALTY (MediCore AI)** dengan paritas visual dan perilaku 1:1 terhadap Flutter client (`mobile/lib/core/widgets/`), mematuhi arsitektur Ponytail (Pure TypeScript + React 19 + Tailwind CSS v4 tanpa dependensi pihak ketiga tambahan), dan mendukung aksesibilitas penuh serta bahasa Indonesia standar klinis.

**Arsitektur & Konvensi:**
- Lapisan `src/presentation/components/*` dan `src/presentation/shell/*`.
- Komponen murni menerima props, tidak boleh memanggil `fetch` langsung (ditegakkan oleh `check-architecture.mjs`).
- Dependensi runtime nol tambahan: murni memanfaatkan React 19, CSS tokens dari `src/core/theme/tokens.css`, dan SVG internal. Dilarang menginstal Lucide, Heroicons, Radix, Framer Motion, Lodash, dsb.
- String, tooltip, dan accessible ARIA labels 100% berbahasa Indonesia.
- Toleransi dimensi, radius sudut, padding, dan opasitas 1–2px terhadap implementasi Flutter.

**Spec Terkait:** `docs/superpowers/specs/2026-11-22-nextjs-web-master-plan.md` (Fase 3: UI Kit 1:1 & App Shell).

---

## Peta Berkas Baru & Modifikasi

```
web/
├── vitest.config.ts                                       # Diperbarui: include .tsx
├── src/
│   ├── app/
│   │   └── internal/
│   │       └── uikit/
│   │           └── page.tsx                               # Galeri showcase komponen internal
│   └── presentation/
│       ├── components/
│       │   ├── icons.tsx                                  # SVG path medis & utilitas internal (Ponytail)
│       │   ├── glass-backdrop.tsx                         # 1:1 GlassBackdrop
│       │   ├── frosted-glass-card.tsx                     # 1:1 FrostedGlassCard (double-bezel & optical glass)
│       │   ├── bento-tile.tsx                             # 1:1 BentoTile (tag, icon circle, micro-press)
│       │   ├── button-in-button.tsx                       # 1:1 ButtonInButton (island CTA + loading spinner)
│       │   ├── floating-nav-dock.tsx                      # 1:1 FloatingNavDock (5 destinasi, 2-line wrap)
│       │   ├── glass-segmented-control.tsx                # 1:1 GlassSegmentedControl (tablist ARIA)
│       │   ├── focus-overlay-comparison-slider.tsx        # 1:1 FocusOverlayComparisonSlider (split-slider)
│       │   ├── clinical-markdown-text.tsx                 # Renderer Markdown klinis + sitasi KMK/BPOM
│       │   ├── empty-state.tsx                            # Layar kondisi kosong/error klinis
│       │   └── tab-state-builder.tsx                      # Helper pembangun status loading/error/data
│       └── shell/
│           ├── adaptive-side-nav.tsx                      # Sidebar desktop (>=1024px)
│           └── app-shell.tsx                              # Container responsif: mobile dock vs desktop side nav
└── tests/
    └── unit/
        ├── helpers/
        │   └── render.ts                                  # Helper renderToString untuk pengujian SSR DOM
        ├── components/
        │   ├── glass-backdrop.test.tsx
        │   ├── frosted-glass-card.test.tsx
        │   ├── bento-tile.test.tsx
        │   ├── button-in-button.test.tsx
        │   ├── floating-nav-dock.test.tsx
        │   ├── glass-segmented-control.test.tsx
        │   ├── focus-overlay-comparison-slider.test.tsx
        │   ├── clinical-markdown-text.test.tsx
        │   └── state-builders.test.tsx
        └── shell/
            ├── adaptive-side-nav.test.tsx
            └── app-shell.test.tsx
```

---

## Checklist Eksekusi TDD

### Task 1: Konfigurasi Pengujian TSX & Test Helper Render

- [x] Perbarui `web/vitest.config.ts` agar menyertakan berkas `tests/**/*.test.{ts,tsx}`.
- [x] Buat helper `web/tests/unit/helpers/render.ts` yang membungkus `renderToString` dari `react-dom/server` dan menyediakan utilitas inspeksi HTML (memeriksa atribut, kelas Tailwind, dan struktur teks).
- [x] Buat file ikon internal `web/src/presentation/components/icons.tsx` berisi SVG ikon standar (Beranda, Chat, Pindai, Radar, Catatan, Panah, Centang, Peringatan, dsb.) dengan `aria-hidden="true"`.
- [x] Jalankan `npm test` di direktori `web/` untuk memastikan vitest mendeteksi TSX tanpa error.

### Task 2: Komponen `GlassBackdrop` (1:1 Mobile Canvas)

- [x] Tulis test di `web/tests/unit/components/glass-backdrop.test.tsx`:
  - Render kanvas dengan susunan gradient 3-lapis: Linear gradient vertikal + 2 radial gradient aksen top-right & bottom-left.
  - Render fallback high-contrast dengan warna dasar solid tanpa gradient kompleks.
  - Memastikan child elemen dirender secara utuh.
- [x] Implementasikan `web/src/presentation/components/glass-backdrop.tsx`:
  - Mengadopsi CSS gradient persis `mobile/lib/core/widgets/glass_backdrop.dart` (`#F4F8FB`, `#E9F2F6`, `#E3EDF4`, aksen `#DDF3F0` dan `#EAF1FA`).
  - Dukungan kelas `@media (forced-colors: active)` dan `data-high-contrast="true"`.
- [x] Jalankan `npm test tests/unit/components/glass-backdrop.test.tsx` hingga PASS.

### Task 3: Komponen `FrostedGlassCard` (Double-Bezel & Optical Frosted Glass)

- [x] Tulis test di `web/tests/unit/components/frosted-glass-card.test.tsx`:
  - Render kartu tunggal dengan `backdrop-filter: blur(8px)` dan radius default 24px.
  - Render varian `enableDoubleBezel={true}` dengan outer enclosure bezel 3px dan inner core border.
  - Interaktivitas: jika diberikan `onClick`, elemen memiliki atribut tombol atau `tabIndex={0}`, `role="button"`, dan kelas interaksi kursor pointer.
  - Varian high contrast: border solid 1.5px tanpa blur transparan.
  - Varian kustomisasi `fillColor`, `borderColor`, `padding`, dan `radius`.
- [x] Implementasikan `web/src/presentation/components/frosted-glass-card.tsx` memadankan `mobile/lib/core/widgets/frosted_glass_card.dart` dan `AppDecorations` (`doubleBezelOuter`, `glassInner`, `glassDense`).
- [x] Jalankan `npm test tests/unit/components/frosted-glass-card.test.tsx` hingga PASS.

### Task 4: Komponen `BentoTile` (Kartu Fitur & Triase)

- [x] Tulis test di `web/tests/unit/components/bento-tile.test.tsx`:
  - Render title, subtitle, eyebrow tag pill, dan icon circle.
  - Render varian standar (`accentColor` default sky500, kartu frosted).
  - Render varian `isFeatured={true}` (latar belakang `var(--color-navy-800)`, teks putih kontras tinggi).
  - Micro-press CSS class (`active:scale-[0.98] transition-transform`).
  - Handler klik `onClick` dipanggil dengan semantik tombol yang benar.
- [x] Implementasikan `web/src/presentation/components/bento-tile.tsx` memadankan `mobile/lib/core/widgets/bento_tile.dart`.
- [x] Jalankan `npm test tests/unit/components/bento-tile.test.tsx` hingga PASS.

### Task 5: Komponen `ButtonInButton` (Island CTA & Status Loading)

- [x] Tulis test di `web/tests/unit/components/button-in-button.test.tsx`:
  - Render tombol pill dengan label teks dan pil lingkaran ikon bersarang di dalamnya.
  - Status `isLoading={true}`: menampilkan spinner animasi dengan `aria-live="polite"` dan `aria-label="Sedang memproses"`.
  - Status `disabled={true}`: atribut `disabled`, opacity redup, tidak dapat diklik.
  - Varian kustom `backgroundColor` dan `textColor`.
  - Dukungan keyboard focus ring kontras tinggi.
- [x] Implementasikan `web/src/presentation/components/button-in-button.tsx` memadankan `mobile/lib/core/widgets/button_in_button.dart`.
- [x] Jalankan `npm test tests/unit/components/button-in-button.test.tsx` hingga PASS.

### Task 6: Komponen `FloatingNavDock` (Navigasi Kaca Mengambang 5 Menu)

- [x] Tulis test di `web/tests/unit/components/floating-nav-dock.test.tsx`:
  - Render 5 destinasi utama: Beranda, Chat, Pindai, Radar, Catatan.
  - Tab terpilih mendapatkan highlight pill `bg-sky-100` dan teks `text-navy-800 font-bold`.
  - Struktur semantik `<nav aria-label="Navigasi utama">` dengan elemen tombol/link yang memiliki tooltip dan aria-current / aria-selected.
  - Event `onIndexChanged` terpanggil saat tab diklik.
  - Dukungan mode wrap 2-baris untuk layar sangat sempit atau teks diperbesar.
- [x] Implementasikan `web/src/presentation/components/floating-nav-dock.tsx` memadankan `mobile/lib/core/widgets/floating_nav_dock.dart`.
- [x] Jalankan `npm test tests/unit/components/floating-nav-dock.test.tsx` hingga PASS.

### Task 7: Komponen `GlassSegmentedControl` (Tab Kaca Taktil)

- [x] Tulis test di `web/tests/unit/components/glass-segmented-control.test.tsx`:
  - Render daftar opsi segmen dengan peran `role="tablist"` dan `role="tab"`.
  - Atribut `aria-selected="true"` pada segmen aktif dan `aria-selected="false"` pada segmen lainnya.
  - Navigasi keyboard: tombol Panah Kiri/Kanan mengganti fokus tab.
  - State disabled/enabled.
- [x] Implementasikan `web/src/presentation/components/glass-segmented-control.tsx` memadankan `mobile/lib/core/widgets/glass_segmented_control.dart`.
- [x] Jalankan `npm test tests/unit/components/glass-segmented-control.test.tsx` hingga PASS.

### Task 8: Komponen `FocusOverlayComparisonSlider` (Perbandingan Foto Medis)

- [x] Tulis test di `web/tests/unit/components/focus-overlay-comparison-slider.test.tsx`:
  - Render gambar asli dan overlay dengan clip-path / split view terpisah.
  - Elemen pembatas memiliki `role="slider"`, `aria-valuenow`, `aria-valuemin="0"`, `aria-valuemax="100"`, dan `aria-label="Pembatas perbandingan gambar"`.
  - Interaksi keyboard: ArrowLeft mengurangi posisi pembatas, ArrowRight menambah posisi, Home ke 0, End ke 100.
  - Instruksi tag "Geser pembatas" dengan kontras klinis yang jelas.
- [x] Implementasikan `web/src/presentation/components/focus-overlay-comparison-slider.tsx` memadankan `mobile/lib/core/widgets/focus_overlay_comparison_slider.dart`.
- [x] Jalankan `npm test tests/unit/components/focus-overlay-comparison-slider.test.tsx` hingga PASS.

### Task 9: Komponen `ClinicalMarkdownText` (Sitasi & Format Medis Ponytail)

- [x] Tulis test di `web/tests/unit/components/clinical-markdown-text.test.tsx`:
  - Format judul heading `# `, `## `, `### ` dengan tipografi Outfit yang sesuai.
  - Format tebal `**teks**`, miring `*teks*`, dan daftar butir `- ` atau `1. `.
  - Deteksi dan render otomatis lencana sitasi resmi Indonesia, misalnya `[KMK No. HK.01.07/MENKES/1186/2022]` atau `[BPOM PIONAS]` menjadi pill sitasi klinis terakreditasi.
  - Deteksi tanda bahaya darurat / red flags `> [!RED_FLAG]` atau `> [!PERHATIAN]` menjadi kotak alert darurat merah `bg-rose-50 text-rose-900 border-rose-300`.
- [x] Implementasikan `web/src/presentation/components/clinical-markdown-text.tsx` secara mandiri tanpa pustaka pihak ketiga eksternal (Pure TypeScript regex tokenizer & React node tree builder).
- [x] Jalankan `npm test tests/unit/components/clinical-markdown-text.test.tsx` hingga PASS.

### Task 10: Komponen `EmptyState` & `TabStateBuilder`

- [x] Tulis test di `web/tests/unit/components/state-builders.test.tsx`:
  - `EmptyState`: render judul, deskripsi, ikon, tombol aksi CTA, serta tingkat keparahan (neutral, info, warning, error).
  - `TabStateBuilder`: render spinner saat `isLoading=true`, render pesan error saat `error` ada, render kondisi kosong saat `isEmpty=true`, dan render `children` saat data siap.
  - Memastikan atribut accessibility `aria-live="polite"` pada status error.
- [x] Implementasikan `web/src/presentation/components/empty-state.tsx` dan `web/src/presentation/components/tab-state-builder.tsx`.
- [x] Jalankan `npm test tests/unit/components/state-builders.test.tsx` hingga PASS.

### Task 11: `AdaptiveSideNav` & Kerangka `AppShell` Responsif

- [x] Tulis test di `web/tests/unit/shell/adaptive-side-nav.test.tsx` dan `web/tests/unit/shell/app-shell.test.tsx`:
  - `AdaptiveSideNav`: memuat logo MediCore AI, 5 tautan navigasi, indikator rute aktif, informasi pengguna, dan tombol keluar.
  - `AppShell`: pada layar mobile (`<1024px`) merender header ringkas + konten scrollable + dock mengambang di bawah; pada layar desktop (`>=1024px`) merender sidebar di kiri dan konten utama di kanan tanpa dock bawah yang menutupi tampilan.
- [x] Implementasikan `web/src/presentation/shell/adaptive-side-nav.tsx` dan `web/src/presentation/shell/app-shell.tsx`.
- [x] Jalankan `npm test tests/unit/shell/*.test.tsx` hingga PASS.

### Task 12: Showcase Internal (`/internal/uikit`) & Verifikasi Penuh

- [x] Buat rute galeri internal `web/src/app/internal/uikit/page.tsx` yang menampilkan demonstrasi interaktif seluruh komponen UI Kit:
  - FrostedGlassCard dengan dan tanpa double-bezel.
  - BentoTile (standar dan featured).
  - ButtonInButton (idle, loading, disabled).
  - GlassSegmentedControl interaktif.
  - FocusOverlayComparisonSlider dengan simulasi gambar perbandingan.
  - ClinicalMarkdownText dengan respons triase klinis dan sitasi KMK 1186.
  - EmptyState dan TabStateBuilder dalam ragam status.
  - FloatingNavDock dan AppShell preview.
- [x] Jalankan pipeline verifikasi menyeluruh:
  ```bash
  cd web && npm run verify
  cd web && npm run build
  ```
- [x] Pastikan tidak ada pelanggaran arsitektur (`npm run arch:check`), token desain sinkron (`npm run tokens:check`), lint bersih (`npm run lint`), tipe valid (`npm run typecheck`), dan 100% tes lulus (`npm test`).
