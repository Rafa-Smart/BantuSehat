# Profil medis pasien dan SOAP

Pasien dapat melengkapi data diri dan riwayat kesehatan setelah login, melewati langkah itu bila belum siap, lalu mengubahnya di halaman profil. Data yang relevan akan mengisi SOAP dan penjelasan berbagi kepada dokter.

# In scope

- Form data pasien setelah login pertama, dapat dilewati dan dilanjutkan kemudian.

- Form awal yang dapat dilewati berisi nama, tanggal lahir (usia dihitung), gender, alamat, nomor telepon, kontak darurat, alergi, penyakit/kondisi kronis, dan obat rutin. NIK penuh tersedia sebagai isian opsional. Keluhan saat ini dan gejala yang berubah dari waktu ke waktu ditanyakan saat konsultasi, bukan sebagai syarat profil awal. Data medis yang belum dijawab tetap berstatus “Belum diisi”, bukan dianggap tidak ada alergi atau penyakit.

- Melewati form tidak membatasi penggunaan aplikasi, pembuatan SOAP, atau Bagikan. Data profil yang belum diisi tampil sebagai “Belum diisi”; sistem tidak mengarang nama, usia, gender, atau riwayat medis. Pasien dapat melengkapi profil kemudian dan QR aktif akan membaca nilai terbaru sesuai pilihan berbagi yang telah dibuat.

- Penyuntingan data diri dan riwayat medis dari halaman profil.

- NIK penuh menjadi isian opsional pada profil pasien. NIK penuh hanya ikut dalam QR SOAP jika pasien mencentang pilihan khusus sebelum menekan Bagikan; keadaan awal pilihan itu tidak dicentang.

- Integrasi data profil ke SOAP dan tampilan SOAP yang dibagikan.

- Saat pasien menekan Bagikan, QR menampilkan SOAP dan identitas klinis dasar seperti nama, usia, dan gender. Sebelum QR dibuat, pasien dapat memilih alamat, nomor telepon, kontak darurat, dan NIK penuh lewat empat kotak centang terpisah. Semuanya tidak dicentang pada awalnya. Layar Bagikan menjelaskan bahwa tautan QR dapat dibuka siapa pun yang memilikinya.

- Selama QR aktif, SOAP tetap menunjuk dokumen yang dipilih sebagai catatan historis. Halaman QR menampilkan bagian **SOAP** dengan tanggal dan waktu pembuatan dokumen, serta bagian terpisah **Profil medis terbaru** dengan tanggal dan waktu pembaruan profil. Alergi, kondisi kronis, dan obat rutin pada bagian kedua selalu dibaca dari profil pasien terbaru. Identitas dasar dan nilai data tambahan yang diizinkan juga dibaca dari profil terbaru; pilihan jenis data pada empat kotak centang tetap melekat pada QR. Perubahan profil terlihat tanpa Bagikan ulang. Salinan yang sudah disimpan dokter tetap berupa snapshot saat disimpan, termasuk kedua bagian dan waktu yang tampil saat itu.

- Jika pasien menghapus akunnya, semua QR aktif dan salinan SOAP yang sudah tersimpan di riwayat dokter dalam HEALTY ikut dihapus, sehingga dokter tidak dapat membukanya lagi lewat HEALTY. Ini berbeda dari pencabutan satu QR: pencabutan QR tetap membiarkan salinan yang sudah disimpan dokter. Alur penghapusan akun perlu menelusuri salinan berdasarkan pasien asal, menghapusnya secara konsisten, dan menjelaskan akibat ini sebelum pasien mengonfirmasi penghapusan akun.

- Tambahkan enkripsi di tingkat aplikasi untuk data profil sensitif, isi SOAP, dan salinan SOAP dokter, di atas enkripsi penyedia saat disimpan dan TLS saat dikirim. Rencana mencakup pengelolaan/rotasi kunci, migrasi data lama, kontrol akses saat dekripsi, dan pengujian alur web/mobile. Audit modul lain sebelum memakai klaim “semua data pribadi terenkripsi” di disclaimer atau landing page; jelaskan perlindungan yang benar-benar terverifikasi.

# Temuan awal pada sistem

- Profil saat ini menyimpan nama, tanggal lahir, gender, alergi, kondisi kronis, dan kontak darurat, tetapi pendaftaran hanya meminta email dan kata sandi; halaman profil belum menyediakan penyuntingan data klinis tersebut.

