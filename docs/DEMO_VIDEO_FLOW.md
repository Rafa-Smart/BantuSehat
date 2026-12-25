# Skrip Video Demo BantuSehat: Lakukan & Ucapkan

Cara baca dokumen ini:

- **▶ LAKUKAN** = apa yang diklik/dikerjakan di layar.
- **🎤 UCAPKAN** = kalimat yang diucapkan, ditulis seperti bahasa lisan. Boleh diparafrasekan, tapi **angka dan nama fitur jangan diubah**.
- **🛑 BERHENTI DI** = layar tempat Anda berhenti. Take berikutnya **mulai dari layar itu**, jadi sambungannya mulus.
- ★ = wajib masuk semua versi · ○ = opsional (dibuang dulu kalau durasi dibatasi).

Satu take = satu potongan kecil. Rekam, berhenti, rekam lagi. Salah? Ulang take itu saja.

---

## Aturan sambung (baca sekali)

1. Mulai rekam → **diam 3 detik** → baru bicara/klik. Selesai → **diam 3 detik** → baru stop.
2. Sebelum mulai, ucapkan pelan "Take 12" sebagai penanda audio (nanti dipotong).
3. Sebelum rekam, buka dulu layar "Mulai di", baru tekan rekam.
4. Nama file: `T12_tensi_v1.mkv`, `T12_tensi_v2.mkv`.
5. Kalimat UCAPKAN tidak perlu dihafal. Baca sekilas, lihat layar, lalu ucapkan dengan kata sendiri.

---

## Persiapan sekali di awal

- [ ] `./bantusehat doctor` hijau (kunci Gemini, Daily, Telegram, VAPID aktif)
- [ ] **Profil Chrome A** = login pasien (Sari). **Profil Chrome B** = login dokter (dr. Laras). Jangan logout-login bergantian
- [ ] Chrome bersih: tanpa bookmark bar, tanpa ekstensi, zoom 110-125%
- [ ] KDE Do Not Disturb aktif; tutup WhatsApp Web, Telegram, Slack
- [ ] OBS 1920x1080, 30 fps, sumber *Screen Capture (PipeWire)*, bubble wajah bulat kanan bawah. Scene: `LAYAR+WAJAH`, `WAJAH-PENUH`, `LAYAR-SAJA`
- [ ] Filter mic OBS: Noise Suppression + Compressor
- [ ] Headphone terpasang (tes pendengaran)
- [ ] HP: `adb devices` terbaca; rekam dengan `scrcpy --record=M01_nama.mkv --show-touches --no-playback`
- [ ] File contoh scanner (kulit, luka, hasil lab) sudah di satu folder
- [ ] Jangan tampilkan: `.env`, Supabase Studio, tab pribadi
- [ ] **SOS 119: batalkan hitung mundur sebelum habis**, kalau tidak aplikasi mencoba menelepon 119

---

## Peta urutan

```
A Pembuka (wajah)
B Landing page (7 take) → Masuk → Beranda → SOS
C Deteksi Dini (13 take)
D Wawancara (3 take)
E Pindai (3 take)
F Chat AI (3 take)
G Radar · Pengingat · Catatan SOAP (4 take)
H Komunitas · Konsultasi · Dokter · Admin (8 take)
I Mobile (7 take)
J Di balik layar (5 take)
K Penutup (wajah)
```

---

# A. PEMBUKA

### T01 · Hook · ★ · 30 dtk
**Scene:** WAJAH-PENUH · **Mulai di:** kamera saja

1. ▶ Tatap kamera, tersenyum, diam 3 detik.
   > 🎤 "Halo, saya Rafa, siswa SMK. Di Indonesia, antre di fasilitas kesehatan itu panjang, dan banyak orang bingung: keluhan ini ringan, atau sudah darurat? Karena itu saya bangun BantuSehat, sendirian. Mari saya tunjukkan."

🛑 **Berhenti di:** wajah, lalu potong ke T02.

---

# B. LANDING PAGE → MASUK → BERANDA

*Ganti ke scene `LAYAR+WAJAH`. Buka `/` di Profil Chrome A, belum login.*

### T02 · Landing: judul utama · ★ · 30 dtk
**Mulai di:** `/` paling atas

1. ▶ Diamkan layar 2 detik. Arahkan kursor ke judul "Sehat itu dimulai dari rumah kita."
   > 🎤 "Ini halaman depan BantuSehat. Judulnya: *Sehat itu dimulai dari rumah kita.* Idenya sederhana, kesehatan dimulai dari hal kecil di rumah, sebelum harus antre ke faskes."
2. ▶ Arahkan kursor ke kalimat di bawah judul, lalu ke tombol **Buka aplikasi** dan **Jelajahi fitur**.
   > 🎤 "Dari sini jelas tiga hal utama: ceritakan keluhan di Chat AI, atur pengingat obat, dan jadwalkan konsultasi video dengan dokter."
