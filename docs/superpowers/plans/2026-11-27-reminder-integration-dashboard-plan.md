# Rencana Integrasi Pengingat Lintas Platform

## Tujuan

Jadwal pengingat yang dibuat manual atau dari fitur klinis tersimpan pada model yang dapat disinkronkan, ditampilkan konsisten pada dashboard, dan memanfaatkan notifikasi lokal perangkat secara sesuai kemampuan platform.

## Kondisi awal

- Flutter sudah menyimpan pengingat lokal per pasien, mengirim perubahan ke `POST /api/v1/reminders/sync`, menjadwalkan alarm Android, serta memperbarui widget Android.
- Sinkronisasi Flutter saat ini dipanggil manual dari halaman pengingat; perubahan jadwal dan log belum otomatis mendorong sync.
- Web menyimpan jadwal dan log di `localStorage`; endpoint BFF `/api/healty/reminders/sync` dapat meneruskan request autentik ke API.
- Web meminta izin notifikasi dan mengirim notifikasi uji, tetapi belum memicu notifikasi untuk jadwal pengingat.
- Dashboard Web sudah menampilkan satu pengingat berikutnya; perlu diperluas agar beberapa jadwal terdekat tampak langsung.

## Rencana eksekusi

1. Tambahkan adapter sinkronisasi Web terhadap endpoint backend yang sama, dengan pemetaan field dan status sesuai schema API, merge jadwal aktif dari server, serta fallback offline.
2. Simpan pengingat yang dihapus sebagai tombstone nonaktif supaya perubahan dapat tersinkronkan ke Flutter/backend.
3. Tambahkan scheduler notifikasi browser ketika halaman aplikasi terbuka, deduplikasi pengiriman per jadwal, dan penjelasan bahwa notifikasi latar belakang memerlukan PWA/push yang tidak disediakan browser biasa.
4. Tampilkan hingga tiga slot jadwal aktif berikutnya di kartu dashboard, termasuk jam, jenis, dan instruksi ringkas.
5. Jadikan Flutter mencoba sinkronisasi setelah perubahan lokal dan setelah pemuatan jadwal, tanpa menggagalkan penyimpanan offline. Pertahankan AlarmManager/widget sebagai kanal native utama.
6. Perjelas alur izin Android: minta izin notifikasi, arahkan ke izin alarm presisi bila dibutuhkan, lalu jadwalkan ulang saat aplikasi kembali aktif.

## Batas keselamatan dan produk

- Saran AI tetap harus dikonfirmasi pengguna sebelum jadwal dibuat.
- Browser tidak menjamin alarm saat situs/tab ditutup; jangan menyatakan notifikasi Web aktif di latar belakang tanpa Push API dan service worker yang terpasang.
- Sumber backend saat ini hanya menerima `manual`, `triage_chat`, dan `wound_scan`; sumber fitur lain harus dipetakan ke kategori yang sudah didukung sampai schema backend diperluas.
- Sinkronisasi lintas perangkat mengandalkan sesi login dan consent backend; saat tidak tersedia, jadwal lokal tetap bisa dibaca dan diubah.

## Verifikasi

- Tinjau diff dan jalankan typecheck/lint yang relevan bila dependency lokal tersedia.
- Verifikasi pemetaan request/response, fallback saat offline, penanda hapus nonaktif, dan tampilan dashboard untuk lebih dari satu jam pengingat.
- Device QA Android tetap diperlukan untuk izin notifikasi, izin exact alarm, reboot, serta penempatan widget launcher.

## Implementasi pada sesi ini

- Web mengirim jadwal dan log ke endpoint BFF yang meneruskan request dengan sesi server; jadwal aktif dari server digabungkan ke cache lokal.
- Pengingat Web disimpan pada key per akun aktif. Data lama hanya dimigrasikan otomatis jika vault berisi satu akun, karena pemilik key global lama tidak dapat diketahui dengan aman saat ada beberapa akun.
- Web melakukan polling notifikasi saat aplikasi terbuka, mencatat pengiriman agar tidak berulang, dan menampilkan batasan browser pada halaman pengingat.
- Flutter menarik jadwal server saat halaman pengingat dibuka dan sesudah pergantian akun; perubahan lokal dijadwalkan untuk sync latar belakang. Penghapusan disimpan nonaktif sebagai tombstone.
- Izin alarm presisi Android sekarang menunggu sampai pengguna kembali dari Settings sebelum proses penyimpanan melanjutkan.
- Dashboard Web menampilkan sampai tiga waktu pengingat terdekat dan menyegarkan kartu setelah jadwal berubah.