- SOAP mengambil sebagian data profil. NIK penuh dan alamat belum ada pada model profil, sehingga keduanya memerlukan keputusan data dan perubahan skema bila ingin dikumpulkan.

- [Supabase menyatakan](https://supabase.com/security) data pelanggan dienkripsi saat disimpan dengan AES-256 dan saat transit dengan TLS; [dokumentasi TLS](https://supabase.com/docs/guides/security/platform-security) menjelaskan API HTTPS. Kode aplikasi saat ini menyimpan SOAP dan salinan dokter sebagai JSON tanpa enkripsi payload tambahan di level aplikasi. Perlindungan lingkungan produksi perlu diverifikasi sebelum menulis klaim publik. Saat QR dibuka, data yang diizinkan memang ditampilkan dalam bentuk terbaca kepada pemegang tautan.

- Enkripsi SOAP dapat ditempatkan pada adapter penyimpanan `record_payload` dan salinan dokter, sementara ID pemilik, nomor, dan waktu dokumen tetap dapat dipakai untuk otorisasi dan indeks. Profil dibaca pula oleh alur notifikasi dan preferensi; enkripsi seluruh baris profil akan mengganggu pembaca tersebut, sehingga rencana teknis perlu memetakan field sensitif dan semua pembacanya. Dekripsi harus gagal tertutup bila kunci tidak ada, dan migrasi/rotasi kunci harus menjaga hash integritas SOAP setelah data didekripsi.

- SOAP yang sudah dibuat adalah snapshot historis, sehingga alergi atau obat di dalamnya tidak ikut berubah ketika profil diedit. Karena QR membaca profil terbaru, halaman QR harus memisahkan **SOAP** (tanggal dan waktu dibuat) dari **Profil medis terbaru** (tanggal dan waktu profil diperbarui), termasuk saat kedua bagian berisi informasi yang berbeda.

# Tahapan implementasi

1. Petakan seluruh pembaca profil dan SOAP, lalu tambah model data, waktu pembaruan profil, serta enkripsi terautentikasi pada batas penyimpanan sesuai clean architecture. Migrasikan data lama, siapkan versi kunci dan rotasinya, serta pastikan kegagalan dekripsi tidak membuka data mentah.

2. Bangun form profil ringkas yang dapat dilewati setelah login pertama dan penyuntingannya di halaman profil pada web dan mobile. Simpan hanya jawaban yang diberikan; tampilkan “Belum diisi” untuk data yang kosong.

3. Isi SOAP baru dari profil saat dokumen dibuat. Pada halaman QR, tampilkan SOAP historis dan profil medis terkini dalam bagian terpisah dengan tanggal masing-masing; terapkan empat pilihan berbagi yang tidak dicentang secara awal. Simpan snapshot dokter saat dokter memilih menyimpan.

4. Hubungkan salinan dokter ke pasien asal untuk kebutuhan penghapusan akun. Cabut QR aktif dan hapus seluruh salinan dokter saat akun pasien dihapus, sementara pencabutan QR saja tetap mempertahankan salinan dokter.

5. Uji alur lengkap pada web dan mobile, audit cakupan perlindungan data, lalu perbarui disclaimer dan landing page hanya dengan klaim enkripsi yang terbukti.

# Kriteria selesai

- Pasien dapat melewati atau mengisi form, lalu mengeditnya; data kosong tidak berubah menjadi pernyataan medis yang tidak diberikan.

- SOAP lama tidak berubah setelah profil diperbarui. QR aktif menampilkan profil terbaru sesuai pilihan berbagi, dengan tanggal SOAP dan profil yang terpisah. Salinan dokter tetap mencerminkan keadaan saat disimpan.

- Pencabutan QR menutup tautan publik tetapi tidak menghapus salinan dokter. Penghapusan akun menutup seluruh QR dan membuat seluruh salinan dokter dari pasien itu tidak dapat dibuka lagi lewat HEALTY.

- Profil sensitif, isi SOAP, dan salinan dokter terlindungi oleh enkripsi tingkat aplikasi pada penyimpanan; migrasi data lama, rotasi kunci, dan kegagalan dekripsi diuji. Alur web dan mobile serta klaim publik diverifikasi sebelum rilis.