3. ▶ Arahkan kursor ke maskot (tulisan "Halo, aku Bino!").
   > 🎤 "Ini Bino, maskot kami. Dia yang menemani pengguna di aplikasi."

🛑 **Berhenti di:** hero, kursor di dekat navbar atas.

### T03 · Landing: navbar · ○ · 20 dtk
**Mulai di:** `/` paling atas

1. ▶ Sorot menu satu per satu: **Fitur · Sehari bersama BantuSehat · Jelajah · Dokter**, lalu **Masuk · Daftar · Buka aplikasi**.
   > 🎤 "Menu atas membagi halaman jadi empat bagian: fitur, sehari bersama BantuSehat, jelajah, dan dokter. Di kanan ada Masuk dan Daftar."

🛑 **Berhenti di:** `/` paling atas. Lalu scroll turun sedikit ke bagian peta fitur.

### T04 · Landing: peta fitur · ○ · 20 dtk
**Mulai di:** `/` bagian **Peta fitur kesehatan** (`#fitur`)

1. ▶ Scroll pelan 2-3 detik, biarkan animasinya jalan.
   > 🎤 "Peta ini menunjukkan fitur-fitur kesehatan dalam satu alur, dan bergerak mengikuti scroll supaya mudah dipahami."
- ⚠ Saya belum melihat animasinya bergerak. Lihat dulu saat gladi. Kalau tampilannya beda, ucapkan sesuai yang tampak.

🛑 **Berhenti di:** akhir bagian peta fitur.

### T05 · Landing: satu hari bersama BantuSehat · ○ · 25 dtk
**Mulai di:** bagian **Satu hari bersama BantuSehat** (`#hari`)

1. ▶ Tunjuk empat langkah berurutan dengan kursor.
   > 🎤 "Bagian ini menceritakan satu hari memakai BantuSehat. Pertama, ceritakan keluhan di Chat AI. Kedua, jalani tes awal. Ketiga, mulai konsultasi video saat janji dokter sudah dikonfirmasi. Keempat, buka lagi catatan kesehatan."

🛑 **Berhenti di:** akhir bagian "hari".

### T06 · Landing: fitur utama · ★ · 45 dtk
**Mulai di:** bagian **Fitur Fitur Utama di BantuSehat** (`#jelajah`)

1. ▶ Sorot judul bagian.
   > 🎤 "Di sini ada sembilan fitur utama. Saya sebutkan satu per satu."
2. ▶ Klik **Chat AI**, lalu **Konsultasi video**, **Tes awal penyakit** (jeda 2-3 detik tiap klik).
   > 🎤 "Chat AI, tempat menceritakan keluhan dan melihat sumber jawabannya. Konsultasi video, untuk bertemu dokter sesuai jadwal. Dan tes awal penyakit, yaitu wawancara terpandu sesuai keluhan."
3. ▶ Klik **Tes pancaindra**, **Radar otomatis**, **Komunitas**.
   > 🎤 "Tes pancaindra untuk mata, warna, dan pendengaran. Radar untuk mencari puskesmas, klinik, dan apotek terdekat. Lalu komunitas, tempat berdiskusi dan menemukan dokter."
4. ▶ Klik **Pengingat obat**, **Pindai kesehatan**, **Catatan pemeriksaan**.
   > 🎤 "Pengingat obat dan perawatan luka. Pindai kesehatan untuk hasil lab, kulit, dan luka. Terakhir catatan pemeriksaan dalam format SOAP. Semua ini akan saya demokan satu per satu."

🛑 **Berhenti di:** daftar sembilan fitur. Scroll ke bagian dokter.

### T07 · Landing: dokter & nilai kami · ○ · 25 dtk
**Mulai di:** bagian **Konsultasi dokter sesuai jadwal** (`#dokter`)

1. ▶ Sorot tiga langkah: **Cari dokter, Pilih jadwal, Konsultasi video**.
   > 🎤 "Konsultasi dokter ada tiga langkah: cari dokter terverifikasi, pilih jadwal yang masih kosong, lalu masuk ruang video setelah dokter menyetujui."
2. ▶ Scroll ke kalimat "Kami percaya kesehatan bukan hak istimewa, tapi hak setiap keluarga".
   > 🎤 "Dan ini alasan saya membuatnya: kesehatan bukan hak istimewa, tapi hak setiap keluarga, di mana pun mereka tinggal."

🛑 **Berhenti di:** bagian "Kami percaya...".

### T08 · Landing: penutup & batasan · ★ · 25 dtk
**Mulai di:** bagian **Mulai jaga keluarga hari ini** (paling bawah)

1. ▶ Sorot tombol **Buat akun**, lalu gulir ke footer dan sorot **Batasan medis** dan **Darurat 119**.
   > 🎤 "Di bagian bawah ada ajakan buat akun. Dan perhatikan footer: ada kebijakan privasi, batasan medis, dan tombol darurat 119. Kami selalu menyebut batasannya: aplikasi ini bukan pengganti dokter."
