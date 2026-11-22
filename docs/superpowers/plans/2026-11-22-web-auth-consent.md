# HEALTY Web — Plan 4: Layar Autentikasi & Persetujuan Privasi (Consent)

> **Untuk agen pelaksana:** WAJIB jalankan rencana ini tugas demi tugas menggunakan alur TDD (Test-Driven Development). Setiap tugas memakai checkbox (`- [ ]`) untuk pelacakan yang akurat.

**Tujuan:** Membangun seluruh subsistem antarmuka autentikasi pasien dan persetujuan privasi medis untuk **HEALTY (MediCore AI)** pada Next.js Web dengan paritas 1:1 terhadap Flutter mobile (`mobile/lib/presentation/screens/login_screen.dart` dan `privacy_consent_screen.dart`), standar keamanan UU PDP No. 27/2022, session cookies httpOnly, dan route middleware guard berkinerja tinggi.

**Arsitektur & Konvensi:**
- Lapisan domain: `web/src/domain/entities/patient-consent.ts`, `web/src/domain/repositories/patient-consent-repository.ts`, use cases.
- Lapisan data: `web/src/data/patient-consent/patient-consent-repository-impl.ts`.
- Lapisan presentasi: `web/src/presentation/auth/*`, `web/src/presentation/consent/*`.
- Rute Next.js App Router: `web/src/app/masuk/page.tsx`, `web/src/app/daftar/page.tsx`, `web/src/app/lupa-sandi/page.tsx`, `web/src/app/atur-ulang-sandi/page.tsx`, `web/src/app/consent/page.tsx`.
- Middleware proteksi rute: `web/src/middleware.ts`.
- Visual Parity: 100% menggunakan token visual dan komponen Plan 2 (`GlassBackdrop`, `FrostedGlassCard`, `ButtonInButton`, `icons`).
- Ponytail Architecture: Pure TypeScript, tanpa dependensi form pihak ketiga (no react-hook-form, no formik, no zod external bundle).

**Spec Terkait:** `docs/superpowers/specs/2026-11-22-nextjs-web-master-plan.md` (Fase 5: Layar Auth & Consent).

---

## Peta Berkas Baru & Modifikasi

```
web/
├── src/
│   ├── app/
│   │   ├── masuk/
│   │   │   └── page.tsx                                  # Halaman Login email & sandi
│   │   ├── daftar/
│   │   │   └── page.tsx                                  # Halaman Registrasi akun pasien
│   │   ├── lupa-sandi/
│   │   │   └── page.tsx                                  # Halaman Permohonan pemulihan sandi
│   │   ├── atur-ulang-sandi/
│   │   │   └── page.tsx                                  # Halaman Input kata sandi baru
│   │   └── consent/
│   │       └── page.tsx                                  # Layar persetujuan privasi 1:1 mobile
│   ├── domain/
│   │   ├── entities/
│   │   │   └── patient-consent.ts                        # Entity PatientConsent & PrivacyNoticeSection
│   │   ├── repositories/
│   │   │   └── patient-consent-repository.ts             # Interface IPatientConsentRepository
│   │   └── usecases/
│   │       ├── get-patient-consent.ts                    # Use case fetch status consent
│   │       ├── accept-patient-consent.ts                 # Use case rekam persetujuan
│   │       └── withdraw-patient-consent.ts               # Use case tarik persetujuan
│   ├── data/
│   │   └── patient-consent/
│   │       └── patient-consent-repository-impl.ts        # Implementasi repository via BFF proxy
│   ├── presentation/
│   │   ├── auth/
│   │   │   ├── login-form.tsx                            # Form login & toggle buat akun
│   │   │   ├── recover-password-form.tsx                 # Form permintaan email pemulihan
│   │   │   └── reset-password-form.tsx                   # Form kata sandi baru
│   │   └── consent/
│   │       └── consent-screen.tsx                        # Layar consent 1:1 mobile dengan 3 checkbox wajib
│   └── middleware.ts                                     # Next.js route guard untuk /app/* & /consent
└── tests/
    └── unit/
        ├── patient-consent-usecases.test.ts              # Unit test domain & data consent
        ├── auth/
        │   ├── login-form.test.tsx                       # Unit test LoginForm
        │   ├── auth-pages.test.tsx                       # Unit test halaman /masuk & /daftar
        │   └── password-recovery.test.tsx                # Unit test /lupa-sandi & /atur-ulang-sandi
        ├── consent/
        │   └── consent-screen.test.tsx                   # Unit test ConsentScreen & 3 checkbox gate
        └── middleware.test.ts                            # Unit test route protection middleware
```

---

## Checklist Eksekusi TDD

### Task 1: Domain & Data — Persetujuan Privasi Pasien (Consent)

- [x] Tulis test di `web/tests/unit/patient-consent-usecases.test.ts`:
  - Verifikasi pembacaan status consent dari backend dan fallback offline bila backend belum siap.
  - Verifikasi perekaman persetujuan dengan versi notice (`2026-11-11-v2`).
  - Verifikasi penarikan persetujuan (*withdraw*).
