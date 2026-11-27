# Rencana audit dan redesign HEALTY — Web & Flutter

Status: perencanaan dan audit statis awal; belum merupakan hasil pengujian visual seluruh halaman. Tidak ada perubahan UI pada tahap ini.

## Tujuan dan arah desain
Satu bahasa desain untuk seluruh produk: Soft Structuralism, kanvas terang, navy sebagai warna utama, Outfit yang sudah dipakai kedua platform, kartu dengan lapisan luar/dalam dan bayangan lembut. Bento asimetris hanya untuk beranda; formulir, chat, dan rekam medis mengikuti urutan baca sederhana. Di layar kecil semua kolom kembali menjadi satu kolom. Konsisten berarti token, komponen, hierarki dan perilaku sama, sementara susunan mengikuti tugas dan ukuran layar.

Skill: /home/rafasmart/.agents/skills/high-end-visual-design/SKILL.md.
Adaptasi untuk aplikasi kesehatan: ruang besar dan judul besar pada halaman pengantar; layar tugas memakai kepadatan yang mudah dibaca. Animasi tidak menunda akses informasi atau tindakan darurat. Preferensi pengurangan gerak selalu dihormati.

## Temuan awal berbasis kode
- Warna Web di web/src/core/theme/tokens.css dihasilkan dari mobile/lib/core/theme/app_colors.dart. Perubahan warna harus melalui sumber dan generator, bukan mengedit file hasil generasi.
- Outfit sudah digunakan kedua platform. Pertahankan identitas ini dan seragamkan skala ukuran/bobot.
- SOS Web memakai kanvas slate gelap, shadow-xl, dan gaya lokal yang berbeda dari kanvas klinis global. Audit kontras semua state sebelum menyelaraskan.
- Komponen SOAP menggunakan kelas seperti text-sky600, bg-sky50, text-amber700. Cocokkan dengan token/kustom CSS yang tersedia dan CSS hasil build; kemungkinan kelas tidak menghasilkan warna yang dimaksud.
- Auth recovery/reset dan consent masih memakai shadow-md dan radius berbeda dengan halaman login baru.
- Label home_clone_screen.dart masih berukuran 10–10,5 dan sejumlah teks memakai ellipsis. Evaluasi keterbacaan serta jangan potong informasi klinis penting.
- AppShell, navigasi adaptif, modal dan bottom sheet perlu diperiksa bersama; padding lokal tiap halaman dapat menambah ruang atau menyebabkan konten tertutup.
- Temuan pola kode belum membuktikan overflow atau rasio kontras pada perangkat. Status lulus baru diberikan setelah inspeksi render.

## Prinsip UX dan kriteria penerimaan
1. Hierarki jelas: judul, konteks, isi, lalu aksi utama. Satu aksi utama dominan per bagian tugas.
2. Teks utama 16px/sp sebagai titik awal, label sekunder cukup besar; informasi klinis tidak dibatasi ellipsis.
3. Target kontras teks normal >=4,5:1, teks besar dan kontrol >=3:1; status selalu punya teks/ikon selain warna.
4. Target sentuh >=44px Web dan >=48dp Flutter; fokus keyboard terlihat, label input permanen, urutan fokus logis.
5. Tidak ada scroll horizontal halaman. Tabel/peta boleh memiliki area scroll tersendiri dengan petunjuk.
6. Dialog memiliki judul, batas tinggi viewport, area scroll, fokus terkunci dan kembali ke pemicu. Flutter menghormati SafeArea dan keyboard inset.
7. Semua fitur punya loading, kosong, berhasil, error, retry dan disabled yang terbaca. Data riwayat tetap berasal dari backend.
8. Navigasi aktif, kembali, dan konteks skrining/chat/SOAP konsisten. Pergantian akun tidak membingungkan pemilik data.
9. Gerak memakai transform/opacity dan kurva khusus; hindari blur pada isi yang discroll. Reduced motion tidak menyembunyikan isi.
10. Informasi darurat dan aksi hapus akun mempunyai hierarki khusus yang tetap jelas dalam sistem visual sama.

## Urutan implementasi
### Tahap 1 — Audit visual terukur (P0)
Buka seluruh route/screen di bawah, petakan komponen yang benar-benar dirender termasuk alias dan navigasi programatis. Ambil screenshot sebelum, catat viewport, state, gejala, file, severity dan perbaikan. Periksa Web 320/360/390/768/1024/1440px dan zoom 200%; Flutter ponsel kecil, normal, tablet, landscape, teks 1,0/1,3/2,0, keyboard terbuka serta kontras tinggi. Gunakan akun pengujian untuk route terlindungi; jangan menambahkan data dummy ke produk.