2. ▶ Scroll ke atas cepat, klik **Masuk** di navbar.

🛑 **Berhenti di:** `/masuk`.

### T09 · Masuk · ★ · 20 dtk
**Mulai di:** `/masuk`

1. ▶ Ketik email pasien demo. Ketik sandi (bagian ini dipotong saat edit). Klik **Masuk**.
   > 🎤 "Saya masuk sebagai pasien demo bernama Sari Wulandari. Semua data di akun ini sintetis, bukan data orang sungguhan."

🛑 **Berhenti di:** `/app` (Beranda).

### T10 · Beranda · ★ · 45 dtk
**Mulai di:** `/app`

1. ▶ Tunjuk kartu statistik atas (Catatan, Pengingat, Konsultasi, Skrining).
   > 🎤 "Ini Beranda pasien. Di atas ada ringkasan: jumlah catatan, pengingat, konsultasi, dan skrining."
2. ▶ Scroll ke kartu pengingat dan jadwal pekan.
   > 🎤 "Di sini pengingat obat dan jadwal minggu ini. Dosis bisa langsung ditandai dari sini."
3. ▶ Scroll ke pratinjau SOAP dan carousel pemeriksaan (Hasil lab, Kulit, Luka, Ketajaman mata).
   > 🎤 "Di bawahnya pratinjau catatan SOAP dan jalan pintas ke pemeriksaan: hasil lab, kulit, luka, sampai tes mata."
4. ▶ Klik kolom cari, ketik "tes mata", jangan Enter.
   > 🎤 "Ada kolom cari untuk langsung ke fitur yang dicari."

🛑 **Berhenti di:** `/app` paling atas, kursor di tombol **119 SOS**.

### T11 · SOS 119 & profil darurat · ★ · 30 dtk
**Mulai di:** `/app`, kursor di **119 SOS**

1. ▶ Klik **119 SOS**. Hitung mundur muncul. **Tekan batalkan sebelum habis.**
   > 🎤 "Tombol 119 SOS ada di setiap halaman. Kalau ditekan, ada hitung mundur supaya tidak terpencet tidak sengaja, dan bisa dibatalkan."
2. ▶ Klik ikon ⚙️ → halaman `/sos`.
   > 🎤 "Di pengaturan SOS ada profil medis darurat, yang berisi alergi dan kondisi penting untuk penolong."

🛑 **Berhenti di:** `/sos`. Klik menu **Deteksi Dini**.

---

# C. DETEKSI DINI (menu **Deteksi Dini**, `/app/deteksi-dini`)

### T12 · Hub deteksi dini · ★ · 25 dtk
**Mulai di:** `/app/deteksi-dini`

1. ▶ Klik tab kategori berurutan, tanpa membuka isinya: Penglihatan → Pendengaran → Daya Ingat → Gerak Tangan → Catatan Tubuh.
   > 🎤 "Deteksi dini punya belasan instrumen dalam lima kategori. Kita mulai dari yang paling sederhana, yaitu catatan tubuh."

🛑 **Berhenti di:** tab **Catatan Tubuh & Kehamilan** terbuka.

### T13 · Catat tensi · ★ · 40 dtk
**Mulai di:** hub, tab Catatan Tubuh

1. ▶ Klik **Catat Tekanan Darah**. Isi angka atas dan bawah normal, simpan.
   > 🎤 "Kita catat tekanan darah. Isi angka atas dan bawah, lalu simpan."
2. ▶ Tunjuk rata-rata dan grafik tren.
   > 🎤 "Aplikasi langsung menghitung rata-rata dan menggambar grafik tren."
3. ▶ Isi angka sangat tinggi, simpan, tunjukkan peringatan.
   > 🎤 "Kalau angkanya sangat tinggi, muncul peringatan agar segera mencari bantuan."
- ⚠ Data ini mengotori riwayat Sari. Seed ulang bila perlu merekam ulang.

🛑 **Berhenti di:** kembali ke hub, tab Catatan Tubuh.

### T14 · Catat gula darah · ○ · 25 dtk
**Mulai di:** hub, tab Catatan Tubuh

1. ▶ Klik **Catat Gula Darah**. Pilih jenis (puasa), isi angka, simpan.
   > 🎤 "Gula darah bisa dicatat sebagai puasa, sewaktu, dua jam setelah makan, atau HbA1c. Penilaiannya memakai batas PERKENI 2021."

🛑 **Berhenti di:** hub, tab Catatan Tubuh.

### T15 · Berat, tinggi & lingkar perut · ○ · 20 dtk
**Mulai di:** hub, tab Catatan Tubuh

1. ▶ Klik kartu IMT. Isi berat, tinggi, lingkar perut.
   > 🎤 "Di sini indeks massa tubuh dihitung memakai standar Asia-Pasifik WHO, dan lingkar perut dinilai menurut Kemenkes."

