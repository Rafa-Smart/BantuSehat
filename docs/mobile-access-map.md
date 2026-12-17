# Peta Jalur Akses per Peran: Web vs Mobile (Flutter)

Dokumen ini menjawab: **dari layar awal, harus ketuk apa agar sampai ke sebuah fitur, dan apakah jalurnya sama dengan web.**
Setiap peran (tamu, pasien, dokter, admin) dianalisis dari sumber kode web, lalu dibandingkan dengan Flutter.

Sumber web: navigasi mobile (`< 1024 px`) di `web/src/presentation/components/floating-nav-dock.tsx` dan
`web/src/presentation/shell/adaptive-side-nav.tsx`, header di `web/src/presentation/shell/app-shell-sections.tsx`,
navbar publik di `web/src/presentation/landing/public-navbar.tsx`, kolom cari Beranda di
`web/src/presentation/home/use-patient-dashboard.ts`, dan tab admin di `web/src/presentation/community/admin-summary.tsx`.

Legenda:
- ✅ sama dengan web (label dan tujuan sama).
- ⚠ jalur ada, tapi beda dengan web (dijelaskan di kolom catatan).
- ❌ belum ada di Flutter.
- ❓ belum diverifikasi (tidak ditemukan di kode).

Catatan: web punya dua navigasi. Di layar **< 1024 px** (ponsel) dipakai dock bawah. Di layar **≥ 1024 px** dipakai sidebar. Aplikasi Flutter hanya untuk ponsel, jadi yang dijadikan acuan adalah dock dan header ponsel web.

---

## 1. Tamu (sebelum masuk)

Navbar publik web (`public-navbar.tsx`): Fitur · Cara kerja · Batasan medis · Panduan · Komunitas · Masuk · Daftar · Buka aplikasi · Bantuan darurat 119.

| Fitur | Web | Flutter: ketuk apa | Status | Catatan |
|---|---|---|---|---|
| Masuk | `/masuk` | Layar awal → kolom email & kata sandi → **Masuk** | ✅ | |
| Daftar | `/daftar` | Layar awal → **Belum punya akun? Daftar** | ✅ | |
| Pilih peran saat daftar | `/masuk?peran=dokter` | Saat daftar: **Pasien / Umum** atau **Dokter / Tenaga Medis** | ✅ | |
| Bantuan darurat 119 | `/sos` | Layar awal → **Buka bantuan darurat** (akses tanpa masuk) | ✅ | |
| Panduan | `/panduan` | Layar awal → **Panduan** (baru) | ✅ (baru) | |
| Perkenalan | `/perkenalan` | Layar awal → **Perkenalan BantuSehat** | ✅ | Web: navbar tidak punya tautan ini, hanya halaman. |
| Lupa kata sandi | `/lupa-sandi` | Layar awal → **Lupa kata sandi?** | ✅ | |
| Privasi & disclaimer | `/privasi`, `/disclaimer-medis` | Setelah masuk: Pengaturan → **Panduan, Privasi, & Disclaimer Medis**. Sebelum masuk: belum ada | ⚠ | Tamu belum bisa membuka privasi dan disclaimer. |
| Fitur, Cara kerja, Batasan medis | anchor di `/` | Belum ada padanan (Flutter tidak punya halaman landing) | ❌ | Isi setara ada di **Perkenalan**, tapi bukan layar yang sama. |
| Komunitas | `/komunitas` | Belum ada (Flutter butuh masuk) | ❓ | Belum diverifikasi apakah web mengizinkan tamu membaca komunitas. |

---

## 2. Pasien

### 2a. Dock bawah (ponsel)

Web (`DEFAULT_NAV_DESTINATIONS`): **Beranda · Chat AI · Chats · Pindai · Radar · Catatan**. Dua baris bila lebih dari 5 item.
Flutter sekarang memakai daftar yang sama, dengan urutan dan label yang sama.

| Item dock | Web | Flutter: ketuk apa | Status |
|---|---|---|---|
| Beranda | `/app` | Dock → **Beranda** | ✅ |
| Chat AI | `/app/chat` | Dock → **Chat AI** | ✅ |
| Chats | `/app/chats` | Dock → **Chats** (daftar pesan langsung) | ✅ |
| Pindai | `/app/pindai` | Dock → **Pindai** | ✅ |
| Radar | `/app/radar` | Dock → **Radar** | ✅ |
| Catatan | `/app/catatan` | Dock → **Catatan** | ✅ |

### 2b. Header (ponsel)

Web: **brand · 119 SOS · ⚙️** di setiap halaman pasien. "119 SOS" membuka panel hitung mundur SOS. ⚙️ membuka `/sos` (pengaturan & panduan SOS).

