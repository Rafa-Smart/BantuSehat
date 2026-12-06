# Audit teks landing page BantuSehat

Audit ini mencatat teks yang tampil pada landing page setelah revisi. Dasar verifikasinya adalah alur dan layar yang ada di repositori web, aplikasi Android, dan backend. Jam pada dua bagian cerita adalah **contoh penggunaan**, bukan data layanan atau janji waktu respons.

## 1. Navigasi

- **BantuSehat** → beranda.
- **Fitur** → cerita fitur (`#fitur`).
- **Sehari bersama BantuSehat** → contoh alur harian (`#hari`).
- **Jelajah** → sembilan kartu fitur (`#jelajah`).
- **Dokter** → penjelasan konsultasi terjadwal (`#dokter`).
- **Masuk**, **Daftar**, **Buka aplikasi** → halaman yang benar-benar tersedia (`/masuk`, `/daftar`, `/app`).
- **Lewati ke konten** → judul utama untuk navigasi keyboard.

## 2. Pembuka

- Judul: **Sehat itu dimulai dari rumah kita.** Ini pernyataan editorial, bukan klaim kemampuan medis.
- Deskripsi: **Ceritakan keluhan di Chat AI Klinis RAG, atur pengingat obat, dan ajukan konsultasi video dengan dokter sesuai jadwal yang tersedia.** Ketiga alur tersedia di `/app/chat`, `/app/pengingat`, dan `/komunitas`/`/app/konsultasi`. RAG mengambil rujukan bila tersedia; konsultasi video menunggu konfirmasi janji.
- Tombol: **Buka aplikasi** dan **Jelajahi fitur**.
- Teks ilustrasi: **Halo, aku Bino!** dan **Kenali karakter BantuSehat**. Karakter dokter diberi keterangan sebagai ilustrasi, tidak diklaim sebagai tim dokter nyata.

## 3. Cerita bergulir: Peta fitur kesehatan

- Label tetap: **Peta fitur kesehatan**.
- Pembuka: **Satu hari, beberapa cara menjaga kesehatan.**
- Keterangan: **Ini contoh alur penggunaan BantuSehat. Ikuti garis untuk melihat fitur yang tersedia pada tiap kebutuhan.**
- Petunjuk: **Gulir ke bawah**.
- Lima kartu memakai status **Situasi** dan **Fitur**. Jam 02.10, 07.15, 11.00, 15.30, dan 21.30 hanya menandai contoh alur visual.

| Kartu | Situasi | Teks fitur dan dasar |
| --- | --- | --- |
| Keluhan di malam hari | Ada keluhan yang ingin kamu tulis sebelum menentukan langkah berikutnya. | Chat AI Klinis RAG membantu menyusun keluhan dan menampilkan panduan awal serta rujukan saat tersedia. Hasilnya bukan diagnosis dokter. Dasar: `/app/chat`. |
| Jadwal minum obat | Pengingat obat yang sudah kamu buat muncul pada jadwal hari ini. | Buka pengingat, lalu tandai jadwal sebagai sudah dilakukan atau dilewati. Dasar: `/app/pengingat`. |
| Memeriksa gejala | Ingin menjawab pertanyaan yang sesuai dengan keluhanmu. | Pilih modul skrining klinis, jawab pertanyaannya, lalu baca hasil panduan awal yang tidak menggantikan diagnosis dokter. Dasar: `/app/skrining`. |
| Bertemu dokter | Ingin mengajukan konsultasi melalui video. | Lihat dokter dan slot yang tersedia di Komunitas. Masuk ke ruang video setelah permintaan konsultasi dikonfirmasi. Dasar: `/komunitas`, `/app/konsultasi`. |
| Membuka catatan | Ingin melihat kembali catatan pemeriksaan dan pengukuran. | Buka riwayat SOAP, hasil skrining, atau log pengukuran pada menu masing-masing. Dasar: `/app/catatan`, `/app/skrining`, `/app/deteksi-dini`. |

Penutup cerita: **Fitur kesehatan dalam satu aplikasi.** Subteks: **Pilih fitur sesuai kebutuhan dan buka kembali catatan yang tersimpan.** Tombol menuju `/app`.

## 4. Satu hari bersama BantuSehat

Subteks **Contoh cara memakai fitur yang tersedia sepanjang hari** menandai empat waktu sebagai ilustrasi, bukan jadwal layanan. Karakter dan titik jalur tetap diam sesuai permintaan sebelumnya.

| Waktu contoh | Judul | Keterangan |
| --- | --- | --- |
| 06.30 | Ceritakan keluhan | Tulis keluhan di Chat AI Klinis RAG dan baca panduan awalnya. |
| 12.00 | Jalani skrining | Jawab pertanyaan pada modul skrining yang sesuai. |
| 16.30 | Mulai konsultasi video | Masuk ke ruang video saat janji dokter sudah dikonfirmasi. |
| 21.30 | Buka catatan kesehatan | Tinjau riwayat SOAP, skrining, atau pengukuran. |

## 5. Fitur Fitur Utama di BantuSehat

Kartu terbesar adalah **Chat AI Klinis RAG**. Kartu konsultasi video tampil tinggi tepat sesudahnya. Tujuh kartu lain menunjukkan skrining lewat wawancara, tes pancaindra, Radar otomatis, Komunitas, pengingat, pindai, dan catatan SOAP. Setiap kartu membuka panel dengan deskripsi, tiga butir kemampuan, serta tombol **Coba sekarang** ke halaman produk yang sesuai.