🛑 **Berhenti di:** hub, tab Catatan Tubuh.

### T16 · Hitung gerakan bayi · ○ · 15 dtk
**Mulai di:** hub, tab Catatan Tubuh

1. ▶ Klik kartu **Hitung Gerakan Bayi**, tekan hitung beberapa kali.
   > 🎤 "Untuk ibu hamil trimester tiga, mengikuti Buku KIA Kemenkes. Cukup hitung gerakan bayi sampai sepuluh."

🛑 **Berhenti di:** hub. Klik tab **Penglihatan**.

### T17 · Tes ketajaman mata · ★ · 45 dtk
**Mulai di:** hub, tab Penglihatan

1. ▶ Klik **Tes Ketajaman Mata**. Jalankan beberapa soal huruf (tunjuk arah huruf E atau C).
   > 🎤 "Tes ketajaman mata. Tugasnya menunjuk arah huruf yang makin lama makin kecil."
2. ▶ Tampilkan hasil logMAR dan Snellen.
   > 🎤 "Hasilnya dalam skala logMAR dan Snellen. Perlu saya tegaskan: ini tes awal di layar, bukan pengganti periksa ke optometris."

🛑 **Berhenti di:** hub, tab Penglihatan.

### T18 · Tes warna & pola garis · ○ · 30 dtk
**Mulai di:** hub, tab Penglihatan

1. ▶ Klik **Tes Membedakan Warna**, jawab 2-3 gambar.
   > 🎤 "Tes warna dengan dua belas gambar titik. Gambarnya dibuat aplikasi, jadi ini bukan tes buta warna resmi seperti Ishihara."
2. ▶ Kembali, klik **Tes Pola Garis Memancar**, tunjukkan satu layar.
   > 🎤 "Tes pola garis. Ini bukan tes ukuran kacamata, dan bukan diagnosis mata silinder."

🛑 **Berhenti di:** hub, tab Penglihatan.

### T19 · Lima tes penglihatan lanjutan · ○ · 20 dtk
**Mulai di:** hub, tab Penglihatan

1. ▶ Klik **Lima Tes Penglihatan Lainnya**, pindah cepat antar tes.
   > 🎤 "Ada lima tes lain: warna samar, garis kotak di tengah pandangan, baca dekat, merah-hijau, dan titik di tepi pandangan."

🛑 **Berhenti di:** hub. Klik tab **Pendengaran**.

### T20 · Tes pendengaran · ★ · 50 dtk
**Mulai di:** hub, tab Pendengaran · 🎧 pakai headphone

1. ▶ Klik **Tes Pendengaran & Telinga Berdenging**. Putar beberapa nada.
   > 🎤 "Tes pendengaran dimulai dengan nada murni, dari rendah ke tinggi. Pengguna menekan tombol saat nada terdengar."
2. ▶ Pindah ke tes angka di tengah bising.
   > 🎤 "Lalu tes menangkap angka di tengah suara bising. Untuk bagian ini, kami jujur menyebut bahwa belum teruji secara resmi."
3. ▶ Tunjukkan kuesioner THI-25 (tidak perlu diisi semua).
   > 🎤 "Terakhir kuesioner telinga berdenging, dua puluh lima pertanyaan."

🛑 **Berhenti di:** hub. Klik tab **Daya Ingat & Berpikir**.

### T21 · Tes kognitif (8 tugas) · ★ · 50 dtk
**Mulai di:** hub, tab Daya Ingat

1. ▶ Klik kartu, tunjukkan daftar delapan tugas.
   > 🎤 "Delapan tugas untuk daya ingat dan berpikir: tes reaksi, mengingat lima kata, menyambung titik, kata dan warna, urutan angka, mencocokkan simbol, sampai menggambar jam."
2. ▶ Jalankan **tes reaksi** (beberapa ketukan).
   > 🎤 "Contohnya tes reaksi, mengukur seberapa cepat pengguna merespons."
3. ▶ Tunjukkan layar hasil atau riwayat.
   > 🎤 "Hasilnya disimpan sebagai riwayat. Ini bukan pengganti pemeriksaan dokter."

🛑 **Berhenti di:** hub. Klik tab **Gerak Tangan & Keseimbangan**.

### T22 · Spiral & ketuk jari · ★ · 40 dtk
**Mulai di:** hub, tab Gerak Tangan

1. ▶ Klik **Tes Gambar Spiral & Ketuk Jari**. Gambar spiral dengan mouse.
   > 🎤 "Pengguna menggambar spiral. Dari goresannya kami hitung frekuensi getaran tangan di rentang tiga sampai dua belas hertz."
2. ▶ Lakukan ketuk dua jari, lalu tunjukkan hasil.
   > 🎤 "Lalu mengetuk layar dengan dua jari, untuk melihat kecepatan dan rasa lelah. Analisisnya memakai FFT."

🛑 **Berhenti di:** hub, tab Gerak Tangan.

