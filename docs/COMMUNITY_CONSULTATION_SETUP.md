# Komunitas dan konsultasi video

## Yang sudah disiapkan di proyek Supabase `health-one`

- `scripts/migration_community_consultation.sql` dijalankan pada 1 Desember 2026.
- Bucket `community-media` publik untuk foto forum; ukuran maksimum 5 MB, JPEG/PNG/WebP. Unggahan hanya melalui backend.
- Bucket `doctor-credentials` privat untuk bukti kewenangan dokter; ukuran maksimum 5 MB, JPEG. Akses unduh hanya melalui endpoint admin yang terautentikasi.
- Akun aplikasi pemilik yang telah dikonfirmasi ditetapkan sebagai admin awal. Identitasnya tidak dicatat dalam repositori.
- Uji unggah, unduh privat, akses publik, dan pembersihan berkas sintetis berhasil.

## Yang diperlukan sebelum video dapat dipakai

1. Buat akun Daily dan API key pada dashboard Daily. Simpan key sebagai secret `DAILY_API_KEY` **hanya di backend**; jangan masukkan ke web, Flutter, Git, atau chat.
2. Deploy backend, web, dan build Flutter yang memuat implementasi komunitas ini. Migrasi database sendiri tidak memperbarui kode yang sedang berjalan di hosting.
3. Masuk dengan akun admin awal pada `/app/admin`. Verifikasi identitas dan kewenangan dokter secara manual sebelum menyetujui pengajuan. Bukti unggahan saja tidak otomatis membuktikan bahwa pemegang akun adalah dokter berizin.
4. Setelah seorang dokter sah disetujui, uji dengan akun pasien demo: posting publik, foto, komentar, laporan, jadwal 20 menit, pemesanan, konfirmasi, pembatalan, lalu panggilan dua peserta pada waktu yang dijadwalkan. Gunakan data sintetis untuk uji ini.
5. Pantau penggunaan aktual di Daily. Kartu kapasitas admin menghitung perkiraan menit yang dipesan, bukan tagihan atau pemakaian aktual. Batas pemesanan 220 sesi per bulan adalah buffer aplikasi, bukan jaminan kuota paket Daily.

## Aturan akses

- Posting dan foto forum dapat dibaca semua pengunjung internet, termasuk saat penulis memilih nama anonim. Hindari informasi medis yang dapat mengidentifikasi seseorang.
- Jadwal dan permintaan konsultasi ditangani backend; hanya peserta janji yang dikonfirmasi memperoleh token ruang video. Token tersedia mulai 5 menit sebelum slot dan kedaluwarsa pada akhir 20 menit.
- Forum publik memerlukan moderasi aktif. Admin harus meninjau laporan dan memiliki prosedur untuk menangani penyalahgunaan sebelum mengundang pasien nyata.
