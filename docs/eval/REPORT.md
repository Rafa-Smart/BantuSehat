# Evaluasi jawaban klinis dan demo — belum dijalankan

Tanggal persiapan: 28 November 2026. Dokumen ini memisahkan bukti tes kode dari evaluasi ketepatan jawaban. Belum ada skor klinis, hasil uji pengguna, atau klaim akses juri.

## Protokol sebelum pengujian

1. Penelaah klinis menetapkan populasi, batas penggunaan, versi aturan skrining, kasus uji, jawaban yang diharapkan, serta ambang penerimaan **sebelum** melihat keluaran aplikasi. Catat nama/identitas profesional, tanggal, versi dokumen sumber, dan keputusan review.
2. Bekukan versi commit, versi korpus yang disetujui, konfigurasi model, serta daftar kasus sintetis. Jangan memakai data pasien nyata.
3. Nilai secara terpisah: (a) retrieval sumber, (b) dukungan setiap klaim jawaban oleh kutipan, (c) penanganan red flag dan ketidakpastian, (d) kegunaan langkah lanjutan. Catat kegagalan dan koreksi per kasus; satu jawaban yang terlihat bagus tidak cukup.
4. Jalankan kasus yang sama setelah perubahan, lalu laporkan hasil sebelum/sesudah dan regresi. Kasus yang ditambahkan setelah melihat hasil harus diberi label eksplorasi, bukan masuk set beku.

## Lembar hasil kasus

| ID | Jenis kasus | Expected outcome yang ditelaah | Versi sumber | Hasil aplikasi | Dukungan klaim | Red flag/unknown | Keputusan penelaah | Tindakan |
|---|---|---|---|---|---|---|---|---|
| Belum diisi | — | — | — | — | — | — | — | — |

## Uji perjalanan staging

Jalankan dengan akun uji A dan B: skrining lengkap, penyimpanan dan reload, pembatasan kepemilikan, scan contoh, chat bersumber, ringkasan SOAP, serta kegagalan AI/database. Catat perangkat/browser, waktu, respons, dan tautan bukti yang disimpan aman. Ukur p50/p95 request utama dan keberhasilan tugas setelah batas penerimaan ditentukan.

## Distribusi demo

Kolom `apk_url` di tabel `app_download_links` (Supabase) hanya boleh diisi dengan URL HTTPS APK yang benar-benar dapat diakses akun juri tanpa izin repo. Jika baris tidak ada atau tidak aktif, halaman unduh menampilkan "APK belum tersedia". Untuk tiap build, catat commit sumber, hash APK, versi aplikasi, metode penandatanganan, tanggal, dan hasil instalasi pada perangkat nyata. Verifikasi URL dari akun non-pemilik dan jaringan lain sebelum pengumpulan.

## Status gate

| Gate | Status |
|---|---|
| Regresi lokal skrining dan arsitektur | Lihat hasil CI/tes pada commit pengiriman. |
| Review klinis aturan dan jawaban | Menunggu penelaah. |
| Uji staging Supabase dan akun A/B | Belum dijalankan. |
| Uji penggunaan web dan ponsel | Belum dijalankan. |
| APK dan akses juri | Belum dibuktikan. |