### T23 · Riwayat getaran tangan · ○ · 15 dtk
**Mulai di:** hub, tab Gerak Tangan

1. ▶ Klik **Riwayat Getaran Tangan**.
   > 🎤 "Data getaran tangan juga bisa direkam dari sensor HP Android. Itu saya demokan di bagian mobile."

🛑 **Berhenti di:** hub. Klik **Ringkasan & Cetak PDF**.

### T24 · Ringkasan & PDF · ★ · 30 dtk
**Mulai di:** hub

1. ▶ Klik **Ringkasan & Cetak PDF**. Scroll ringkasan.
   > 🎤 "Semua hasil deteksi dini dikumpulkan dalam satu ringkasan, dan bisa dicetak jadi PDF untuk dibawa ke dokter."

🛑 **Berhenti di:** `/app/ringkasan-deteksi`. Klik menu **Wawancara**.

---

# D. WAWANCARA (menu **Wawancara**, `/app/skrining`)

### T25 · Katalog modul · ★ · 25 dtk
**Mulai di:** `/app/skrining`

1. ▶ Scroll katalog, buka modul **Demam Berdarah**.
   > 🎤 "Ini wawancara klinis terpandu: ada tiga puluh lima modul dengan dua ratus sembilan puluh tiga pertanyaan. Perlu diketahui, mesin wawancaranya deterministik, bukan LLM, jadi hasilnya konsisten dan bisa diuji."

🛑 **Berhenti di:** pertanyaan pertama modul Demam Berdarah.

### T26 · Menjawab & percabangan · ★ · 60 dtk
**Mulai di:** pertanyaan pertama

1. ▶ Jawab 3-4 pertanyaan. Tunjuk bilah progres.
   > 🎤 "Pertanyaan diajukan satu per satu, dengan progres yang terlihat."
2. ▶ Pilih jawaban yang memunculkan pertanyaan lanjutan.
   > 🎤 "Perhatikan: kalau jawabannya ya, muncul pertanyaan lanjutan. Kalau tidak, pertanyaan itu dilewati. Ini percabangan kondisional, ada sembilan jenis di sistem."

🛑 **Berhenti di:** pertanyaan terakhir.

### T27 · Hasil wawancara · ★ · 40 dtk
**Mulai di:** pertanyaan terakhir

1. ▶ Kirim jawaban, tunjukkan layar hasil.
   > 🎤 "Hasil menampilkan tingkat risiko beserta alasannya."
2. ▶ Klik tombol bukti/referensi, lalu **Simpan ke SOAP**.
   > 🎤 "Setiap hasil bisa dilacak ke sumber rujukannya, dan bisa disimpan ke catatan SOAP. Hasilnya bersifat skrining, bukan diagnosis."

🛑 **Berhenti di:** layar hasil. Klik menu **Pindai**.

---

# E. PINDAI (menu **Pindai**, `/app/pindai`)

### T28 · Pindai kulit · ★ · 40 dtk
**Mulai di:** `/app/pindai?tab=derma`

1. ▶ Unggah foto kulit contoh. Atur fokus gambar.
   > 🎤 "DermaScan menganalisis foto kulit. Pengguna bisa mengatur area fokus sebelum dianalisis."
2. ▶ Tunjukkan hasil dan penjelasannya.
   > 🎤 "Analisisnya memakai Gemini di backend. Hasilnya selalu disertai batasan, karena ini penjelasan awal, bukan diagnosis dokter."

🛑 **Berhenti di:** layar hasil. Klik tab **Luka**.

### T29 · Pindai luka · ★ · 40 dtk
**Mulai di:** tab **Luka**

1. ▶ Unggah foto luka contoh, tunjukkan hasil.
   > 🎤 "WoundScan menilai luka dan memberi langkah pertolongan pertama, lengkap dengan tanda bahaya yang harus segera ke dokter."

🛑 **Berhenti di:** layar hasil. Klik tab **Hasil Lab**.

### T30 · Pindai hasil lab · ★ · 40 dtk
**Mulai di:** tab **Hasil Lab**

1. ▶ Unggah gambar hasil lab, tunjukkan nilai terbaca.
   > 🎤 "LabScan membaca hasil lab dari foto, lalu memetakan tiap pemeriksaan ke kode LOINC dan menjelaskannya dengan rujukan."
2. ▶ Klik **Simpan ke SOAP**.
   > 🎤 "Hasilnya bisa langsung disimpan ke catatan SOAP."

🛑 **Berhenti di:** hasil lab. Klik menu **Chat AI**.

---

# F. CHAT AI (menu **Chat AI**, `/app/chat`)

### T31 · Pertanyaan bersumber · ★ · 50 dtk
**Mulai di:** `/app/chat`

1. ▶ Pilih starter prompt atau ketik "maag saya kambuh". Tunjukkan langkah berpikirnya.
   > 🎤 "Pengguna menulis keluhan dengan bahasa sehari-hari. Chat AI bertanya lebih lanjut dan mencari panduan yang sesuai."
