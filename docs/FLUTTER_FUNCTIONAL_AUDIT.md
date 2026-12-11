# Audit fungsi Flutter — 8 Desember 2026

Dilanjutkan dan diverifikasi ulang pada 11 Desember 2026.

Verifikasi kode terakhir: `flutter analyze --no-pub` bersih dan seluruh 202 tes
`flutter test --no-pub` lulus. APK debug berhasil dibangun dan kelima aset
Lottie onboarding terverifikasi di dalamnya.

## Temuan yang terkonfirmasi dan sudah diperbaiki

1. **Animasi onboarding tidak ada dalam APK.** `pubspec.yaml` hanya mendaftarkan
   `assets/lottie/`, sedangkan lima animasi berada di `assets/lottie/introduction/`.
   APK debug sebelum perbaikan hanya memuat `pulse_ring.json`. Subfolder kini
   didaftarkan eksplisit. Tes memuat dan mendekode kelima komposisi dari asset bundle.
2. **Wawancara skrining tidak mengirim Bearer token.** Backend mewajibkan sesi
   pasien dan persetujuan privasi untuk `/screening/{id}/next` dan `/evaluate`.
   Permintaan tanpa sesi terbukti mendapat HTTP 401 pada backend aktif. Repository
   sekarang mengirim token pada kedua permintaan; tes kontrak memeriksa headernya.
3. **Dashboard memanggil `notifyListeners` saat Flutter membangun widget.**
   Pemanggilan `loadReminders()` dari `initState` dashboard langsung menandai
   `AnimatedBuilder` untuk dibangun ulang dan menimbulkan exception. Pemanggilan
   data awal kini dilakukan setelah frame pertama.
4. **Profil medis dan berbagi SOAP menggunakan sesi autentikasi lain.** App
   membuat `SupabaseAuthRepository.createDefault()`, sedangkan repository profil
   dan berbagi SOAP mengambil `SupabaseAuthRepository.instance` yang belum login.
   Layar terkait sekarang menerima sesi app aktif melalui composition root.
   Ini juga mencakup riwayat SOAP dokter serta SOAP dalam video call.
5. **Jumlah pada filter skrining selalu 9/5/4.** Backend aktif mengembalikan
   35 modul pada saat audit. Label kini dihitung dari katalog yang ditampilkan.
6. **Beranda melampaui layar pada lebar 320 px.** Tes widget menemukan empat
   baris yang overflow pada judul, jadwal, agenda, dan navigasi bawah. Baris
   judul/jadwal kini dapat membungkus, sedangkan teks agenda dan tab navigasi
   dibatasi oleh lebar yang tersedia.
7. **Navigasi penting tersembunyi di beranda baru.** Dock aplikasi disembunyikan
   saat Beranda aktif, sementara dashboard pengganti tidak memiliki pintu yang
   terlihat untuk Pindai, Radar, dan Profil. Ketiganya kini dapat dibuka langsung
   dari Beranda.
8. **Logout dari halaman Profil meninggalkan halaman lama di atas layar login.**
   Sesi sudah dibersihkan, tetapi route Profil tetap aktif. Setelah logout,
   navigator kini kembali ke route utama sehingga layar login terlihat.
9. **Build bawaan tidak memiliki Google Web Client ID.** ID publik proyek kini
   menjadi nilai bawaan adapter Google, dengan `GOOGLE_WEB_CLIENT_ID` tetap bisa
   digunakan untuk build proyek lain. SHA-1 debug pada keystore lokal cocok
   dengan nilai yang diberikan pemilik proyek.

## Memerlukan konfigurasi atau pengujian perangkat

- **Google login perlu uji akun dan registrasi OAuth eksternal.** Web Client ID
  publik sudah dipasang dan SHA-1 debug lokal cocok, tetapi registrasi Android
  OAuth untuk package `id.healty.healty_mobile`, SHA-1 release, serta alur masuk
  akun Google belum dapat diverifikasi hanya dari kode. Client iOS dan URL scheme
  iOS juga perlu disiapkan bila iOS dirilis. Provider Google di Supabase aktif
  saat audit. Client secret tetap hanya di dashboard Supabase.
- **Pengujian perangkat belum lengkap.** APK final berhasil dipasang dan proses
  aplikasi berjalan pada emulator Android, tanpa exception Flutter yang terlihat
  pada log startup. Namun emulator dengan data uji baru menampilkan dialog
  `Process system isn't responding`, sehingga tampilan startup tidak berhasil
  diverifikasi. Tes kamera, sensor, GPS, notifikasi, pemilih akun Google, dan
  video call memerlukan skenario langsung dengan akun uji dan perangkat yang
  sesuai. Target iOS tidak tersedia di lingkungan ini.
- **Gradle memberi peringatan kompatibilitas Flutter mendatang** untuk plugin
  `daily_flutter`, `flutter_tts`, dan `package_info_plus` yang masih memakai
  Kotlin Gradle Plugin. Ini belum menjadi penyebab kegagalan fitur saat ini,
  tetapi perlu pembaruan plugin sebelum menaikkan Flutter lebih jauh.
- **URL backend dapat diganti dan disimpan di perangkat.** Jika pernah diubah ke
  URL lokal yang tidak dapat diakses, fitur jaringan akan gagal bersamaan.
  Periksa pengaturan server perangkat dan kembalikan ke backend cloud jika perlu.
- **Ketersediaan hasil klinis bergantung pada akun, consent, dan data backend.**
  Modul antarmuka dapat tampil meskipun layanan AI/provider/data referensi belum
  siap. Selalu uji masing-masing fitur dengan akun pasien uji dan backend target.

## Pemeriksaan sebelum rilis

1. Jalankan `flutter analyze` dan `flutter test` dari `mobile/`.
2. Build APK dengan konfigurasi OAuth yang benar, lalu cek kelima file
   `assets/flutter_assets/assets/lottie/introduction/*.json` di dalam APK.
3. Di Android, uji login email dan Google, izin kamera/lokasi, wawancara sampai
   evaluasi dan riwayat, deteksi dini, pemindaian kulit/luka/lab, profil medis,
   bagikan SOAP, riwayat dokter, dan SOAP saat video call.
4. Uji akun yang berbeda untuk memastikan token dan data pasien tidak tertukar.