| Aksi header | Web | Flutter: ketuk apa | Status |
|---|---|---|---|
| 119 SOS | Panel hitung mundur (`manual_sos`) | **119 SOS** di Beranda dan di setiap halaman pasien | ✅ |
| Pengaturan & Panduan SOS | ⚙️ → `/sos` | ⚙️ di Beranda dan di setiap halaman pasien | ✅ |
| Notifikasi | Lonceng di sisi web (bukan header ponsel) | **Notifikasi** di header (ikon saja di layar < 360 px) | ⚠ | Web tidak punya lonceng di header ponsel. Flutter menambahkannya. |
| Akun / keluar | Tidak ada di header ponsel. Keluar ada di Pengaturan | Pengaturan → keluar | ✅ | Menu Akun di header hanya untuk dokter dan admin (sama dengan web yang tidak punya menu di header pasien). |

### 2c. Pencarian di Beranda

Web (`use-patient-dashboard.ts`): Dashboard · Skrining Kesehatan · Konsultasi Online · Obat & Pengingat · Riwayat Kesehatan · Jadwal · Komunitas · Pengaturan · Bantuan · Tes Mata · Tes Pendengaran · Diabetes Melitus · Demam Berdarah · Chat dengan Bino.
Flutter memakai daftar yang sama persis (ketuk **kolom cari** di Beranda).

| Item cari | Web | Flutter | Status |
|---|---|---|---|
| Komunitas | `/komunitas` | Beranda → cari **Komunitas** | ✅ |
| Pengaturan | `/app/pengaturan` | Beranda → cari **Pengaturan** | ✅ |
| Chat dengan Bino / Bantuan | `/app/chat` | Beranda → cari **Bantuan** atau **Chat dengan Bino** | ✅ |
| Diabetes Melitus | `/app/skrining?module=diabetes` | Beranda → cari **Diabetes Melitus** | ✅ |
| Demam Berdarah | `/app/skrining?module=dengue` | Beranda → cari **Demam Berdarah** | ✅ |
| Lainnya (Konsultasi Online, Obat & Pengingat, Riwayat, Jadwal, Tes Mata, Tes Pendengaran, Skrining Kesehatan) | sesuai nama | sesuai nama | ✅ |

### 2d. Beranda (kartu dan tautan)

| Fitur | Web | Flutter: ketuk apa | Status |
|---|---|---|---|
| Skrining | `/app/skrining` | Beranda → **Skrining** / **Mulai skrining** | ✅ |
| Deteksi dini | `/app/deteksi-dini` | Beranda → **Deteksi dini** / **Semua** | ✅ |
| Konsultasi | `/app/konsultasi` | Beranda → **Konsultasi** | ✅ |
| Pengingat obat | `/app/pengingat` | Beranda → **Pengingat obat** | ✅ |
| Tes penglihatan | `/app/tes-penglihatan` | Beranda → **Tes penglihatan** | ✅ |
| Tes pendengaran | `/app/tes-pendengaran` | Beranda → **Tes pendengaran** | ✅ |
| Detak jantung | `/app/detak-jantung` | Beranda → **Deteksi Dini** → **Detak Jantung** | ✅ |
| PIN dokter handshake | `/periksa` | Beranda → **Fitur BantuSehat lainnya** (ketuk untuk membuka) → **Tunjukkan PIN Sesi Dokter Handshake** | ⚠ | Web menaruhnya di Beranda. Flutter menaruhnya di bagian yang harus dibuka dulu. |

### 2e. Hub Deteksi Dini

Sama dengan daftar di versi sebelumnya (14 modul, semua ✅). Dibuka dari Beranda → **Deteksi dini**.

### 2f. Komunitas (layar dari dock Chat AI atau pencarian)

Web: `/komunitas` (halaman berdiri sendiri, **tanpa dock**). Flutter: tab Komunitas di dalam aplikasi, **dengan dock**. ⚠ Beda ini tetap ada.

| Fitur | Web | Flutter: ketuk apa | Status |
|---|---|---|---|
| Feed, filter | `/komunitas` | Beranda → cari **Komunitas** | ✅ |
| Pesan (DM) | `/app/chats` | Dock → **Chats** | ✅ |
| Cari dokter | halaman komunitas | Chip **Cari dokter** | ✅ |
| Profil saya | halaman komunitas | Chip **Profil saya** | ✅ |
| Konsultasi saya | halaman komunitas | Chip **Konsultasi saya** | ✅ |

### 2g. Konsultasi

| Fitur | Web | Flutter: ketuk apa | Status |
|---|---|---|---|
| Daftar konsultasi | `/app/konsultasi` | Beranda → **Konsultasi** | ✅ |
| Video / detail | `/app/konsultasi/[id]` | Konsultasi → **Masuk ruang video** atau **Jadwal** | ✅ |

---

## 3. Dokter

### 3a. Dock bawah (ponsel)