| Urutan | Kartu | Keunggulan yang ditampilkan | Tujuan |
| --- | --- | --- | --- |
| 01 | Chat AI Klinis RAG | Keluhan ditelaah dengan pencarian rujukan klinis saat tersedia; sumber ditampilkan pada jawaban yang menggunakannya. Bukan diagnosis dokter. | `/app/chat` |
| 02 | Konsultasi video | Pilih dokter dan slot, lalu masuk ke ruang video setelah janji dikonfirmasi. | `/komunitas` |
| 03 | Skrining penyakit | Wawancara terpandu sesuai modul keluhan; hasilnya panduan awal, bukan diagnosis pasti. | `/app/skrining` |
| 04 | Tes pancaindra | Tugas penglihatan, persepsi warna yang berkaitan dengan buta warna, dan pendengaran; bersifat skrining atau eksplorasi. | `/app/deteksi-dini` |
| 05 | Radar otomatis | Mencoba mendeteksi lokasi GPS saat dibuka jika izin diberikan; tersedia pencarian kota/alamat manual. | `/app/radar` |
| 06 | Komunitas | Anggota dapat membuat posting teks, foto, atau video; menyukai, mengomentari, dan menyimpan posting. | `/komunitas` |
| 07 | Pengingat obat | Atur jadwal dan tandai dosis sudah dilakukan atau dilewati. | `/app/pengingat` |
| 08 | Pindai kesehatan | Analisis awal hasil lab, foto kulit, dan foto luka dengan batasan yang ditampilkan. | `/app/scan` |
| 09 | Catatan SOAP | Buka, salin, dan ekspor catatan serta riwayat SOAP. | `/app/catatan` |

Teks lengkap kartu dan panel disimpan bersama di `web/src/presentation/landing/landing-features.ts` agar tidak berbeda antara tampilan ringkas dan rinci.

## 6. Konsultasi dokter

- Judul: **Konsultasi dokter sesuai jadwal.**
- Keterangan: **Lihat dokter yang disetujui admin dan slot konsultasi yang tersedia di Komunitas.**
- Tiga langkah: **Pilih dokter — di direktori**; **Ajukan jadwal — sesuai slot**; **Masuk ruang video — saat sesi dikonfirmasi**.
- Label ilustrasi: **Cari dokter**, **Pilih jadwal**, **Konsultasi video**.
- Dasar: direktori, persetujuan dokter oleh admin, slot, janji, dan ruang video pada modul Komunitas/Konsultasi. Harga dan spesialisasi tertentu tidak dinyatakan karena tidak ada daftar tarif atau jaminan ketersediaan dokter di kode.

## 7. Visi dan empat kemampuan

Paragraf visi **Kami percaya kesehatan bukan hak istimewa ... setiap keluarga, di mana pun mereka tinggal** adalah aspirasi merek. Kalimat produk menyebut kemampuan yang ada: **BantuSehat menyediakan skrining awal, catatan kesehatan, dan akses konsultasi dokter sesuai jadwal yang tersedia.**

Empat kartu menggantikan tahun, jumlah pengguna, dan rencana masa depan yang belum terbukti:

1. **Chat AI Klinis RAG** — Ceritakan keluhan dan lihat rujukan saat tersedia.
2. **Skrining terpandu** — Jawab wawancara sesuai keluhan dan baca panduan awal.
3. **Tes pancaindra** — Coba tugas penglihatan, persepsi warna, dan pendengaran.
4. **Konsultasi terjadwal** — Pilih dokter dan ajukan slot yang tersedia.

## 8. Penutup dan footer

- Judul: **Mulai jaga keluarga hari ini.**
- Subteks: **Buat akun untuk menyimpan catatan dan menggunakan fitur BantuSehat.**
- Tombol **Buat akun** menuju `/daftar`.
- Footer: **© 2026 BantuSehat**, **Kebijakan privasi**, **Batasan medis**, **Bantuan**. Ketiga tautan mempunyai halaman web.

## Klaim yang dihapus

Harga mulai Rp25.000/Rp45.000/Rp55.000; konsultasi pertama tanpa biaya; respons dokter rata-rata tiga menit atau tersedia 24/7; semua dokter sudah resmi terverifikasi; 120 ribu keluarga; integrasi puskesmas pada tahun tertentu; dokter pendamping untuk setiap keluarga; foto makanan dengan masukan gizi; skor sehat harian; riwayat vaksin keluarga; akun tunggal untuk seluruh keluarga; jadwal olahraga otomatis. Kode yang diaudit tidak cukup membuktikan klaim itu sebagai fitur atau data layanan yang berlaku.

## Rujukan implementasi

- `web/src/presentation/landing/landing-page.tsx`, `landing-story.js`, `landing-features.ts` — teks yang tampil.
- `backend/app/application/use_cases/conduct_clinical_chat.py` dan `web/src/presentation/chat/chat-message-bubble.tsx` — retrieval RAG dan tampilan sitasi saat tersedia.
- `web/src/presentation/reminders/reminder-screen.tsx` dan `mobile/lib/presentation/screens/reminder_screen.dart` — pengingat serta catatan dosis.
- `web/src/presentation/community/community-screen.tsx`, `patient-consultations-screen.tsx`, `admin-dashboard.tsx` — direktori, verifikasi admin, jadwal, video.
- `web/src/presentation/soap/soap-screen.tsx` — catatan SOAP dan riwayat.
- `web/src/presentation/scanner/scanner-hub-screen.tsx` — pindai lab, kulit, luka.
- `web/src/presentation/screening/` dan `web/src/presentation/early-detection/` — wawancara skrining dan tes pancaindra.
- `web/src/presentation/radar/radar-screen.tsx` — percobaan GPS otomatis dan lokasi manual.
- `web/src/presentation/community/community-screen.tsx` — posting dan interaksi Komunitas.