2. ▶ Tunjuk sitasi, klik satu.
   > 🎤 "Jawabannya disertai sumber dari pedoman Kemenkes, WHO, dan BPOM, jadi bisa diperiksa, tidak mengarang."

🛑 **Berhenti di:** percakapan terbuka.

### T32 · Gejala darurat (red flag) · ★ · 30 dtk
**Mulai di:** percakapan baru

1. ▶ Ketik: "nyeri dada menjalar ke lengan kiri dan sesak". Kirim.
   > 🎤 "Sekarang saya ketik gejala yang berbahaya."
2. ▶ Tunjukkan pemberitahuan darurat.
   > 🎤 "Sistem langsung mengenali tanda bahaya dan mengarahkan ke bantuan darurat. Ini aturan deterministik yang selalu memilih jalur aman, bukan keputusan AI."

🛑 **Berhenti di:** pemberitahuan darurat.

### T33 · Obat & saran pengingat · ○ · 25 dtk
**Mulai di:** percakapan yang menyebut obat

1. ▶ Buka kartu obat, lalu dialog saran pengingat.
   > 🎤 "Kalau jawabannya menyebut obat, pengguna bisa melihat detail obat dan langsung membuat pengingat."
- ⚠ Jalur persisnya dicek saat gladi.

🛑 **Berhenti di:** dialog pengingat. Klik menu **Radar**.

---

# G. RADAR, PENGINGAT, CATATAN

### T34 · Radar faskes & apotek · ★ · 30 dtk
**Mulai di:** `/app/radar`

1. ▶ Izinkan lokasi (atau ketik kota). Tunjukkan daftar faskes. Buka satu detail.
   > 🎤 "Radar mencari puskesmas, klinik, dan apotek terdekat dari lokasi pengguna. Bisa juga mengetik kota atau alamat secara manual."

🛑 **Berhenti di:** `/app/radar`. Klik menu **Pengingat**.

### T35 · Pengingat obat · ★ · 40 dtk
**Mulai di:** `/app/pengingat`

1. ▶ Tambah pengingat baru lewat modal.
   > 🎤 "Pengguna mengatur jadwal obat atau perawatan luka, dengan satu atau beberapa jam."
2. ▶ Tandai satu dosis. Buka tab analitik kepatuhan.
   > 🎤 "Setiap dosis bisa ditandai sudah dilakukan atau dilewati, lalu terlihat seberapa rutin pengguna menjalankannya. Pengingat dikirim lewat Web Push dan Telegram."

🛑 **Berhenti di:** `/app/pengingat`. Klik menu **Catatan**.

### T36 · Catatan SOAP · ★ · 40 dtk
**Mulai di:** `/app/catatan`

1. ▶ Tunjukkan daftar SOAP per grup. Buka SOAP hipertensi.
   > 🎤 "Setiap konsultasi dirapikan jadi catatan SOAP: keluhan, hasil periksa, penilaian, dan rencana. Formatnya mengikuti Permenkes nomor 24 tahun 2022."
2. ▶ Tunjukkan tiga entri berurutan.
   > 🎤 "Pada kasus hipertensi, ada tiga entri yang menunjukkan perkembangan dari waktu ke waktu."

🛑 **Berhenti di:** detail SOAP.

### T37 · Segel integritas & QR · ★ · 45 dtk
**Mulai di:** detail SOAP

1. ▶ Tunjuk kartu **segel integritas**.
   > 🎤 "Setiap catatan punya segel integritas, supaya isinya terjaga."
2. ▶ Klik bagikan, buat QR. Buka tautan di tab privat (tanpa login), lalu kembali dan cabut QR.
   > 🎤 "Catatan bisa dibagikan lewat QR. Tautannya aktif sampai pasien mencabutnya. Perlu dicatat: ini berstatus pratinjau, bukan rekam medis resmi bertanda tangan."

🛑 **Berhenti di:** `/app/catatan`. Klik menu **Komunitas**.

---

# H. KOMUNITAS → KONSULTASI → DOKTER → ADMIN

### T38 · Komunitas · ○ · 35 dtk
**Mulai di:** `/komunitas`

1. ▶ Scroll feed, buka satu postingan dengan komentar.
   > 🎤 "Komunitas adalah tempat berbagi cerita dan edukasi kesehatan. Pengguna bisa memposting teks, foto, atau video, lalu menyukai, mengomentari, dan menyimpan."

🛑 **Berhenti di:** `/komunitas`. Klik menu **Chats**.

### T39 · Pesan langsung · ○ · 20 dtk
**Mulai di:** `/app/chats`

1. ▶ Buka percakapan dengan dr. Laras.
   > 🎤 "Pesan langsung memungkinkan pasien dan dokter berkomunikasi, dengan moderasi untuk menjaga keamanan."

🛑 **Berhenti di:** `/app/chats`. Klik menu **Konsultasi**.