Web (`DOCTOR_SIDE_DESTINATIONS`): **Portal Dokter · Komunitas · Chats · Pengaturan**.
Flutter sekarang memakai daftar yang sama. Periksa PIN tidak lagi ada di dock karena web juga tidak menaruhnya di dock.

| Item dock | Web | Flutter: ketuk apa | Status |
|---|---|---|---|
| Portal Dokter | `/app/dokter` | Dock → **Portal Dokter** | ✅ |
| Komunitas | `/komunitas` | Dock → **Komunitas** | ✅ |
| Chats | `/app/chats` | Dock → **Chats** | ✅ |
| Pengaturan | `/app/pengaturan` | Dock → **Pengaturan** | ✅ |

### 3b. Fitur di dalam Portal Dokter

| Fitur | Web | Flutter: ketuk apa | Status | Catatan |
|---|---|---|---|---|
| Janji temu | `/app/dokter` | Portal Dokter → **Janji Temu (n)** | ✅ | |
| Slot jadwal | `/app/dokter` | Portal Dokter → **Slot Jadwal (n)** → **+ Tambah Slot Konsultasi (20 Menit)** | ✅ | |
| Masuk video | `/app/konsultasi/[id]` | Janji Temu → **Masuk Video** | ✅ | |
| Catatan medis | `/app/konsultasi/[id]` | Janji Temu → **Catatan** | ✅ | |
| Periksa PIN handshake pasien | `/periksa` | Portal Dokter → **Periksa PIN Handshake Pasien (/periksa)** | ✅ | Tidak lagi di dock. Web juga tidak punya tombol ini di dock dokter. |
| Pindai QR & riwayat SOAP | `/app/dokter` | Portal Dokter → **Pindai QR dan riwayat SOAP** | ✅ | |
| Buka SOAP dari tautan pasien | `/soap/share#token=…` | Portal Dokter → **Buka SOAP dari tautan pasien** → tempel tautan | ⚠ | Web buka langsung dari tautan. Flutter harus tempel manual. |
| Daftar sebagai dokter (dari viewer SOAP) | `/masuk?peran=dokter&mode=register` | Buka SOAP → **Daftar sebagai dokter** | ⚠ | Setelah daftar, kembali ke viewer. Web langsung ke Dashboard Dokter. Belum diuji di perangkat. |

---

## 4. Admin

### 4a. Dock bawah (ponsel)

Web (`ADMIN_SIDE_DESTINATIONS`): **Panel Admin · Pantau Komunitas · Pengaturan**.
Flutter: sama.

### 4b. Tab di Panel Admin

Web (`admin-summary.tsx`): **Verifikasi Dokter (n) · Dokter Aktif (n) · Moderasi Laporan (n) · Kapasitas & Log Audit**.
Flutter: sama, dengan urutan dan label yang sama. Tab "Kuota" dipindah ke dalam "Kapasitas & Log Audit", seperti web.

| Tab | Web | Flutter: ketuk apa | Status | Catatan |
|---|---|---|---|---|
| Verifikasi Dokter | `applications` | Panel Admin → **Verifikasi Dokter (n)** | ✅ | Hitungan = pengajuan berstatus menunggu. |
| Dokter Aktif | `doctors` | Panel Admin → **Dokter Aktif (n)** | ✅ | |
| Moderasi Laporan | `reports` | Panel Admin → **Moderasi Laporan (n)** | ⚠ | Hitungan Flutter = total laporan postingan + komentar. Web: laporan terbuka. Flutter belum punya status laporan. |
| Kapasitas & Log Audit | `audit` | Panel Admin → **Kapasitas & Log Audit** | ✅ | Kuota video dan log audit di satu tab. |

---

## 5. Sisa perbedaan yang belum ditutup

1. **Komunitas tanpa dock**: di web, `/komunitas` berdiri sendiri tanpa dock. Di Flutter, Komunitas tetap di dalam aplikasi dengan dock. Ini perbedaan tampilan, bukan jalur.
2. **Tautan SOAP langsung**: butuh App Links di domain web. Belum dikerjakan di Flutter.
3. **Pendaftaran dokter dari viewer SOAP**: belum diuji apakah Dashboard Dokter terbuka otomatis setelah daftar.
4. **Komunitas untuk tamu**: belum diverifikasi apakah web mengizinkannya. Flutter belum menyediakannya.
5. **Privasi dan disclaimer sebelum masuk**: Flutter baru tersedia setelah masuk. Web tersedia dari navbar.
6. **PIN dokter handshake di Beranda pasien**: Flutter sudah punya, tetapi di dalam "Fitur BantuSehat lainnya" yang harus dibuka dulu. Web langsung di Beranda.
7. **Laporan terbuka di tab Moderasi**: Flutter belum punya status laporan.
8. **Verifikasi di perangkat**: semua jalur di atas diverifikasi dari kode dan test, belum dari klik langsung di perangkat.
