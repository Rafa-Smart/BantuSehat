# Inventaris desain Flutter

Arah visual BantuSehat memakai warna biru sebagai aksen, permukaan terang, judul singkat, dan kontrol yang konsisten. Daftar berikut mencakup 49 file layar di `lib/presentation/screens`. Tampilan yang bersebelahan dalam satu alur dikelompokkan agar mudah diperiksa bersama.

| Kelompok | Layar | Fokus desain per alur |
| --- | --- | --- |
| Masuk dan persetujuan | Login dan daftar, pengenalan, reset sandi, persetujuan privasi, pengisian profil medis | Satu tindakan utama, informasi seperlunya, skeleton yang menjaga posisi form. |
| Beranda dan akun | Beranda, dashboard pasien, pengaturan profil | Ringkasan di atas, agenda berdampingan dengan pintasan kontekstual, fungsi tambahan lewat navigasi. |
| Percakapan dan komunitas | Chat AI, pesan langsung, komunitas, profil anggota, detail kiriman | Hirarki pesan dan balasan, composer yang stabil, skeleton gelembung dan daftar. |
| Konsultasi | Konsultasi pasien, panggilan video | Status janji terbaca cepat, ruang video mendapat prioritas, kontrol kamera dan mikrofon tetap mudah dijangkau. |
| Alat harian | Radar kesehatan, pengingat | Peta dan hasil pencarian punya ruang, jadwal serta tindakan harian mudah ditemukan. |
| Pindai dan catatan | Pusat pemindaian, fokus gambar, catatan SOAP pasien, SOAP yang dibagikan | Pratinjau gambar dan struktur dokumen, skeleton media dan dokumen. |
| Skrining wawancara | Katalog wawancara, wawancara, hasil, riwayat | Pilih keluhan, jawab pertanyaan, lihat hasil dan tindak lanjut. Progres yang terukur tetap terlihat. |
| Deteksi dini | Pusat deteksi dini, ringkasan hasil | Kelompok pemeriksaan, akses hasil, penjelasan singkat yang menjaga konteks medis. |
| Penglihatan | Pusat tes mata, ketajaman visual, buta warna, astigmatisme | Instruksi dan tombol singkat. Area stimulus memakai kontras dan ukuran yang dibutuhkan tes. |
| Pendengaran dan sensor | Tes pendengaran, detak jantung, tremor tangan, skrining kognitif, skrining motorik | Perbedaan jelas antara persiapan, sesi aktif, dan hasil. Progres sesi memakai data nyata. |
| Pemantauan | Antropometri, tekanan darah, glukosa, gerak janin | Input dan satuan mudah dipindai, pengukuran terakhir dan riwayat mudah dibedakan. |
| Darurat dan panduan | SOS, informasi klinis, panduan, penafian medis, kebijakan privasi | Aksi darurat terpisah jelas, judul bisa dibaca di ponsel kecil, isi legal tetap lengkap. |
| Dokter dan admin | Dashboard dokter, verifikasi sesi dokter, SOAP dokter, panel admin | Antrean, tindakan, status, dan dokumen memiliki hirarki yang sesuai dengan pekerjaannya. |

`AppTheme` menjadi acuan warna, permukaan, tombol, dialog, dan kolom isian. Skeleton dibedakan menjadi daftar, form, percakapan, dokumen, dan media. Skeleton statis dipakai untuk membatasi pekerjaan render ketika menunggu. Kondisi kosong, gagal, dan memuat perlu tetap berbeda secara visual dan semantik.

Pemeriksaan rilis per kelompok mencakup lebar 320 px, ukuran teks besar, kontras tinggi, navigasi kembali, dan kondisi data lambat. Kelancaran pada perangkat fisik perlu dinilai dengan Flutter DevTools dalam mode profile pada alur yang representatif.