### Tahap 2 — Fondasi bersama (P0)
Rapikan token semantik warna, pasangan foreground/background, tipografi, spacing, radius, shadow dan layer. Buat standar PageHeader, Section, SurfaceCard berlapis, Button, Input, StatusBadge, EmptyState, ErrorState, Dialog/Sheet dan HistoryList pada kedua platform. Dokumentasikan padanan Web–Flutter. Gunakan UI kit untuk seluruh state sebelum migrasi halaman.

### Tahap 3 — Shell dan navigasi (P0)
Seragamkan lebar konten, gutter, sidebar/dock, header, SafeArea dan ruang bawah. Perbaiki overflow dengan min-width:0, wrapping dan layout adaptif pada sumber masalah. Jangan memakai overflow:hidden global untuk menyembunyikan kerusakan.

### Tahap 4 — Alur klinis utama (P0)
Skrining katalog/interview/hasil/riwayat → scanner → chat dan riwayat → SOAP dan riwayat → handshake dokter. Chat: composer aman dari keyboard/dock, pesan panjang dan markdown terbaca. SOAP: hierarki S/O/A/P, sumber konteks, tanggal/jam dan ekspor jelas. Riwayat memakai pola list dan pemilihan yang sama.

### Tahap 5 — Semua halaman pendukung (P1)
Radar/peta, pengingat, profil/multiakun, SOS/ICE, auth/consent, portal dokter, panduan/privasi/disclaimer dan landing. Selaraskan warna, layout dan interaksi; pertahankan penekanan khusus untuk keadaan darurat. Alias route diperiksa tujuan redirect dan tidak membuat desain ganda.

### Tahap 6 — Validasi akhir (P0)
Bandingkan screenshot sebelum/sesudah seluruh inventaris, periksa overflow, kontras, keyboard, screen reader, teks panjang, data kosong/banyak dan reduced motion. Jalankan flutter analyze, flutter test, lint/typecheck/test/build Web serta regresi backend yang diwajibkan proyek. Catat kegagalan dan hambatan akses secara eksplisit. Selesai bila setiap halaman/state punya bukti pemeriksaan, semua masalah P0/P1 ditutup, dan alur data asli tetap berfungsi.

## Inventaris Web
Seluruh page.tsx yang ditemukan; route API bukan halaman visual. Status awal seluruhnya: menunggu audit render. Prioritas di atas menentukan urutan.

| Route | Sumber |
|---|---|
| `/app/catatan` | `web/src/app/app/catatan/page.tsx` |
| `/app/chat` | `web/src/app/app/chat/page.tsx` |
| `/app` | `web/src/app/app/page.tsx` |
| `/app/pengaturan` | `web/src/app/app/pengaturan/page.tsx` |
| `/app/pengingat` | `web/src/app/app/pengingat/page.tsx` |
| `/app/pindai` | `web/src/app/app/pindai/page.tsx` |
| `/app/radar` | `web/src/app/app/radar/page.tsx` |
| `/app/scan` | `web/src/app/app/scan/page.tsx` |
| `/app/skrining` | `web/src/app/app/skrining/page.tsx` |
| `/atur-ulang-sandi` | `web/src/app/atur-ulang-sandi/page.tsx` |
| `/consent` | `web/src/app/consent/page.tsx` |
| `/daftar` | `web/src/app/daftar/page.tsx` |
| `/disclaimer-medis` | `web/src/app/disclaimer-medis/page.tsx` |
| `/internal/uikit` | `web/src/app/internal/uikit/page.tsx` |
| `/login` | `web/src/app/login/page.tsx` |
| `/lupa-sandi` | `web/src/app/lupa-sandi/page.tsx` |
| `/masuk` | `web/src/app/masuk/page.tsx` |
| `/` | `web/src/app/page.tsx` |
| `/panduan` | `web/src/app/panduan/page.tsx` |
| `/periksa` | `web/src/app/periksa/page.tsx` |
| `/privasi` | `web/src/app/privasi/page.tsx` |
| `/sos` | `web/src/app/sos/page.tsx` |

## Inventaris Flutter
Screen source yang ditemukan; konfirmasi screen aktif, varian lama, modal dan navigasi di main.dart sebelum mengubah. Status awal: menunggu audit render.

