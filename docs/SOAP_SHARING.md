# Berbagi SOAP pasien dengan QR dan konsultasi video

## Perilaku produk

- Riwayat SOAP pasien memuat setiap dokumen tersimpan. Pasien memilih satu dokumen, lalu menekan **Bagikan**. Sistem membuat satu tautan HTTPS dan QR per SOAP. Kamera biasa atau Google Lens membuka halaman `/soap/share` tanpa login.
- Siapa pun yang memegang QR dapat membaca seluruh isi SOAP dan identitas yang tersimpan dalam SOAP sampai pasien menekan **Cabut akses**. Membuat QR baru untuk SOAP yang sama membatalkan QR sebelumnya. QR tidak kedaluwarsa berdasarkan waktu.
- Dokter terdaftar menekan **Simpan ke riwayat** pada halaman SOAP. Dokter baru dapat mendaftar dari halaman itu; token disimpan sementara di tab browser dan SOAP disalin ke riwayat setelah dokter melengkapi pengajuan profesinya. Salinan diambil pada waktu simpan, tetap ada setelah QR dicabut, dan dapat dibuka kembali dari dashboard dokter.
- Dokter dalam konsultasi video dapat menerima SOAP lewat tombol **Kirim SOAP** milik pasien. Pengiriman ini tidak membuat QR publik. Dokter dapat melihat SOAP selama status janji `confirmed` dan jendela video masih aktif; jika belum disimpan, akses berakhir saat janji ditandai selesai atau slot berakhir. Salinan yang disimpan tetap ada.
- PIN/handshake 10 menit tetap berlaku untuk alur skrining, kunjungan, resep, dan pengingat. Tombol handshake di layar SOAP web dan mobile diganti dengan berbagi QR.
- Layar pasien dan dokter tersedia di web dan Flutter. Dashboard dokter menyediakan pemindai kamera QR, masukan tautan manual, dan riwayat salinan.

## Arsitektur dan penyimpanan

- Domain: `BaseSoapShareRepository` mendefinisikan operasi berbagi, salinan, dan akses sesi.
- Application: `ShareSoapRecordUseCase` memverifikasi kepemilikan SOAP, status QR, peran dokter, serta status/jadwal konsultasi.
- Infrastructure: `SupabaseSoapShareRepository` menyimpan hash SHA-256 token QR, status pencabutan, dan snapshot dokter di Supabase. Token mentah hanya dikembalikan sekali ke pasien. Salinan dokter memakai ID deterministik agar tombol simpan berulang tidak membuat duplikat.
- Presentation: endpoint `/api/v1/soap/history/{id}/share`, `/api/v1/soap/share/{token}`, `/api/v1/soap/doctor/history`, dan `/api/v1/soap/session/{appointment_id}` dipakai oleh web dan mobile. Halaman publik diberi `noindex`, `no-store`, dan `no-referrer`.

## Penerapan

1. Jalankan `scripts/migration_soap_sharing.sql` pada proyek Supabase yang sama dengan backend, setelah migrasi SOAP dan konsultasi komunitas.
2. Deploy backend dan web dari commit yang sama. Pastikan `PUBLIC_WEB_URL` mengarah ke origin web HTTPS yang dapat dibuka di perangkat pasien maupun dokter; QR berisi URL origin ini.
3. Rilis aplikasi Flutter dengan konfigurasi backend yang sesuai. Kamera pada platform target harus diizinkan untuk pemindaian.
4. Uji dengan dua akun terpisah: pasien membuat QR, pengunjung anonim membuka Google Lens, dokter menyimpan salinan, pasien mencabut QR, dan salinan dokter tetap dapat dibuka. Uji juga pengiriman privat di slot video dan akhir sesi.

## Batasan dan masalah yang perlu ditangani sebelum klaim rilis penuh

- Data SOAP saat ini hanya menyimpan **NIK yang dimasking**. Nama, usia, dan jenis kelamin tampil, tetapi NIK lengkap yang diminta untuk “identitas lengkap” tidak tersedia pada model sumber. Perlu keputusan produk dan perluasan penyimpanan yang sesuai sebelum menampilkan NIK penuh.
- QR adalah bearer link yang dapat diteruskan kepada siapa pun. Pencabutan menghentikan pembacaan berikutnya, tetapi tidak dapat menarik tangkapan layar atau salinan yang sudah disimpan. UI pasien memberi peringatan sebelum berbagi.
- Pendaftaran dokter dari tautan memerlukan penyelesaian pengajuan profesi pada dashboard. Penyimpanan otomatis terjadi saat peran menjadi `doctor_applicant`; jika pendaftar berhenti sebelum pengajuan, SOAP belum masuk riwayat. Browser/tab lain tidak membawa token sementara yang tersimpan di `sessionStorage`.
- Pemindai web memakai `BarcodeDetector` dan kamera browser. Pada browser tanpa API tersebut, pengguna dapat memakai Google Lens atau menempel tautan. Web dan mobile membutuhkan izin kamera.
- Migrasi dan deployment diperlukan sebelum endpoint baru dapat bekerja di lingkungan produksi. Tidak ada data palsu atau fallback in-memory untuk berbagi SOAP.
- SOAP yang dihasilkan aplikasi adalah pratinjau analisis otomatis, bukan RME resmi yang telah ditandatangani dokter.