### T40 · Pasien memesan konsultasi · ★ · 45 dtk
**Mulai di:** `/app/konsultasi`

1. ▶ Buka direktori dokter, pilih dr. Laras Pramesti.
   > 🎤 "Pasien memilih dari dokter yang sudah terverifikasi."
2. ▶ Pilih slot video, isi keluhan, kirim. Status menjadi menunggu.
   > 🎤 "Lalu memilih jadwal yang masih kosong dan mengajukan konsultasi. Sekarang statusnya menunggu persetujuan dokter."

🛑 **Berhenti di:** status menunggu. **Pindah ke Profil Chrome B (dokter).**

### T41 · Dokter menyetujui · ★ · 30 dtk
**Mulai di (Profil B):** `/app/dokter`

1. ▶ Klik menu **Permintaan Konsultasi**, buka permintaan Sari, terima.
   > 🎤 "Di sisi dokter, permintaan masuk ke portal dokter. Dokter menyetujuinya, dan baru setelah itu ruang video bisa dibuka."

🛑 **Berhenti di:** `/app/dokter/permintaan`.

### T42 · Kalender dokter · ○ · 20 dtk
**Mulai di (Profil B):** portal dokter

1. ▶ Klik **Kalender Jadwal**.
   > 🎤 "Dokter mengatur sendiri slot jadwalnya, baik video maupun tatap muka."

🛑 **Berhenti di:** portal dokter.

### T43 · Konsultasi video · ★ · 60 dtk
**Scene:** `LAYAR-SAJA` (kamera dipakai Daily) · **Mulai di:** `/app/konsultasi/[id]` konsultasi yang sudah terkonfirmasi

1. ▶ Masuk ruang video. Wajah tampil di panggilan.
   > 🎤 "Inilah konsultasi video. Pasien masuk ruang yang aman lewat Daily."
2. ▶ Sapa dokter, bagikan SOAP privat saat panggilan.
   > 🎤 "Selama panggilan, pasien bisa mengirim catatan SOAP secara privat ke dokter, supaya dokter paham riwayatnya tanpa mengulang cerita dari awal."
3. ▶ Akhiri panggilan.

🛑 **Berhenti di:** `/app/konsultasi`.
- ⚠ Cek di gladi: apakah ruang bisa dibuka di luar jam slot.

### T44 · Dokter membuka data pasien (PIN/QR) · ★ · 50 dtk
**Scene:** `LAYAR+WAJAH` · **Mulai di (Profil B):** `/app/periksa`

1. ▶ Masukkan PIN atau pindai QR pasien. Tunjukkan lembar klinis cepat.
   > 🎤 "Dokter tidak bisa membuka data pasien sembarangan. Harus ada PIN atau QR dari pasien, dan aksesnya sementara."
2. ▶ Tunjuk alergi (amoksisilin), buka form resep.
   > 🎤 "Setelah terbuka, dokter melihat ringkasan klinis, termasuk alergi, lalu bisa menulis resep."

🛑 **Berhenti di:** form resep.

### T45 · Panel admin · ○ · 30 dtk
**Mulai di:** `/app/admin` (akun admin, bila ada)

1. ▶ Tunjukkan ringkasan, tab dokter, laporan, audit.
   > 🎤 "Admin memverifikasi dokter, memantau komunitas, dan melihat jejak audit."

🛑 **Berhenti di:** panel admin.

---

# I. MOBILE (scrcpy, scene `LAYAR+WAJAH`)

### M01 · Login & menu bawah · ★ · 40 dtk
**Mulai di:** layar awal aplikasi

1. ▶ Masuk. Ketuk dock berurutan: **Chat AI → Chats → Pindai → Radar → Catatan → Beranda**.
   > 🎤 "Ini aplikasi Flutter-nya. Navigasi bawahnya sama dengan web: Beranda, Chat AI, Chats, Pindai, Radar, dan Catatan."

🛑 **Berhenti di:** Beranda mobile.

### M02 · Detak jantung kamera · ★ · 45 dtk
**Mulai di:** Beranda mobile

1. ▶ Buka detak jantung. Letakkan jari di kamera belakang. Tunggu hasil.
   > 🎤 "Fitur yang hanya masuk akal di HP: detak jantung lewat kamera. Jari menutup kamera dan lampu, lalu aplikasi membaca perubahan warna ujung jari untuk menghitung BPM."

🛑 **Berhenti di:** layar hasil.

### M03 · Tremor sensor · ★ · 35 dtk
**Mulai di:** menu deteksi dini mobile

1. ▶ Buka tes getaran tangan. Pegang HP lurus. Tunjukkan hasil.
   > 🎤 "Di sini sensor gerak HP membaca getaran tangan. Karena memakai sensor asli, hasilnya lebih akurat dibanding versi web."

🛑 **Berhenti di:** layar hasil.

### M04 · Keseimbangan · ○ · 30 dtk
**Mulai di:** menu motorik mobile

