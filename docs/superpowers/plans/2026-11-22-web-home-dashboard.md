# HEALTY Web — Plan 5: Home Dashboard Pasien (`/app`)

> **Untuk agen pelaksana:** WAJIB jalankan rencana ini tugas demi tugas menggunakan alur TDD (Test-Driven Development). Setiap tugas memakai checkbox (`- [ ]`) untuk pelacakan yang akurat.

**Tujuan:** Membangun antarmuka dashboard utama pasien (`/app`) untuk **HEALTY (MediCore AI)** pada Next.js Web dengan paritas 1:1 terhadap Flutter mobile (`mobile/lib/presentation/screens/home_screen.dart` dan `reminder_card_widget.dart`), mencakup kartu Chat Hero interaktif, shortcut darurat SOS 119, carousel layanan pemeriksaan (LabScan, DermaScan, WoundScan), kartu Radar faskes & apotek, kartu ringkasan jadwal obat & streak kepatuhan, kartu rekam medis SOAP, dan modal konfigurasi server/konektivitas.

**Arsitektur & Konvensi:**
- Lapisan domain: `web/src/domain/entities/home-dashboard.ts`, `web/src/domain/repositories/home-dashboard-repository.ts`, use case `get-home-dashboard-summary.ts`.
- Lapisan data: `web/src/data/home/home-dashboard-repository-impl.ts`.
- Lapisan presentasi: `web/src/presentation/home/*` (`home-dashboard.tsx`, `examination-carousel.tsx`, `home-reminder-card.tsx`).
- Rute Next.js App Router: `web/src/app/app/page.tsx` terbungkus `AppShell` (`activeTab="home"`).
- Visual Parity: 100% menggunakan token visual dan komponen Plan 2 (`GlassBackdrop`, `FrostedGlassCard`, `ButtonInButton`, `AppShell`, `icons`).
- Ponytail Architecture: Pure TypeScript, tanpa dependensi eksternal pihak ketiga.

**Spec Terkait:** `docs/superpowers/specs/2026-11-22-nextjs-web-master-plan.md` (Fase 6: Irisan 6a Home + kartu aksi + state provider).

---

## Peta Berkas Baru & Modifikasi

```
web/
├── src/
│   ├── app/
│   │   └── app/
│   │       └── page.tsx                                  # Rute dashboard utama pasien terproteksi
│   ├── domain/
│   │   ├── entities/
│   │   │   └── home-dashboard.ts                         # Entity DashboardSummary, NextReminder, AdherenceStreak
│   │   ├── repositories/
│   │   │   └── home-dashboard-repository.ts              # Interface IHomeDashboardRepository
│   │   └── usecases/
│   │       └── get-home-dashboard-summary.ts             # Use case kalkulasi ringkasan dashboard
│   ├── data/
│   │   └── home/
│   │       └── home-dashboard-repository-impl.ts         # Implementasi repository dengan fallback offline aman
│   └── presentation/
│       └── home/
│           ├── home-dashboard.tsx                        # Komponen utama Home Dashboard 1:1 mobile
│           ├── examination-carousel.tsx                  # Carousel 3 kartu: Lab, Kulit, Luka
│           ├── home-reminder-card.tsx                    # Kartu pengingat & streak 7 hari
│           └── server-config-dialog.tsx                  # Dialog info server & konektivitas
└── tests/
    └── unit/
        └── home/
            ├── home-usecases.test.ts                     # Unit test domain & data layer
            ├── home-dashboard.test.tsx                   # Unit test komponen presentasi HomeDashboard
            └── app-page.test.tsx                         # Unit test rute /app terbungkus AppShell
```

---

## Checklist Eksekusi TDD

### Task 1: Domain & Data — Ringkasan Dashboard Pasien

- [ ] Tulis test di `web/tests/unit/home/home-usecases.test.ts`:
  - Verifikasi pembuatan entitas default ringkasan dashboard saat data lokal kosong.
  - Verifikasi kalkulasi streak kepatuhan dari log pengingat.
  - Verifikasi penentuan pengingat berikutnya (*next occurrence*).