- [x] Implementasikan `web/src/domain/entities/patient-consent.ts`.
- [x] Implementasikan `web/src/domain/repositories/patient-consent-repository.ts`.
- [x] Implementasikan `web/src/domain/usecases/get-patient-consent.ts`, `accept-patient-consent.ts`, dan `withdraw-patient-consent.ts`.
- [x] Implementasikan `web/src/data/patient-consent/patient-consent-repository-impl.ts`.
- [x] Jalankan `npm test tests/unit/patient-consent-usecases.test.ts` hingga PASS.

### Task 2: Verifikasi BFF Proxy untuk Rute Privasi

- [x] Pastikan `web/src/core/network/upstream.ts` mengizinkan segmen `privacy/consent` dan `privacy/consent/withdraw`.
- [x] Tulis test di `web/tests/unit/privacy-upstream.test.ts`.
- [x] Jalankan `npm test tests/unit/privacy-upstream.test.ts` hingga PASS.

### Task 3: Komponen Presentasi Form Autentikasi (`LoginForm`)

- [x] Tulis test di `web/tests/unit/auth/login-form.test.tsx`:
  - Input email, input sandi, tombol sembunyikan/lihat sandi.
  - Validasi email berformat benar dan sandi minimal 6 karakter.
  - Pesan error dan notice banner saat autentikasi gagal/berhasil.
  - Tombol CTA masuk / buat akun baru dengan loading spinner.
  - Tautan ke `/lupa-sandi` dan tombol akses darurat 119 (`/sos`).
- [x] Implementasikan `web/src/presentation/auth/login-form.tsx`.
- [x] Jalankan `npm test tests/unit/auth/login-form.test.tsx` hingga PASS.

### Task 4: Halaman `/masuk` dan `/daftar`

- [x] Tulis test di `web/tests/unit/auth/auth-pages.test.tsx`:
  - `/masuk`: render form masuk dalam `FrostedGlassCard` ber-bezel ganda dan kanvas `GlassBackdrop`.
  - `/daftar`: render form pendaftaran akun baru dengan header "Buat akun Anda" dan link kembali ke login.
- [x] Implementasikan `web/src/app/masuk/page.tsx` dan `web/src/app/daftar/page.tsx`.
- [x] Jalankan `npm test tests/unit/auth/auth-pages.test.tsx` hingga PASS.

### Task 5: Halaman Pemulihan Sandi (`/lupa-sandi` & `/atur-ulang-sandi`)

- [x] Tulis test di `web/tests/unit/auth/password-recovery.test.tsx`:
  - Form pemulihan: input email, validasi email, pesan sukses pengiriman instruksi.
  - Form atur ulang: input kata sandi baru dan konfirmasi kata sandi baru.
- [x] Implementasikan `web/src/presentation/auth/recover-password-form.tsx` dan `web/src/presentation/auth/reset-password-form.tsx`.
- [x] Implementasikan `web/src/app/lupa-sandi/page.tsx` dan `web/src/app/atur-ulang-sandi/page.tsx`.
- [x] Jalankan `npm test tests/unit/auth/password-recovery.test.tsx` hingga PASS.

### Task 6: Komponen & Halaman Persetujuan Privasi (`/consent`)

- [x] Tulis test di `web/tests/unit/consent/consent-screen.test.tsx`:
  - Menampilkan judul "Pemberitahuan & Persetujuan Privasi", versi notice, dan status badge.
  - Menampilkan 5 pasal pemberitahuan privasi (Data yang diproses, Penyimpanan & penghapusan, Pemrosesan AI, Lokasi Radar, Batasan kesehatan).
  - Gerbang 3 Checkbox Wajib (semua wajib dicentang untuk mengaktifkan tombol *Setujui & Lanjutkan*):
    1. Membaca pemberitahuan privasi.
    2. Menyetujui pemrosesan data kesehatan.
    3. Memahami AI sebagai CDSS dan bukan diagnosis dokter.
  - Tombol aksi: Keluar Akun, dialog Hapus Akun permanen (konfirmasi ketik "HAPUS AKUN"), dan tombol darurat 119 SOS.
- [x] Implementasikan `web/src/presentation/consent/consent-screen.tsx`.
- [x] Implementasikan `web/src/app/consent/page.tsx`.
- [x] Jalankan `npm test tests/unit/consent/consent-screen.test.tsx` hingga PASS.

### Task 7: Next.js Middleware Penjaga Rute (`web/src/middleware.ts`)

- [x] Tulis test di `web/tests/unit/middleware.test.ts`:
  - Rute publik (`/`, `/panduan`, `/privasi`, `/disclaimer-medis`, `/sos`, `/masuk`, `/daftar`, `/lupa-sandi`, `/internal/uikit`, static assets) selalu lolos tanpa proteksi.
  - Rute privat `/app/*`: bila cookie sesi tidak ada, lakukan redirect ke `/masuk?redirect=...`.
  - Bila sudah login dan mengunjungi `/masuk` atau `/daftar`, lakukan redirect ke `/app`.
- [x] Implementasikan `web/src/middleware.ts`.
- [x] Jalankan `npm test tests/unit/middleware.test.ts` hingga PASS.

### Task 8: Verifikasi Menyeluruh & Build Produksi

- [x] Jalankan seluruh pipeline verifikasi:
  ```bash
  cd web && npm run verify
  cd web && npm run build
  ```
- [x] Pastikan 100% tes unit lulus, ESLint bersih, TypeScript valid, dan rute auth/consent berfungsi optimal.