- `mobile/lib/presentation/screens/chat_screen.dart`
- `mobile/lib/presentation/screens/clinical_info_screen.dart`
- `mobile/lib/presentation/screens/emergency_sos_screen.dart`
- `mobile/lib/presentation/screens/home_clone_screen.dart`
- `mobile/lib/presentation/screens/home_screen.dart`
- `mobile/lib/presentation/screens/login_screen.dart`
- `mobile/lib/presentation/screens/password_reset_screen.dart`
- `mobile/lib/presentation/screens/privacy_consent_screen.dart`
- `mobile/lib/presentation/screens/profile_settings_screen.dart`
- `mobile/lib/presentation/screens/radar_screen.dart`
- `mobile/lib/presentation/screens/reminder_screen.dart`
- `mobile/lib/presentation/screens/scanner_hub_screen.dart`
- `mobile/lib/presentation/screens/screening_history_screen.dart`
- `mobile/lib/presentation/screens/screening_interview_screen.dart`
- `mobile/lib/presentation/screens/screening_result_screen.dart`
- `mobile/lib/presentation/screens/soap_rme_screen.dart`

## Format pencatatan hasil per halaman
Route/screen | state | viewport/text scale | screenshot | masalah teramati | severity | komponen pemilik | perbaikan | bukti setelah.

P0: informasi/aksi tidak terbaca atau tidak dapat diakses. P1: overflow, navigasi membingungkan, inkonsistensi besar. P2: penyempurnaan estetika dan animasi.

## Batas perubahan
Pertahankan perubahan fitur yang sudah ada di working tree. Tidak mengubah kontrak API/data atau menyentuh file rahasia untuk pekerjaan visual. Implementasi dilakukan setelah tahap perencanaan yang diminta pengguna ini.

## Pelaksanaan pertama
- Normalisasi nama utility warna lama pada komponen SOAP, scanner, radar dan komponen terkait ke token Tailwind yang tersedia.
- Kartu bersama memakai permukaan lebih opak; tombol Web membungkus label panjang dan memakai bentuk pill seperti Flutter. Header Flutter tidak membatasi judul dua baris dan deskripsi dinaikkan ke 14sp.
- Warna onSecondary Flutter diubah ke navy agar terbaca di latar sky; bodyLarge menjadi 16sp dan bodyMedium 14sp.
- Shell Web menerima min-width:0; tinggi chat menyesuaikan ruang viewport; riwayat SOAP membungkus keluhan/ringkasan; dialog diberi batas tinggi viewport pada base stylesheet.
- SOS Web diselaraskan ke kanvas terang dengan kartu putih dan teks navy; CTA darurat tetap merah dan ditumpuk pada layar kecil. Form pemulihan/reset sandi diselaraskan dengan tombol utama.
- Pemeriksaan browser: SOS sempat dirender sebelum migrasi tema terang terakhir. SOAP mengarah ke login. Belum ada bukti screenshot final untuk semua route/state.
- Flutter analyze: lulus. Flutter test: 137 lulus, termasuk layout layar kecil dan teks besar.
- Backend pytest: 299 lulus, 14 gagal, 177 subtests lulus. Kegagalan mencakup Supabase handshake HTTP 400, aturan arsitektur/logging, serta perubahan kontrak SOAP kosong. Backend tidak diedit dalam pekerjaan visual ini.
- Keterbatasan: tidak ada emulator/perangkat Android terdeteksi; route klinis Web memerlukan login. Audit render penuh pada matriks perangkat masih terbuka. Jangan menandai rencana redesign menyeluruh selesai berdasarkan perubahan fondasi ini.

### Lanjutan implementasi
- Label lokal 9–11,5sp pada layar Flutter dinaikkan menjadi 12sp, termasuk skrining, scanner, radar, profil, dan SOAP.
- Tema SOS Web kini juga menyelaraskan isi profil ICE, petunjuk P3K, form edit, dan pasangan warna teks/latar.
- Dialog ICE mempunyai nama aksesibel dan tombol tutup berlabel. Batas scroll dialog dibedakan dari overlay layar penuh.
- Web: lint dan typecheck lulus; 459 test pada 102 file lulus setelah dua ekspektasi gaya lama diperbarui. tokens:check lulus.
- Flutter setelah pembesaran label: analyze lulus; suite menghasilkan 136 lulus dan satu test filter dengan tap di luar area terlihat. Test diperbaiki untuk ensureVisible sebelum tap; hasil ulang dicatat berikutnya.
- Audit browser lanjutan terhambat timeout alat browser; halaman klinis masih menunggu login pengguna. Redesign seluruh halaman belum ditandai selesai.
- Hasil akhir pemeriksaan lanjutan: test filter skrining yang diperbaiki lulus saat dijalankan ulang; 136 test lainnya lulus pada suite sebelumnya. Build produksi Web lulus, 36 halaman berhasil dihasilkan. Peringatan build: konvensi middleware deprecated dan localStorage eksperimental saat prerender.