- [ ] Implementasikan `web/src/domain/entities/home-dashboard.ts`.
- [ ] Implementasikan `web/src/domain/repositories/home-dashboard-repository.ts`.
- [ ] Implementasikan `web/src/domain/usecases/get-home-dashboard-summary.ts`.
- [ ] Implementasikan `web/src/data/home/home-dashboard-repository-impl.ts`.
- [ ] Jalankan `npm test tests/unit/home/home-usecases.test.ts` hingga PASS.

### Task 2: Komponen Presentasi — Carousel Pemeriksaan (`ExaminationCarousel`)

- [ ] Tulis test di `web/tests/unit/home/examination-carousel.test.tsx`:
  - Render 3 kartu: `Hasil lab` (Foto atau dokumen), `Kulit` (Tinjau foto kulit), `Luka` (Pantau kondisi luka).
  - Tautan ke rute masing-masing: `/app/pindai?tab=lab`, `/app/pindai?tab=derma`, `/app/pindai?tab=luka`.
  - Double bezel dan ikon yang tepat (`biotech`, `face/skin`, `healing/bandage`).
- [ ] Implementasikan `web/src/presentation/home/examination-carousel.tsx`.
- [ ] Jalankan `npm test tests/unit/home/examination-carousel.test.tsx` hingga PASS.

### Task 3: Komponen Presentasi — Kartu Pengingat & Kepatuhan (`HomeReminderCard`)

- [ ] Tulis test di `web/tests/unit/home/home-reminder-card.test.tsx`:
  - Header dengan ikon alarm, judul "Jadwal Perawatan & Obat", subjudul "Obat, perawatan, dan riwayat".
  - Status badge: "Belum ada jadwal" saat kosong, atau "${N} Terjadwal".
  - Tampilan visualizer streak 7 hari dengan indikator kepatuhan.
  - Tautan ke `/app/pengingat`.
- [ ] Implementasikan `web/src/presentation/home/home-reminder-card.tsx`.
- [ ] Jalankan `npm test tests/unit/home/home-reminder-card.test.tsx` hingga PASS.

### Task 4: Komponen Presentasi — Dialog Konfigurasi Server (`ServerConfigDialog`)

- [ ] Tulis test di `web/tests/unit/home/server-config-dialog.test.tsx`:
  - Render dialog konfigurasi endpoint backend Hugging Face / proxy.
  - Validasi URL dan tombol simpan / tutup.
- [ ] Implementasikan `web/src/presentation/home/server-config-dialog.tsx`.
- [ ] Jalankan `npm test tests/unit/home/server-config-dialog.test.tsx` hingga PASS.

### Task 5: Komponen Utama Dashboard (`HomeDashboard`)

- [ ] Tulis test di `web/tests/unit/home/home-dashboard.test.tsx`:
  - Eyebrow badge `RUANG KESEHATAN ANDA`.
  - Header `Apa yang Anda\nbutuhkan hari ini?`.
  - Kartu Chat Hero teal gradient dengan tombol `Buka konsultasi` -> `/app/chat`.
  - Kartu Bantuan Darurat SOS red-tinted dengan hotline 119 -> `/sos`.
  - Bagian `Pemeriksaan` dengan 3 kartu.
  - Kartu `Cari layanan kesehatan` -> `/app/radar`.
  - Kartu `Jadwal Perawatan & Obat` -> `/app/pengingat`.
  - Kartu `Catatan kesehatan` (SOAP) -> `/app/catatan`.
  - Disclaimer medis resmi pada footer.
- [ ] Implementasikan `web/src/presentation/home/home-dashboard.tsx`.
- [ ] Jalankan `npm test tests/unit/home/home-dashboard.test.tsx` hingga PASS.

### Task 6: Rute Terproteksi `/app` (`web/src/app/app/page.tsx`)

- [ ] Tulis test di `web/tests/unit/home/app-page.test.tsx`:
  - Rute `/app` dirender di dalam `AppShell` dengan `activeTab="home"`.
  - Menampilkan seluruh kartu aksi dan komponen dashboard.
- [ ] Implementasikan `web/src/app/app/page.tsx`.
- [ ] Jalankan `npm test tests/unit/home/app-page.test.tsx` hingga PASS.

### Task 7: Verifikasi Menyeluruh & Build Produksi

- [ ] Jalankan seluruh pipeline verifikasi:
  ```bash
  cd web && npm run verify
  cd web && npm run build
  ```
- [ ] Pastikan rute `/app` ter-prerender dan terproteksi middleware dengan 100% tes unit lulus.