1. ▶ Jalankan tes Romberg, tunjukkan hasil.
   > 🎤 "Tes keseimbangan Romberg, dengan sensor ponsel."

🛑 **Berhenti di:** hub deteksi dini mobile.

### M05 · Hub mobile · ○ · 25 dtk
**Mulai di:** hub deteksi dini mobile

1. ▶ Scroll sembilan kartu.
   > 🎤 "Versi web punya dua belas instrumen, versi mobile sembilan. Sisanya hanya masuk akal di layar besar."

🛑 **Berhenti di:** hub.

### M06 · SOS & radar mobile · ○ · 25 dtk
**Mulai di:** Beranda mobile

1. ▶ Ketuk **119 SOS** (batalkan hitung mundur), lalu dock **Radar**.
   > 🎤 "Tombol SOS dan radar faskes juga tersedia di HP."

🛑 **Berhenti di:** Radar mobile.

### M07 · Dokter di HP · ○ · 30 dtk
**Mulai di:** login mobile

1. ▶ Masuk sebagai dokter. Buka dashboard dokter.
   > 🎤 "Dokter juga punya dashboard di HP untuk melihat konsultasi."

🛑 **Berhenti di:** dashboard dokter.

---

# J. DI BALIK LAYAR (terminal & editor, scene `LAYAR+WAJAH`, font besar)

*Bagian ini menjawab rubrik penilaian. Juri tidak selalu membuka repo, jadi tunjukkan di video.*

### B01 · Satu perintah jalan · ★ · 40 dtk
1. ▶ Ketik `./bantusehat up` (percepat bagian build 10x saat edit). Buka `localhost:3000`, `localhost:8000/docs`, `localhost:54324`.
   > 🎤 "Siapa pun bisa menjalankannya dengan satu perintah. Syaratnya hanya Docker. Database Supabase lokal, enam puluh enam migrasi, dan data awal ikut hidup otomatis."

### B02 · Keamanan · ★ · 40 dtk
1. ▶ Tunjukkan jumlah policy RLS di migrasi. Jalankan `backend/tests/test_unauthorized_access_matrix.py`.
   > 🎤 "Ada enam puluh satu policy RLS di database, dan sebuah tes otomatis yang memastikan akses tidak sah ditolak."

### B03 · Performa · ★ · 30 dtk
1. ▶ Buka `docs/rubric/06-performance.md`, sorot tabel angka. Tunjukkan header `Server-Timing` di DevTools.
   > 🎤 "Saya mengukur dan memperbaiki bottleneck. Verifikasi login turun dari empat ratus delapan belas milidetik menjadi nol koma delapan, karena JWT diverifikasi lokal. Panggilan Supabase turun dari empat ratus enam belas menjadi seratus enam puluh tujuh milidetik."

### B04 · Arsitektur · ○ · 30 dtk
1. ▶ Buka diagram Mermaid di `README.md`, lalu `ARCHITECTURE.md`. Jalankan `test_ponytail_architecture.py`.
   > 🎤 "Arsitekturnya Clean Architecture di tiga platform, dan aturannya ditegakkan oleh tes otomatis, bukan sekadar niat."

### B05 · Database · ○ · 25 dtk
1. ▶ Buka `docs/database/ERD.md`.
   > 🎤 "Skemanya terdokumentasi dalam ERD, dengan lima puluh sembilan index, termasuk HNSW untuk pencarian vektor dan GIN untuk pencarian teks."

---

# K. PENUTUP

### T46 · Penutup · ★ · 35 dtk
**Scene:** WAJAH-PENUH

1. ▶ Tatap kamera.
   > 🎤 "Itulah BantuSehat: skrining terpandu, deteksi dini, chat klinis bersumber, konsultasi video, sampai SOS darurat. Saya ingin jujur: ini alat skrining dan edukasi, bukan pengganti dokter, dan batasannya saya tulis terang di aplikasinya. Terima kasih sudah menonton."

---

# Urutan merekam (beda dengan urutan tayang)

Rekam berdasarkan akun supaya tidak bolak-balik ganti profil:

1. Semua take Profil A (T02-T40, T43)
2. Take Profil B (T41, T42, T44, T45)
3. Take HP (M01-M07)
4. Take terminal (B01-B05)
5. Wajah penuh (T01, T46) terakhir, saat sudah santai

# Paket durasi

| Paket | Isi | Mentah | Setelah edit (perkiraan) |
|---|---|---|---|
| Penuh | 58 take (★ + ○) | 32,4 mnt | 26-28 mnt |
| Sedang | 37 take ★ saja | 23,9 mnt | 19-20 mnt |
| Ringkas | 15 take: T01, T02, T06, T10, T13, T17, T27, T30, T32, T37, T43, M02, B01, B02, T46 | 10,2 mnt | 8-9 mnt |
| Highlight | potongan 3-6 detik dari Ringkas | - | 60-90 dtk |
