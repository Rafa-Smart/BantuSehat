<div align="center">

# BantuSehat

### Pendamping kesehatan keluarga Indonesia: dari keluhan pertama sampai konsultasi dokter, dalam satu aplikasi.

**Wawancara klinis terpandu · Deteksi dini lewat ponsel · Chat AI bersumber resmi dengan triase darurat · Pindai lab, kulit, dan luka · Catatan SOAP yang bisa dibagikan ke dokter · Konsultasi video**

[![Web](https://img.shields.io/badge/Web-bantusehat.web.id-0ea5a4)](https://www.bantusehat.web.id)
![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688)
![Next.js](https://img.shields.io/badge/Web-Next.js-000000)
![Flutter](https://img.shields.io/badge/Mobile-Flutter-02569B)
![Supabase](https://img.shields.io/badge/Data-Supabase%20%C2%B7%20Postgres%20%C2%B7%20pgvector-3ECF8E)
![Tests](https://img.shields.io/badge/Tes%20otomatis-4.879%20backend-2ea44f)

[Coba langsung](https://www.bantusehat.web.id) · [Panduan juri 10 menit](docs/REVIEWER_GUIDE.md) · [Arsitektur](ARCHITECTURE.md) · [Galeri tampilan](#galeri-tampilan-aplikasi)

</div>

> Dibuat untuk **Traspac Competition 2027**. Setiap angka di dokumen ini bisa diperiksa ulang dari kode, basis data produksi, atau skrip yang ada di repositori (lihat [Cara memverifikasi klaim](#cara-memverifikasi-klaim-di-readme-ini)).
> BantuSehat adalah alat bantu **skrining dan pra-konsultasi**, bukan alat diagnosis.

---

## Daftar isi

1. [Masalah yang diselesaikan](#masalah-yang-diselesaikan)
2. [Satu hari bersama BantuSehat](#satu-hari-bersama-bantusehat)
3. [Fitur dan cara kerjanya](#fitur-dan-cara-kerjanya)
4. [Arsitektur](#arsitektur)
5. [Mengapa BantuSehat layak menang: 9 kriteria penilaian](#mengapa-bantusehat-layak-menang-9-kriteria-penilaian)
6. [Alat CLI `./bantusehat`](#alat-cli-bantusehat)
7. [Jalankan dalam satu perintah](#jalankan-dalam-satu-perintah)
8. [Tumpukan teknologi dan alasannya](#tumpukan-teknologi-dan-alasannya)
9. [Keamanan dan privasi](#keamanan-dan-privasi)
10. [Pengujian dan CI](#pengujian-dan-ci)
11. [Struktur repositori](#struktur-repositori)
12. [Cara memverifikasi klaim di README ini](#cara-memverifikasi-klaim-di-readme-ini)
13. [Peta dokumentasi](#peta-dokumentasi)
14. [Galeri tampilan aplikasi](#galeri-tampilan-aplikasi)
15. [Lisensi](#lisensi)

---

## Masalah yang diselesaikan

Layanan kesehatan primer di Indonesia punya tiga hambatan yang saling menumpuk:

1. **Keluhan datang tidak terstruktur.** Pasien sulit merangkum gejala, durasi, dan riwayatnya. Waktu konsultasi yang singkat habis untuk menggali hal dasar.
2. **Deteksi dini jarang terjangkau.** Tes penglihatan, pendengaran, daya ingat, tremor, dan pemantauan tekanan darah atau gula darah tersebar di banyak tempat dan sering baru dilakukan setelah gejala parah.
3. **Informasi di internet tidak membedakan keluhan ringan dari tanda bahaya.** Pencarian gejala bisa menenangkan orang yang sebenarnya perlu ke IGD, atau menakutkan orang yang sehat.

BantuSehat menutup ketiganya dengan satu alur: **cerita keluhan → wawancara terpandu dan pemeriksaan mandiri → ringkasan SOAP → konsultasi dokter**, dengan jalur darurat yang selalu terbuka.

---

## Satu hari bersama BantuSehat

| Waktu | Yang terjadi | Bagian aplikasi |
|---|---|---|
| Pagi | Beranda menampilkan jadwal obat hari ini dan kepatuhan minggu ini | Beranda, Pengingat |
| Siang | Pasien merasa pusing dan menulis keluhannya. AI bertanya balik (sejak kapan, seberapa berat), menjawab dengan sitasi pedoman resmi, dan langsung mengarahkan ke 119 bila ada tanda bahaya | Chat AI |
| Sore | Pasien mengikuti wawancara terpandu lalu tes buta warna dan ketajaman mata. Hasilnya tersimpan sebagai catatan SOAP | Wawancara, Deteksi Dini, Catatan |
| Malam | Pasien memotret hasil lab. Aplikasi menjelaskannya dengan bahasa awam, menandai nilai di luar batas normal, lalu mencarikan faskes terdekat | Pindai, Radar |
| Esok hari | Pasien memilih jadwal dokter, mengirim permintaan, membagikan SOAP lewat QR, lalu berkonsultasi video. Dokter membaca ringkasan klinis yang sudah rapi | Konsultasi, SOAP, Portal Dokter |

Tombol **SOS 119** dan profil medis darurat (ICE) bisa dibuka tanpa login.

---

## Fitur dan cara kerjanya

Setiap fitur di bawah dijelaskan dengan tiga hal: **apa yang dialami pengguna**, **bagaimana cara kerjanya secara teknis**, dan **di mana kodenya**. Semua alat bersifat **skrining dan pra-konsultasi**, bukan diagnosis: hasilnya selalu mengarahkan ke tenaga kesehatan.

### Ringkasan

| Fitur | Cakupan terverifikasi | Kode utama |
|---|---|---|
| Wawancara klinis terpandu | 35 modul, 293 pertanyaan, 99 aturan risiko, 140 luaran | [`screening_engine.py`](backend/app/application/use_cases/screening/screening_engine.py) |
| Chat AI berbasis agen | Alur 7 tahap, triase darurat sebelum AI, RAG 136 potongan pedoman, sitasi | [`conduct_clinical_chat.py`](backend/app/application/use_cases/conduct_clinical_chat.py) |
| Draf pengingat dari chat | Bahasa apa pun, disetujui pasien lewat pop-up | [`propose_reminder_draft.py`](backend/app/application/use_cases/propose_reminder_draft.py) |
| Deteksi dini multi-modal | 16 alat dalam 5 domain, sensor ponsel | [`early_detection_catalog.dart`](mobile/lib/presentation/widgets/early_detection/early_detection_catalog.dart) |
| Pindai: lab, kulit, luka, detak jantung | LabScan, DermaScan, WoundScan, PPG kamera | [`scanner_hub_screen.dart`](mobile/lib/presentation/screens/scanner_hub_screen.dart) |
| Catatan SOAP dan berbagi QR | Pratinjau SOAP otomatis, QR yang bisa dicabut | [`generate_soap_preview.py`](backend/app/application/use_cases/generate_soap_preview.py), [`SOAP_SHARING.md`](docs/SOAP_SHARING.md) |
| Konsultasi dokter | Jadwal, persetujuan, video call | [`consultations_mixin.py`](backend/app/application/services/community/consultations_mixin.py) |
| Komunitas dan pesan langsung | Postingan, komentar, DM, moderasi | [`routers/community/`](backend/app/presentation/api/v1/routers/community) |
| Radar faskes dan obat | 3.280 fasilitas, 31 obat umum | [`radar_screen.dart`](mobile/lib/presentation/screens/radar_screen.dart) |
| Pengingat dan notifikasi | Telegram, Web Push | [`manage_telegram_notifications.py`](backend/app/application/use_cases/manage_telegram_notifications.py) |
| SOS dan profil darurat | Hitung mundur, 119, tanpa login | [`emergency_sos_screen.dart`](mobile/lib/presentation/screens/emergency_sos_screen.dart) |
| Akun, keluarga, keamanan | Kunci aplikasi, UU PDP, hapus akun | [`app_lock_screen.dart`](mobile/lib/presentation/security/app_lock_screen.dart) |

### 1. Wawancara klinis terpandu

**Yang dialami pengguna.** Pasien memilih topik keluhan, lalu menjawab pertanyaan satu per satu. Pertanyaan menyesuaikan jawaban sebelumnya. Di akhir ada ringkasan risiko dengan bahasa awam dan tombol untuk lanjut ke chat, radar faskes, atau catatan SOAP.

**Cara kerja.**
- Isi wawancara ada di basis data, bukan di kode: **35 modul**, **293 pertanyaan**, **99 aturan risiko**, dan **140 luaran**. Menambah modul cukup menambah baris data.
- Sebagian pertanyaan **bercabang** (`show_if`): 9 pertanyaan hanya muncul bila jawaban sebelumnya memenuhi syarat.
- `ScreeningEngine` menghitung risiko **secara deterministik** dari aturan, tanpa model bahasa. Jawaban yang sama selalu menghasilkan hasil yang sama, sehingga bisa diuji dan diaudit.
- Status modul dicatat: 31 modul `approved_clinical`, 4 modul `evidence_reviewed_public_preview`. Sumber rujukannya ada di [`SCREENING_METHODOLOGY_AND_REFERENCES.md`](docs/SCREENING_METHODOLOGY_AND_REFERENCES.md).

### 2. Chat AI berbasis agen

**Yang dialami pengguna.** Pasien menulis keluhan seperti ke dokter. Asisten menjawab dengan sitasi pedoman, **bertanya balik** bila data kurang, dan langsung mengarahkan ke 119 bila ada tanda bahaya. Pasien juga bisa membuka chat dari hasil wawancara, deteksi dini, pemindaian, atau catatan SOAP, sehingga asisten **membaca konteks itu** dan tidak mengulang pertanyaan yang jawabannya sudah diketahui.

**Cara kerja.** Satu giliran chat berjalan sebagai alur agen bertahap ([`conduct_clinical_chat.py`](backend/app/application/use_cases/conduct_clinical_chat.py), tiap tahap di [`clinical_chat/`](backend/app/application/use_cases/clinical_chat)). Tahapnya tetap dan terkontrol, dan tiap tahap memancarkan "langkah berpikir" yang ditampilkan ke pasien secara langsung (*streaming*):

| Tahap | Yang dilakukan |
|---|---|
| 1. Konteks | Menggabungkan hasil skrining, hasil pindai, **catatan SOAP yang dipilih pasien**, profil medis, dan riwayat chat. Tidak ada konteks diam-diam: tanpa pilihan pasien, SOAP tidak dibaca. Pesan dibatasi 4.000 karakter |
| 2. Gerbang darurat | **Sebelum** model bahasa dipanggil, triase deterministik memeriksa tanda bahaya (misalnya tanda stroke, sakit kepala yang sangat hebat dan mendadak, anafilaksis). Bila ada, jawaban 119 keluar tanpa menunggu AI. Pesan yang menunjukkan krisis keselamatan diri dijawab dengan layanan darurat 119 (tekan 8) dan ajakan menghubungi orang terdekat. Jalur ini tidak bergantung pada basis data atau AI |
| 2b. Pagar topik | Pesan di luar kesehatan atau yang mencoba mengubah aturan asisten (*prompt injection*) ditolak tanpa memanggil AI |
| 3. Pencarian rujukan (RAG) | Pencarian vektor `pgvector` atas **136 potongan pedoman** (acuan utama KMK 1186/2022 dan rujukan Kemenkes dan WHO). Ambang kemiripan bertahap: 0,65 lebih dulu, lalu 0,50, maksimal 4 potongan |
| 4. Pembuatan jawaban | Model Gemini atau Groq menjawab **berdasarkan potongan yang ditemukan**, dengan nada empatik. Mode **Dalami** memeriksa kemiripan dengan jawaban sebelumnya (batas 0,60) agar tidak mengulang. Bila AI gagal, tersedia jawaban cadangan dari triase yang aman |
| 5. Pertanyaan lanjutan | Menyiapkan pertanyaan klarifikasi bergaya pilihan, **tanpa duplikasi**: pertanyaan yang jawabannya sudah diketahui dari skrining atau profil dilewati dan dicatat alasannya |
| 6. Draf pengingat | Bila pasien meminta pengingat obat, draf disiapkan (lihat fitur berikutnya) |
| Penutup | Sitasi sumber dirapikan, lalu pesan dan sitasi disimpan sebagai **jejak audit** |

Kunci API AI disimpan **terenkripsi di tabel**, dirotasi otomatis, dan kunci yang ditolak masuk masa jeda ([`ai_key_pool.py`](backend/app/application/services/ai_key_pool.py), [`AI_KEY_ROTATION.md`](docs/AI_KEY_ROTATION.md)). Prinsipnya: **AI menjelaskan dan bertanya, aturan yang memutuskan keselamatan.**

### 3. Draf pengingat dari chat

**Yang dialami pengguna.** Pasien cukup menulis "ingatkan paracetamol jam 7 mulai besok". Muncul pop-up berisi draf (obat, jam, tanggal mulai). Pengingat baru dibuat setelah pasien menyetujuinya.

**Cara kerja.** Model bahasa membaca **maksud** pesan sehingga bahasa apa pun terbaca. Aturan kata kunci menjadi cadangan bila AI tidak tersedia. Tahap ini hanya membuat **draf** dan **tidak menulis data**. Penyimpanan terjadi di langkah terpisah setelah persetujuan pasien. Kode: [`propose_reminder_draft.py`](backend/app/application/use_cases/propose_reminder_draft.py), alur lengkap di [`alur-pengingat.md`](docs/alur-pengingat.md).

### 4. Deteksi dini multi-modal (Android)

**Yang dialami pengguna.** Katalog **16 alat dalam 5 domain**: penglihatan, pendengaran, daya ingat dan berpikir, gerak dan keseimbangan, serta tubuh dan kehamilan. Tiap hasil bisa dibawa ke chat atau disimpan ke SOAP.

| Alat | Cara kerja |
|---|---|
| Ketajaman mata | Metode *staircase* adaptif: mulai dari ukuran huruf yang jelas, naik-turun sesuai jawaban, hasil dalam logMAR. Klasifikasi gangguan mengikuti ambang WHO ICD-11 (2018). Layar dikalibrasi lebih dulu ([`visual_acuity_staircase.dart`](mobile/lib/domain/services/visual_acuity_staircase.dart)) |
| Buta warna | Pelat semu-isokromatik yang dibuat oleh generator sendiri secara deterministik. Ini **bukan** pelat Ishihara resmi ([`color_plate_generator.dart`](mobile/lib/domain/services/color_plate_generator.dart)) |
| Kontras dan astigmatisme | Tes tampilan di layar dengan hasil indikatif |
| Pendengaran | Nada murni per frekuensi dengan headphone, hasil indikasi awal, bukan audiometri |
| Daya ingat dan berpikir | Kewaspadaan (PVT), memori tertunda, Stroop, menggambar jam |
| Spiral, ketuk jari, keseimbangan | Menggambar spiral di kanvas kustom, ketuk layar untuk kecepatan dan rasa lelah, berdiri diam 15 detik |
| **Rekam getaran tangan (sensor)** | Hitung mundur 3 detik, lalu ponsel dipegang di 3 posisi (diam, tangan terangkat, bergerak). Sinyal akselerometer dan giroskop dianalisis: laju sampel harus minimal 25 Hz dan jitter dibatasi, bila tidak rekaman **ditolak**. Fitur yang dihitung antara lain frekuensi dominan, RMS, dan ringkasan spektrum ([`tremor_signal_processor.dart`](mobile/lib/domain/services/tremor_signal_processor.dart)). Hasilnya ringkasan teknis, bukan diagnosis tremor |
| Tekanan darah, gula darah, IMT, suhu, SpO₂, tidur | Pencatatan manual dari alat pasien, dinilai dengan batas rujukan: PERKENI 2021 untuk gula darah, WHO Asia-Pasifik dan Kemenkes untuk IMT dan lingkar perut, di bawah 95% dan 90% untuk SpO₂, 7-9 jam untuk tidur dewasa |
| Linimasa tubuh | Semua catatan per tanggal dengan status baik, perlu perhatian, atau segera periksa |
| Hitung gerakan bayi | Penghitung sampai 10 gerakan, dengan anjuran periksa bila pola berubah |

Web hanya menampilkan riwayat dan menandai alat berbasis sensor sebagai fitur Android, karena IMU dan kamera ada di ponsel.

### 5. Pindai: lab, kulit, luka, detak jantung

| Pemindai | Cara kerja |
|---|---|
| **LabScan** | Foto hasil lab dibaca OCR (atau teks dari berkas lewat MarkItDown), diurai, lalu **dicocokkan ke kamus LOINC Kemenkes**. Nilai di luar batas ditandai, disimpan ke `lab_records`, dan dijelaskan dengan bahasa awam memakai RAG topik interpretasi lab ([`normalize_lab_report.py`](backend/app/application/use_cases/normalize_lab_report.py)) |
| **DermaScan** | Foto kelainan kulit dianalisis model di backend dan hasilnya dijelaskan awam dengan peringatan keterbatasan ([`analyze_skin_lesion.py`](backend/app/application/use_cases/analyze_skin_lesion.py)) |
| **WoundScan** | Mengenali jenis luka, fase penyembuhan, P3K, dan tanda infeksi. Bendera tetanus hanya menjadi **pemicu penilaian tenaga kesehatan**, karena foto tidak bisa memastikan riwayat vaksin ([`analyze_wound.py`](backend/app/application/use_cases/analyze_wound.py), [`woundscan-safety-sources.md`](docs/woundscan-safety-sources.md)) |
| **PPG (detak jantung dari kamera)** | Jari menutup lensa belakang dengan lampu kilat menyala. Eksposur dan fokus **dikunci** setelah jeda singkat agar tidak meredam denyut. Kecerahan dirata-rata dari 50% area tengah. Sinyal di-*resample* ke grid waktu seragam, disaring *Butterworth* orde-2 maju-mundur (tanpa pergeseran fase), artefak (jari bergeser, auto-exposure) dipotong secara robust (MAD), lalu BPM diambil dari puncak spektrum jendela Hann. Bila puncak ternyata harmonik ke-2 (takik dikrotik), frekuensinya diturunkan satu oktaf. **Kualitas sinyal** dihitung dari rasio daya di sekitar BPM dan harmoniknya. Tampilan langsung memakai jendela 10 detik terakhir yang diperbarui tiap sekitar 1 detik ([`ppg_dsp.dart`](mobile/lib/domain/services/ppg_dsp.dart)). Hasilnya indikasi awal, bukan EKG |

Foto asli dan hasil pindai ikut tersimpan di SOAP.

### 6. Catatan SOAP dan berbagi lewat QR

**Yang dialami pengguna.** Semua hasil (wawancara, tes, pindai, chat) dirangkum menjadi catatan **SOAP**: *Subjective*, *Objective*, *Assessment*, *Plan*. Pasien bisa menyunting tiap bagian, mengelompokkan per hari, dan membagikannya ke dokter.

**Cara kerja pembuatan.** [`generate_soap_preview.py`](backend/app/application/use_cases/generate_soap_preview.py) memuat profil dulu (untuk bagian Subjective), lalu menjalankan semua kueri yang tidak saling bergantung **secara paralel**. Bagian Assessment berisi sintesis klinis dengan kode ICD-10, dan Plan berisi farmakoterapi sesuai golongan BPOM, tindakan non-obat, dan rujukan faskes dari Radar. Dokumen diberi *hash* SHA-256 dan data identitas disamarkan (NIK dimasking). SOAP berstatus **pratinjau analisis otomatis**, bukan rekam medis elektronik resmi bertanda tangan dokter.

**Cara kerja berbagi** ([`SOAP_SHARING.md`](docs/SOAP_SHARING.md)):
- Pasien membuat satu **QR per catatan** (atau per paket). Server hanya menyimpan **hash SHA-256 token**. Token asli dikembalikan satu kali ke pasien.
- Pemegang QR bisa membuka halaman publik tanpa login (halaman diberi `noindex`) sampai pasien menekan **Cabut akses**. QR baru untuk catatan yang sama membatalkan yang lama.
- Dokter terdaftar menekan **Simpan ke riwayat** untuk menyalin SOAP. Salinan tetap ada walau QR dicabut.
- Saat konsultasi video, pasien bisa **mengirim SOAP secara privat** tanpa QR publik. Dokter hanya bisa melihatnya selama janji berstatus `confirmed` dan jendela video aktif.

### 7. Konsultasi dokter

**Yang dialami pengguna.** Dokter membuat jadwal praktik. Pasien memilih slot dari kalender dan mengirim permintaan. Dokter menyetujui, lalu keduanya bertemu lewat **video call (Daily)**, dan SOAP pasien bisa dikirim saat itu. Status: menunggu, aktif, riwayat, tidak hadir.

**Cara kerja.** Janji dikelola di backend ([`consultations_mixin.py`](backend/app/application/services/community/consultations_mixin.py)). Ruang video dibuat sesuai jadwal ([`consultation_video_service.py`](backend/app/application/services/consultation_video_service.py)), dan notifikasi dikirim lewat Telegram atau Web Push. Dokter harus melalui verifikasi admin sebelum profilnya tampil. Video langsung membutuhkan kunci Daily.

### 8. Komunitas dan pesan langsung

Postingan, komentar (urut Terbaik atau Terbaru), suka, simpan, ikuti, laporan, dan pesan langsung. Profil dokter terverifikasi menampilkan slot praktik. Admin memoderasi laporan dan semua tindakan moderasi tercatat di log audit.

### 9. Radar faskes dan obat

**Fasilitas:** **3.280 fasilitas kesehatan** di basis data, dicari berdasarkan radius dan nama dengan data faskes resmi dan OpenStreetMap, dan bisa dibuka langsung dari hasil wawancara atau deteksi dini. **Obat:** direktori obat umum (31 entri) dengan pemisahan golongan BPOM. Obat keras tidak bisa dibeli daring. Stok dan harga tidak diperiksa secara waktu nyata.

### 10. Pengingat dan notifikasi

Pengingat obat dan perawatan luka dengan statistik kepatuhan mingguan. Pengiriman lewat **Telegram Bot** dan **Web Push** (VAPID). Kedua kanal butuh token bot dan kunci VAPID yang diisi lewat `./bantusehat setup telegram`.

### 11. SOS dan profil darurat

Tombol SOS memulai **hitung mundur yang bisa dibatalkan**, lalu mengarahkan ke 119 dan memberi tahu kontak terpercaya. **Profil medis darurat (ICE)** bisa dibuka **tanpa login**. Panggilan memakai dialer perangkat.

### 12. Akun, keluarga, dan keamanan

Multi-akun dan akun keluarga, **kunci aplikasi** (kata sandi dan sidik jari), persetujuan **UU PDP** sebagai gerbang di endpoint klinis, serta hapus akun dan data (butuh login ulang dalam 5 menit). Detail perlindungan ada di bagian [Keamanan dan privasi](#keamanan-dan-privasi).

---

## Arsitektur

```mermaid
flowchart LR
    subgraph Clients["Klien"]
        WEB["Web (Next.js App Router)"]
        MOB["Android (Flutter, sensor IMU dan kamera)"]
    end

    subgraph API["Backend FastAPI, Clean Architecture"]
        PRES["Presentation: router tipis"]
        APP["Application: use case dan ScreeningEngine"]
        DOM["Domain: entitas, port, aturan triase"]
        INFRA["Infrastructure: gateway dan repository"]
        PRES --> APP --> DOM
        INFRA --> DOM
    end

    subgraph Ext["Data dan layanan"]
        SUPA["Supabase: Postgres, pgvector, Auth, Storage, RLS"]
        LLM["Gemini dan Groq: chat, pemindai, pembaca maksud"]
        DAILY["Daily: video konsultasi"]
        OSM["Data faskes resmi dan OpenStreetMap"]
        NOTIF["Telegram Bot dan Web Push"]
    end

    WEB -->|HTTPS dan JWT| PRES
    MOB -->|HTTPS dan JWT| PRES
    INFRA --> SUPA
    INFRA --> LLM
    INFRA --> DAILY
    INFRA --> OSM
    INFRA --> NOTIF
```

Produksi: web di **Vercel**, backend di **Hugging Face Space**, data di **Supabase** (50 tabel, semuanya ber-RLS). Aturan lapisan ditegakkan oleh tes otomatis, bukan hanya konvensi: [`test_ponytail_architecture.py`](backend/tests/test_ponytail_architecture.py) untuk backend dan [`check-architecture.mjs`](web/scripts/check-architecture.mjs) untuk web. Detail di [`ARCHITECTURE.md`](ARCHITECTURE.md).

---

## Mengapa BantuSehat layak menang: 9 kriteria penilaian

Bobot mengikuti rubrik lomba. Untuk tiap kriteria ada **klaim**, **alasan teknis**, dan **bukti yang bisa dijalankan**. Dokumen bukti lengkap ada di [`docs/rubric/`](docs/rubric).

### 1. Logika Code (15%)

**Klaim:** keputusan yang menyangkut keselamatan pasien tidak diserahkan ke LLM.

- **Triase red-flag deterministik dan gagal-aman.** Sebelum model bahasa dipanggil, aturan menilai gejala darurat (nyeri dada, sesak berat, pingsan, dan sebagainya). Bila terdeteksi, atau layanan eksternal gagal, sistem langsung memberi eskalasi 119. Alasannya: LLM bisa salah dan lambat, aturan yang bisa diaudit tidak.
- **Mesin skrining berbasis data.** 35 modul JSON dengan evaluator kondisi (`all`, `any`, `not`, `equals`, `in`, `contains_any`, `greater_than_or_equal`, dan lainnya). Hasil risiko 100% dapat ditelusuri ke aturan, sehingga dokter bisa memeriksanya.
- **Pemahaman sangkalan.** "Tidak pingsan, cuma pusing" tidak dipicu sebagai darurat. Ini diuji, bukan diasumsikan.
- **Algoritma instrumen yang baku:** *adaptive staircase* 1-up 2-down untuk ketajaman mata, prosedur Hughson-Westlake untuk nada murni, FFT dan PSD berjendela Hann untuk tremor, pencarian kosinus `pgvector` dengan ambang berjenjang untuk RAG.
- **Edge case ditabelkan** beserta tes yang membuktikannya di [`01-logic.md`](docs/rubric/01-logic.md).

**Bukti:** `PYTHONPATH=.:backend .venv/bin/python -m pytest backend/tests/test_screening.py backend/tests/unit/test_chat_active_interviewer.py -q`

### 2. User Interface (15%)

**Klaim:** antarmuka dirancang untuk orang yang sedang sakit, cemas, atau berusia lanjut, bukan hanya untuk terlihat bagus.

- **Bahasa pasien, bukan bahasa sistem.** Hasil tes dijelaskan dalam kalimat awam, dengan bagian "Data pemeriksaan (untuk dokter)" yang terpisah. Panduan: [`PANDUAN_BAHASA_PASIEN.md`](docs/PANDUAN_BAHASA_PASIEN.md).
- **Maskot Bino** memberi kesan ramah di onboarding, layar kunci, dan layar kosong, sehingga aplikasi kesehatan tidak terasa dingin.
- **Aksesibilitas:** dukungan kontras tinggi, label semantik pembaca layar, skala teks besar (diuji pada 320 px dengan teks 1,3×), area sentuh besar.
- **Dua platform, satu bahasa desain:** web responsif dan aplikasi Android dengan dock bawah, menu samping, dan tab yang bisa digeser.
- **Alur ditata mengikuti perjalanan pasien**, bukan mengikuti struktur basis data. Lihat [Galeri](#galeri-tampilan-aplikasi) untuk 150 tangkapan layar nyata.

**Bukti:** [`02-ui-ux.md`](docs/rubric/02-ui-ux.md), tes widget Flutter (`cd mobile && flutter test`), dan galeri di bawah.

### 3. Keamanan Aplikasi (10%)

**Klaim:** data kesehatan dilindungi berlapis, dan setiap lapis punya tes.

- **Autentikasi:** JWT Supabase diverifikasi lokal (ES256 via JWKS). Token palsu atau kedaluwarsa menghasilkan 401, layanan auth mati menghasilkan 503 (gagal-aman).
- **Otorisasi kepemilikan:** pencegahan IDOR di lapisan aplikasi, ditambah **RLS di 50 dari 50 tabel** produksi.
- **Persetujuan UU PDP** sebagai gerbang di endpoint klinis.
- **Pembatasan laju** persisten di PostgreSQL (HTTP 429 dengan `Retry-After`).
- **Unggahan aman:** validasi magic bytes, daftar format putih, batas 5 MB dan 20 MP, encode ulang gambar.
- **Pertahanan prompt injection:** kasus uji di [`PROMPT-INJECTION-CASES.md`](docs/security/PROMPT-INJECTION-CASES.md).
- **Kunci AI dirotasi dan disimpan terenkripsi**, tidak pernah di Git. Pemindaian rahasia pada repositori dijalankan ulang dan dicatat di [`03-security.md`](docs/rubric/03-security.md) §4.
- **Aplikasi Android:** HTTPS wajib di build rilis, kunci aplikasi (kata sandi dan sidik jari), penandatanganan rilis terpisah dari kunci debug.

**Bukti:** [`test_unauthorized_access_matrix.py`](backend/tests/test_unauthorized_access_matrix.py), [`threat-model.md`](docs/security/threat-model.md), [`03-security.md`](docs/rubric/03-security.md).

### 4. Easy Development (10%)

**Klaim:** orang asing bisa menjalankan seluruh sistem dari nol tanpa membaca wiki panjang.

- **`./bantusehat up`** menyalakan Supabase lokal (Postgres dengan pgvector, Auth, REST, Storage), menerapkan **76 berkas SQL berurutan** (1 skema dasar dan 75 migrasi), mengisi data klinis, lalu menjalankan backend dan web. Prasyaratnya Docker dan Python 3.11+ (untuk CLI). Job CI `compose` membuktikannya dari nol.
- **CLI [`./bantusehat`](bantusehat)** menuntun pengisian kunci API satu per satu dan **menguji tiap kunci langsung ke penyedianya**. Kunci internal dibuat otomatis.
- **Tiga jalur** yang jelas (Docker lokal, kode lokal dengan Supabase cloud, produksi), dengan `./bantusehat doctor` untuk diagnosis.
- **Setup dibantu asisten AI**: [`docs/SETUP_DENGAN_AI_AGENT.md`](docs/SETUP_DENGAN_AI_AGENT.md) berisi aturan main agar asisten AI bertanya dulu, lalu menjalankan `./bantusehat` dengan aman.

**Bukti:** [`04-easy-development.md`](docs/rubric/04-easy-development.md), [`docs/LOCAL_DOCKER.md`](docs/LOCAL_DOCKER.md), [`RUNBOOK.md`](RUNBOOK.md).

### 5. Kreativitas Ide (10%)

**Klaim:** nilai baru ada pada **perjalanan utuh**, bukan pada satu fitur AI.

- Yang lain menjual chatbot, atau pencatat kesehatan, atau telemedis. BantuSehat menyambung ketiganya: **wawancara → pemeriksaan mandiri → SOAP → dokter**, sehingga dokter menerima ringkasan terstruktur, bukan cerita acak.
- **SOAP sebagai bahasa bersama** pasien dan dokter, dibagikan lewat QR yang bisa dicabut kapan saja.
- **Deteksi dini memanfaatkan sensor ponsel** (kamera untuk detak jantung PPG, akselerometer dan giroskop untuk tremor), tanpa alat tambahan.
- **AI diberi batas:** AI menjelaskan dan bertanya, aturan yang memutuskan keselamatan.
- **Pengingat obat dibuat dari percakapan dalam bahasa apa pun**, lalu disetujui lewat satu pop-up.
- **Dibangun untuk konteks Indonesia:** pedoman Kemenkes dan PPK FKTP, golongan obat BPOM, batas PERKENI, 119, data faskes Indonesia, UU PDP.

**Bukti:** [`05-creativity.md`](docs/rubric/05-creativity.md) memuat analisis masalah dan perbandingan dengan pendekatan lain.

### 6. Performa Sistem (10%)

**Klaim:** performa diukur di jaringan sungguhan, bukan ditebak.

Audit menemukan enam sumber waktu terbuang. Semuanya diperbaiki, dengan angka sebelum dan sesudah:

| Mekanisme | Sebelum | Sesudah |
|---|---|---|
| Satu panggilan ke Supabase | p50 **416 ms** (koneksi baru tiap kali) | p50 **167 ms** (koneksi dipakai ulang) |
| Verifikasi login per request | p50 **418 ms** (panggilan jaringan) | **0,8 ms** (tanda tangan ES256 lokal) |
| Cek persetujuan per request | 1 panggilan Supabase | 0 panggilan selama cache 60 detik |
| Gerbang web saat pindah halaman | 3 panggilan berantai | 0 panggilan setelah lolos sekali |

Tambahan: kompresi GZip, bacaan independen dijalankan paralel (`asyncio.gather`), 27 index foreign key otomatis, kebijakan RLS yang menghitung `auth.uid()` sekali per query, dan header `Server-Timing` di setiap respons. Batasan pengukuran dicatat terang-terangan di [`06-performance.md`](docs/rubric/06-performance.md) §5.

**Bukti:** [`scripts/measure_latency.py`](scripts/measure_latency.py), [`scripts/benchmark_api.py`](scripts/benchmark_api.py), [`latency_sebelum.json`](docs/eval/latency_sebelum.json) dan [`latency_sesudah.json`](docs/eval/latency_sesudah.json).

### 7. Pengetahuan Dasar Code (10%)

**Klaim:** setiap pilihan teknologi punya alasan dan harga yang diakui.

- Algoritma dijelaskan dari prinsipnya: kesamaan kosinus pada ruang embedding, *Reciprocal Rank Fusion*, jarak Haversine untuk radar, staircase, Hughson-Westlake, FFT, PSD.
- **Trade-off dituliskan**, misalnya FastAPI dipilih karena Pydantic dan async cocok untuk integrasi AI (harganya: ORM tidak seketat Django, sehingga repository ditulis eksplisit); Supabase menyatukan Auth, RLS, Storage, dan vektor (harganya: bergantung pada kontrak Supabase); Flutter memberi satu basis kode dan akses sensor (harganya: APK lebih besar).
- Kejujuran teknis: fungsi pencarian hibrida RRF sudah ada di SQL tetapi belum dipanggil backend, dan dokumen mengatakannya.

**Bukti:** [`07-technical-knowledge.md`](docs/rubric/07-technical-knowledge.md), [`CODING_STANDARDS.md`](docs/CODING_STANDARDS.md).

### 8. Penggunaan Database (10%)

**Klaim:** basis data dirancang, bukan sekadar dipakai.

Angka berikut diambil **langsung dari proyek produksi** pada 29 Desember 2026:

| Ukuran | Nilai |
|---|---|
| Tabel di skema `public` | **50** |
| Tabel dengan RLS aktif | **50 (100%)** |
| Kebijakan RLS aktif | **37** |
| Foreign key | **78** (64 antar-tabel `public`, 14 ke `auth.users`) |
| Index | **156** (HNSW `pgvector`, GIN untuk pencarian teks, B-tree) |
| Ekstensi | `vector`, `pg_trgm`, `pgcrypto`, `pg_stat_statements` |
| Bucket Storage | 3 |

- **ERD otomatis** dari skema SQL: [`docs/database/ERD.md`](docs/database/ERD.md), dibuat oleh [`scripts/generate_erd.py`](scripts/generate_erd.py), dan CI memeriksa agar tidak basi.
- **Migrasi berurutan dan idempoten** dengan skrip rollback teruji ([`scripts/rollback/`](scripts/rollback)).
- **`pgvector`** menyimpan embedding 136 potongan pedoman, dicari dengan HNSW.
- Catatan angka: skrip SQL memuat 62 pernyataan `CREATE POLICY` karena beberapa kebijakan didefinisikan ulang antar migrasi. Yang berlaku di produksi adalah 37.

**Bukti:** [`08-database.md`](docs/rubric/08-database.md), `./.venv/bin/python scripts/generate_erd.py --check`.

### 9. Kerapihan Code (10%)

**Klaim:** kerapihan ditegakkan mesin, bukan niat baik.

- **Clean Architecture** pada tiga platform, dengan aturan arah dependensi yang diuji otomatis.
- **Batas ukuran:** router backend tipis, fungsi dibatasi, file besar dipecah. Pada aplikasi Flutter, fitur dipisah per folder (`presentation/widgets/<fitur>`), logika bisnis di `domain` dan `data`.
- **Tidak ada impor data langsung** dari lapisan presentasi web (`@/data/*`), diperiksa oleh `check-architecture.mjs`.
- **Tes sebagai jaring pengaman:** 4.879 tes backend, 128 berkas tes Flutter, 239 berkas tes web, ditambah tes karakterisasi (*golden*) yang mengunci perilaku saat refaktor.
- **Linter dan analisis statis** bersih: `flutter analyze` tanpa isu, `tsc --noEmit`, dan aturan Ruff pada backend ([`pyproject.toml`](backend/pyproject.toml)).
- **Dokumentasi diperiksa mesin**: [`scripts/verify_docs.py`](scripts/verify_docs.py) menggagalkan CI bila tautan putus atau angka tidak cocok.

**Bukti:** [`09-code-quality.md`](docs/rubric/09-code-quality.md), [`ARCHITECTURE.md`](ARCHITECTURE.md).

---

## Alat CLI `./bantusehat`

Satu berkas, `./bantusehat`, mengurus semua pekerjaan teknis. Tidak perlu menghafal perintah Docker, pytest, atau Flutter.
Ia membutuhkan Python 3.11+; selebihnya tergantung jalur yang dipilih (Docker untuk jalur A, Node untuk jalur B).

```bash
./bantusehat help            # daftar semua perintah
./bantusehat info <perintah> # penjelasan lengkap satu perintah: fungsi, prasyarat, langkah, yang diubah
./bantusehat doctor          # periksa laptop Anda dan beri tahu apa yang kurang
./bantusehat up              # jalur A: semua jalan di Docker (paling mudah untuk mencoba)
```

| Kelompok | Perintah | Fungsinya |
|---|---|---|
| Awal | `setup`, `setup local`, `setup cloud`, `setup prod`, `setup <layanan>` | Bertanya jalur mana yang Anda mau, lalu menuntun mengisi `.env`. Kunci internal (enkripsi, VAPID) dibuat otomatis. Tiap kunci API diuji langsung ke penyedianya. |
| Menjalankan | `up`, `down`, `reset`, `logs`, `dev`, `dev web`, `dev api` | Menyalakan, menghentikan, atau membangun ulang aplikasi. |
| Data | `db migrate`, `db seed`, `db verify` | Menerapkan migrasi SQL dan mengisi data awal (skrining, fasilitas kesehatan, RAG), lalu menghitung baris untuk memastikan. |
| Kunci AI | `keys add`, `keys list`, `keys test`, `keys disable/enable/remove` | Mengelola kunci Gemini/Groq/OpenCode terenkripsi di tabel; backend memutarnya otomatis. |
| Diagnosa | `doctor`, `doctor --live`, `status`, `status --prod` | Memeriksa tools, dependensi, isi `.env`, dan apakah layanan berjalan. |
| Kualitas | `test`, `test backend`, `test web`, `test mobile`, `lint` | Menjalankan tes seperti di CI dan mencetak jumlah tes. |
| Rilis | `build apk`, `deploy backend`, `deploy web` | Membuat APK rilis, mengirim backend ke Hugging Face Space, dan web ke Vercel. |

### Tiga jalur, pilih satu

| Jalur | Untuk siapa | Perintah | Yang dibutuhkan |
|---|---|---|---|
| **A. Coba di laptop** | Juri atau siapa pun yang ingin melihat aplikasinya jalan | `./bantusehat up` | Docker saja. Tanpa akun cloud, tanpa API key wajib. Gemini opsional (untuk chat AI dan RAG). |
| **B. Ngoding** | Pengembang | `./bantusehat setup cloud` lalu `./bantusehat dev` | Python, Node, dan proyek Supabase cloud milik Anda. Tanpa Docker. |
| **C. Produksi** | Pemilik proyek | `./bantusehat setup prod` lalu `./bantusehat status --prod` | Akun Supabase, Hugging Face, Vercel, GitHub; CLI `hf`, `gh`, `vercel` yang sudah login. |

Jalur A: `up` membuat `.env` otomatis, menyalakan Supabase lokal, menerapkan migrasi, mengisi data, lalu menjalankan backend dan web.
Setelah siap, ia mencetak alamat web dan alamat dokumentasi API. Bila ada yang gagal, lihat `./bantusehat logs <layanan>`.

### Setup dengan bantuan asisten AI

Tidak mau mengetik perintah sendiri? Buka folder proyek di asisten kode AI yang bisa menjalankan terminal, lalu tulis:

> Baca `docs/SETUP_DENGAN_AI_AGENT.md`, lalu bantu saya menjalankan BantuSehat.

Aturan di berkas itu membuat asisten **bertanya dulu** (A, B, atau C), hanya memakai `./bantusehat`, tidak pernah menyentuh produksi tanpa izin,
tidak login atas nama Anda, dan tidak menampilkan isi `.env` atau kunci apa pun. Di akhir ia menjalankan `doctor` dan melaporkan hasilnya apa adanya.

## Jalankan dalam satu perintah

Syarat: **Docker** (Docker Desktop di macOS dan Windows, Docker Engine di Linux) dan **Python 3.11+** untuk menjalankan `./bantusehat` (Windows: `python bantusehat up`). Tanpa Python, lihat [`docs/LOCAL_DOCKER.md`](docs/LOCAL_DOCKER.md).

```bash
git clone https://github.com/Rafa-Smart/BantuSehat.git && cd BantuSehat
./bantusehat up
```

Beberapa menit kemudian (build pertama dan seed data sekitar 4 menit di laptop uji; `up` menunggu seed selesai), seluruh sistem hidup:

| Layanan | Alamat | Isi |
|---|---|---|
| Web | http://localhost:3000 | Aplikasi pasien dan dokter |
| API | http://localhost:8000/docs | Swagger. `/api/v1/ready` memeriksa skema, Supabase, Gemini, OCR |
| Supabase lokal | http://localhost:54321 | `/auth/v1`, `/rest/v1`, `/storage/v1` |
| Mailpit | http://localhost:54324 | Menangkap email konfirmasi dan reset sandi |
| Studio (opsional) | http://localhost:54323 | `./bantusehat up --studio` |

**Terisi otomatis:** 76 berkas SQL berurutan, 35 modul skrining (293 pertanyaan), 3.280 fasilitas kesehatan, dan 121 potongan korpus RAG ber-embedding (dari `data/embedding_cache.json`, tanpa kunci API). Katalog obat tidak di-seed: dicari langsung ke Cek BPOM. Alamat web dan cara masuk dicetak `up` di akhir proses.

Port 8000 dipakai proses lain di laptop Anda? CLI mendeteksinya dan menyarankan port lain, misalnya `BANTUSEHAT_API_PORT=8002 ./bantusehat up`.

Fitur AI eksternal (Gemini, Groq, Daily, Telegram) memakai kunci milik pengembang. `./bantusehat setup` memandu pengisiannya dan menguji tiap kunci. Tanpa kunci, aplikasi tetap berjalan dan hanya fitur terkait yang nonaktif.

### Tiga jalur

```bash
# A. Semua lokal di Docker (paling cepat untuk mencoba)
./bantusehat up

# B. Kode lokal tanpa Docker, data di Supabase cloud milik Anda
./bantusehat setup cloud && ./bantusehat dev

# C. Produksi: Supabase cloud + Hugging Face Space + Vercel + GitHub Actions
./bantusehat setup prod && ./bantusehat status --prod
```

Bingung memilih? `./bantusehat setup` menanyakan jalurnya lalu menuntun. Perintah harian: `./bantusehat up | down | logs <layanan> | reset | doctor | test`.

### Aplikasi Android (Flutter)

```bash
cd mobile
flutter pub get
flutter run --dart-define=HEALTY_API_URL=http://10.0.2.2:8000/api/v1   # emulator ke backend lokal
flutter run                                                           # bawaan: backend produksi
```

Build rilis wajib HTTPS dan penandatanganan rilis. Panduannya ada di [`mobile/README.md`](mobile/README.md).

---

## Tumpukan teknologi dan alasannya

| Lapisan | Teknologi | Alasan |
|---|---|---|
| Backend | **FastAPI** (Python 3.11) | Pydantic dan async cocok untuk orkestrasi AI dan banyak I/O |
| Web | **Next.js** (App Router, TypeScript) | Render sisi server dan SEO untuk halaman publik, satu bahasa dengan domain klien |
| Mobile | **Flutter** | Satu basis kode, kanvas kustom untuk tes spiral dan kognitif, akses sensor IMU dan kamera |
| Data | **Supabase** (Postgres, `pgvector`, Auth, Storage, RLS) | Satu platform untuk relasional, vektor, autentikasi, dan keamanan baris |
| AI | **Gemini** (chat, pemindai, embedding `gemini-embedding-001`) dan **Groq** (pembaca maksud pengingat dan cadangan chat) | Rotasi kunci dan cadangan antar-penyedia agar tidak bergantung pada satu layanan |
| Video | **Daily** | Menghindari mengelola STUN/TURN sendiri |
| Notifikasi | **Telegram Bot** dan **Web Push (VAPID)** | Pengingat sampai walau aplikasi tertutup |
| Peta | Data faskes resmi dan **OpenStreetMap** | Cakupan nasional tanpa biaya lisensi peta |
| Deploy | **Vercel**, **Hugging Face Space (Docker)**, **GitHub Actions** | Biaya rendah, bisa direproduksi lewat CLI |

---

## Keamanan dan privasi

- Data kesehatan diperlakukan sebagai **data pribadi spesifik** menurut UU PDP No. 27/2022. Pemrosesan dimulai setelah persetujuan eksplisit, dan pasien bisa **menghapus akun dan seluruh datanya** dari aplikasi.
- BantuSehat memosisikan diri sebagai **alat bantu keputusan dan edukasi**, sejalan dengan UU Kesehatan No. 17/2023. Lingkup klinis dijelaskan di [`clinical-triage-scope.md`](docs/clinical-triage-scope.md), dan halaman [Kebijakan privasi](https://www.bantusehat.web.id/privasi) tersedia untuk pengguna.
- Backend memakai *service-role key* yang melewati RLS, sehingga kepemilikan data pada permintaan lewat backend ditegakkan oleh kode aplikasi dan diuji ([`test_unauthorized_access_matrix.py`](backend/tests/test_unauthorized_access_matrix.py)). RLS melindungi akses langsung ke basis data.
- Kunci dan rahasia tidak ada di Git. `.gitignore` mengecualikan `.env`, `*.pem`, `*.key`, `*.jks`, `key.properties`, dan berkas kredensial. Kunci Supabase di `docker-compose.yml` adalah kunci **lokal** yang ditolak oleh backend produksi.
- Laporan kerentanan: lihat [`docs/security/README.md`](docs/security/README.md).

---

## Pengujian dan CI

| Komponen | Perintah | Cakupan |
|---|---|---|
| Backend | `PYTHONPATH=.:backend .venv/bin/python -m pytest backend/tests -q` | **4.879 tes**: unit, integrasi, akses tanpa izin, arsitektur, karakterisasi |
| Web | `cd web && node scripts/check-architecture.mjs && npx tsc --noEmit && npm test` | 239 berkas tes, pemeriksaan arsitektur |
| Mobile | `cd mobile && flutter analyze && flutter test` | 128 berkas tes widget dan unit |
| Dokumentasi | `.venv/bin/python scripts/verify_docs.py` | Tautan, angka, dan gambar README |
| Semua | `make test` atau `./bantusehat test` | Gabungan |

GitHub Actions menjalankan lima job pada tiap *push*: `backend`, `web`, `mobile`, `docs` (tautan, angka, gambar, dan ERD tidak boleh basi), dan `compose` (membuktikan `docker compose up` dari nol). Dua alur terjadwal terpisah menyinkronkan data resmi mingguan dan mengirim notifikasi. Protokol evaluasi ketepatan jawaban klinis (penelaah, set kasus beku, ambang penerimaan) ada di [`docs/eval/REPORT.md`](docs/eval/REPORT.md). **Evaluasi itu belum dijalankan oleh penelaah klinis**, sehingga README ini tidak mengklaim skor akurasi jawaban AI.

---

## Struktur repositori

```text
.
├── backend/            FastAPI, Clean Architecture (domain, application, infrastructure, presentation)
├── web/                Next.js App Router
├── mobile/             Flutter (lib/app, core, data, domain, presentation)
├── scripts/            Migrasi SQL berurutan, seed, CLI setup, pengukuran performa, verifikasi dokumen
├── docker/ + docker-compose.yml   Supabase lokal, migrasi, seed, backend, web
├── contracts/          Kontrak paritas web dan mobile
├── data/               Data demo (dokumen lab dan foto contoh fiktif)
├── deploy/             Konfigurasi Hugging Face Space
├── maskot/             Aset maskot Bino
├── docs/               Rubrik, keamanan, basis data, evaluasi, panduan, galeri tangkapan layar
├── bantusehat          CLI satu pintu (setup, up, dev, deploy, status, doctor, test)
└── ARCHITECTURE.md, RUNBOOK.md
```

---

## Cara memverifikasi klaim di README ini

| Klaim | Cara memeriksa |
|---|---|
| 35 modul, 293 pertanyaan | `.venv/bin/python scripts/verify_docs.py` (menghitung dari berkas JSON modul) |
| 4.879 tes backend | `PYTHONPATH=.:backend .venv/bin/python -m pytest backend/tests --collect-only -q` |
| 50 tabel, semuanya RLS, 37 kebijakan, 156 index | Jalankan di SQL editor Supabase: `select count(*) from pg_tables where schemaname='public' and rowsecurity;` dan `select count(*) from pg_policies where schemaname='public';` |
| ERD sesuai skema | `.venv/bin/python scripts/generate_erd.py --check` |
| Latensi 416 → 167 ms | `scripts/measure_latency.py`, berkas [`docs/eval/latency_*.json`](docs/eval) |
| Backend produksi sehat | `curl https://rafa-smart-ai-healty-backend.hf.space/api/v1/ready` |
| Seluruh tautan dan angka dokumen | `.venv/bin/python scripts/verify_docs.py` |

Terakhir diperiksa terhadap produksi: **29 Desember 2026**.

---

## Peta dokumentasi

| Untuk | Baca |
|---|---|
| Juri yang punya 10 menit | [`docs/REVIEWER_GUIDE.md`](docs/REVIEWER_GUIDE.md) |
| Bukti per kriteria | [`docs/rubric/`](docs/rubric) (9 berkas, satu per kriteria) |
| Arsitektur | [`ARCHITECTURE.md`](ARCHITECTURE.md), [`docs/CODING_STANDARDS.md`](docs/CODING_STANDARDS.md) |
| Basis data | [`docs/database/ERD.md`](docs/database/ERD.md) |
| Keamanan | [`docs/security/`](docs/security) |
| Metodologi skrining dan sumber | [`docs/SCREENING_METHODOLOGY_AND_REFERENCES.md`](docs/SCREENING_METHODOLOGY_AND_REFERENCES.md), [`docs/clinical-rag-review.md`](docs/clinical-rag-review.md) |
| Menjalankan dan mengoperasikan | [`docs/LOCAL_DOCKER.md`](docs/LOCAL_DOCKER.md), [`RUNBOOK.md`](RUNBOOK.md) |
| Daftar lengkap dokumen | [`docs/README.md`](docs/README.md) |
| Lisensi | [`LICENSE`](LICENSE), [`NOTICE`](NOTICE) |

---

## Galeri tampilan aplikasi

Semua gambar di bawah adalah tangkapan layar nyata dari aplikasi yang berjalan, dengan data fiktif. Urutan mengikuti perjalanan pasien. Klik gambar untuk memperbesar di GitHub.

<!-- GALLERY:START -->
### Aplikasi Android (Flutter)

<details open>
<summary><b>Awal: perkenalan, masuk, persetujuan, dan profil medis</b> (14 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/01-onboarding-kenalan-bino.jpg"><img src="docs/screenshots/01-onboarding-kenalan-bino.jpg" width="200" alt="Layar sambutan pertama: perkenalan maskot Bino."></a><br><sub>Layar sambutan pertama: perkenalan maskot Bino.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/02-onboarding-keluhan-dan-skrining.jpg"><img src="docs/screenshots/02-onboarding-keluhan-dan-skrining.jpg" width="200" alt="Layar sambutan: ceritakan keluhan atau mulai skrining mandiri."></a><br><sub>Layar sambutan: ceritakan keluhan atau mulai skrining mandiri.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/03-onboarding-pindai-cerdas.jpg"><img src="docs/screenshots/03-onboarding-pindai-cerdas.jpg" width="200" alt="Layar sambutan: baca hasil lab, kulit, dan luka lewat kamera."></a><br><sub>Layar sambutan: baca hasil lab, kulit, dan luka lewat kamera.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/04-onboarding-faskes-dan-darurat.jpg"><img src="docs/screenshots/04-onboarding-faskes-dan-darurat.jpg" width="200" alt="Layar sambutan: cari fasilitas kesehatan dan siapkan ringkasan untuk dokter."></a><br><sub>Layar sambutan: cari fasilitas kesehatan dan siapkan ringkasan untuk dokter.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/05-onboarding-privasi-dan-keamanan.jpg"><img src="docs/screenshots/05-onboarding-privasi-dan-keamanan.jpg" width="200" alt="Layar sambutan: data aman dan terkendali. Tombol SOS 119 tanpa login tetap tersedia."></a><br><sub>Layar sambutan: data aman dan terkendali. Tombol SOS 119 tanpa login tetap tersedia.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/06-login-masuk-pasien-atau-dokter.jpg"><img src="docs/screenshots/06-login-masuk-pasien-atau-dokter.jpg" width="200" alt="Halaman masuk dengan pilihan peran Pasien atau Dokter."></a><br><sub>Halaman masuk dengan pilihan peran Pasien atau Dokter.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/07-persetujuan-awal-privasi-dan-ai.jpg"><img src="docs/screenshots/07-persetujuan-awal-privasi-dan-ai.jpg" width="200" alt="Persetujuan sebelum memakai aplikasi: privasi, pemrosesan data kesehatan, dan AI sebagai alat bantu keputusan."></a><br><sub>Persetujuan sebelum memakai aplikasi: privasi, pemrosesan data kesehatan, dan AI sebagai alat bantu keputusan.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/08-profil-medis-langkah-1-nama.jpg"><img src="docs/screenshots/08-profil-medis-langkah-1-nama.jpg" width="200" alt="Pengisian profil medis, langkah 1 dari 7: nama lengkap."></a><br><sub>Pengisian profil medis, langkah 1 dari 7: nama lengkap.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/09-profil-medis-langkah-2-tanggal-lahir-jenis-kelamin.jpg"><img src="docs/screenshots/09-profil-medis-langkah-2-tanggal-lahir-jenis-kelamin.jpg" width="200" alt="Pengisian profil medis, langkah 2 dari 7: tanggal lahir dan jenis kelamin."></a><br><sub>Pengisian profil medis, langkah 2 dari 7: tanggal lahir dan jenis kelamin.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/10-profil-medis-langkah-3-nomor-hp.jpg"><img src="docs/screenshots/10-profil-medis-langkah-3-nomor-hp.jpg" width="200" alt="Pengisian profil medis, langkah 3 dari 7: nomor HP pasien."></a><br><sub>Pengisian profil medis, langkah 3 dari 7: nomor HP pasien.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/11-profil-medis-langkah-4-kontak-darurat-alamat.jpg"><img src="docs/screenshots/11-profil-medis-langkah-4-kontak-darurat-alamat.jpg" width="200" alt="Pengisian profil medis, langkah 4 dari 7: kontak darurat dan alamat."></a><br><sub>Pengisian profil medis, langkah 4 dari 7: kontak darurat dan alamat.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/12-profil-medis-langkah-5-alergi.jpg"><img src="docs/screenshots/12-profil-medis-langkah-5-alergi.jpg" width="200" alt="Pengisian profil medis, langkah 5 dari 7: alergi."></a><br><sub>Pengisian profil medis, langkah 5 dari 7: alergi.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/13-profil-medis-langkah-6-kondisi-kronis.jpg"><img src="docs/screenshots/13-profil-medis-langkah-6-kondisi-kronis.jpg" width="200" alt="Pengisian profil medis, langkah 6 dari 7: penyakit atau kondisi kronis, dengan pilihan cepat."></a><br><sub>Pengisian profil medis, langkah 6 dari 7: penyakit atau kondisi kronis, dengan pilihan cepat.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/14-profil-medis-langkah-7-obat-rutin.jpg"><img src="docs/screenshots/14-profil-medis-langkah-7-obat-rutin.jpg" width="200" alt="Pengisian profil medis, langkah 7 dari 7: obat yang rutin dikonsumsi."></a><br><sub>Pengisian profil medis, langkah 7 dari 7: obat yang rutin dikonsumsi.</sub></td>
</tr>
</table>

</details>

<details open>
<summary><b>Beranda dan Chat AI</b> (4 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/15-beranda-ringkasan-kesehatan.jpg"><img src="docs/screenshots/15-beranda-ringkasan-kesehatan.jpg" width="200" alt="Beranda: ringkasan kesehatan, pencarian, skrining, dan jadwal minggu ini."></a><br><sub>Beranda: ringkasan kesehatan, pencarian, skrining, dan jadwal minggu ini.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/16-beranda-soap-deteksi-dini-wawancara.jpg"><img src="docs/screenshots/16-beranda-soap-deteksi-dini-wawancara.jpg" width="200" alt="Beranda (bagian bawah): konsultasi dokter, catatan SOAP terbaru, deteksi dini, dan wawancara."></a><br><sub>Beranda (bagian bawah): konsultasi dokter, catatan SOAP terbaru, deteksi dini, dan wawancara.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/17-beranda-menu-cepat.jpg"><img src="docs/screenshots/17-beranda-menu-cepat.jpg" width="200" alt="Menu cepat dari tombol tambah: Wawancara, Deteksi Dini, Pindai, Chats, Pengingat, Radar, Konsultasi."></a><br><sub>Menu cepat dari tombol tambah: Wawancara, Deteksi Dini, Pindai, Chats, Pengingat, Radar, Konsultasi.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/18-chat-ai-awal.jpg"><img src="docs/screenshots/18-chat-ai-awal.jpg" width="200" alt="Chat AI: contoh pesan siap pakai, konteks SOAP, pilihan nyeri dan durasi, serta simpan ke SOAP."></a><br><sub>Chat AI: contoh pesan siap pakai, konteks SOAP, pilihan nyeri dan durasi, serta simpan ke SOAP.</sub></td>
</tr>
</table>

</details>

<details open>
<summary><b>Wawancara dan Deteksi Dini</b> (8 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/19-wawancara-ai-daftar-modul.jpg"><img src="docs/screenshots/19-wawancara-ai-daftar-modul.jpg" width="200" alt="Wawancara AI: daftar modul skrining penyakit, tiap modul memuat jumlah pertanyaan."></a><br><sub>Wawancara AI: daftar modul skrining penyakit, tiap modul memuat jumlah pertanyaan.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/20-wawancara-pertanyaan-dokter-bertanya.jpg"><img src="docs/screenshots/20-wawancara-pertanyaan-dokter-bertanya.jpg" width="200" alt="Pertanyaan wawancara: pertanyaan bertahap, alasan dokter bertanya, dan pilihan jawaban."></a><br><sub>Pertanyaan wawancara: pertanyaan bertahap, alasan dokter bertanya, dan pilihan jawaban.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/21-deteksi-dini-daftar-instrumen.jpg"><img src="docs/screenshots/21-deteksi-dini-daftar-instrumen.jpg" width="200" alt="Deteksi Dini: daftar instrumen penglihatan, pendengaran, dan lainnya, dengan estimasi durasi."></a><br><sub>Deteksi Dini: daftar instrumen penglihatan, pendengaran, dan lainnya, dengan estimasi durasi.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/22-tes-ketajaman-mata-kalibrasi-layar.jpg"><img src="docs/screenshots/22-tes-ketajaman-mata-kalibrasi-layar.jpg" width="200" alt="Tes ketajaman mata: pilihan optotipe dan kalibrasi ukuran layar memakai kartu 85,6 mm."></a><br><sub>Tes ketajaman mata: pilihan optotipe dan kalibrasi ukuran layar memakai kartu 85,6 mm.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/23-tes-membedakan-warna-ishihara.jpg"><img src="docs/screenshots/23-tes-membedakan-warna-ishihara.jpg" width="200" alt="Tes membedakan warna: gambar pola titik dan pilihan angka yang terlihat."></a><br><sub>Tes membedakan warna: gambar pola titik dan pilihan angka yang terlihat.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/24-tes-warna-hasil-skor.jpg"><img src="docs/screenshots/24-tes-warna-hasil-skor.jpg" width="200" alt="Hasil tes membedakan warna: skor total, kelompok Protan, Deutan, Tritan, dan tingkat keandalan hasil."></a><br><sub>Hasil tes membedakan warna: skor total, kelompok Protan, Deutan, Tritan, dan tingkat keandalan hasil.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/25-tes-warna-hasil-penjelasan.jpg"><img src="docs/screenshots/25-tes-warna-hasil-penjelasan.jpg" width="200" alt="Hasil tes warna: ringkasan, penjelasan, dan alasan hasil dalam bahasa awam."></a><br><sub>Hasil tes warna: ringkasan, penjelasan, dan alasan hasil dalam bahasa awam.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/26-tes-warna-hasil-tindak-lanjut.jpg"><img src="docs/screenshots/26-tes-warna-hasil-tindak-lanjut.jpg" width="200" alt="Hasil tes warna: kapan harus ke dokter, simpan ke SOAP, konsultasikan ke Chat AI, dan riwayat tes."></a><br><sub>Hasil tes warna: kapan harus ke dokter, simpan ke SOAP, konsultasikan ke Chat AI, dan riwayat tes.</sub></td>
</tr>
</table>

</details>

<details open>
<summary><b>Catatan SOAP</b> (3 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/27-catatan-soap-keluhan-dan-pertanyaan.jpg"><img src="docs/screenshots/27-catatan-soap-keluhan-dan-pertanyaan.jpg" width="200" alt="Catatan SOAP: keluhan utama dari wawancara AI beserta pertanyaan dan jawabannya."></a><br><sub>Catatan SOAP: keluhan utama dari wawancara AI beserta pertanyaan dan jawabannya.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/28-catatan-soap-identitas-dan-keluhan.jpg"><img src="docs/screenshots/28-catatan-soap-identitas-dan-keluhan.jpg" width="200" alt="Catatan SOAP: identitas pasien dan bagian Subjective."></a><br><sub>Catatan SOAP: identitas pasien dan bagian Subjective.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/29-catatan-soap-bagikan-lewat-qr.jpg"><img src="docs/screenshots/29-catatan-soap-bagikan-lewat-qr.jpg" width="200" alt="Berbagi catatan SOAP lewat kode QR dan tautan, dengan opsi mencabut akses."></a><br><sub>Berbagi catatan SOAP lewat kode QR dan tautan, dengan opsi mencabut akses.</sub></td>
</tr>
</table>

</details>

<details open>
<summary><b>Pindai dan Radar</b> (5 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/30-pindai-hasil-lab.jpg"><img src="docs/screenshots/30-pindai-hasil-lab.jpg" width="200" alt="Pindai Hasil Lab: unggah PDF, DOCX, XLSX, atau gambar, isi umur dan jenis rentang rujukan."></a><br><sub>Pindai Hasil Lab: unggah PDF, DOCX, XLSX, atau gambar, isi umur dan jenis rentang rujukan.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/31-pindai-observasi-luka.jpg"><img src="docs/screenshots/31-pindai-observasi-luka.jpg" width="200" alt="Pindai Observasi Luka: ambil foto luka, keterangan opsional, dan catatan pencegahan tetanus."></a><br><sub>Pindai Observasi Luka: ambil foto luka, keterangan opsional, dan catatan pencegahan tetanus.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/32-radar-peta-fasilitas-terdekat.jpg"><img src="docs/screenshots/32-radar-peta-fasilitas-terdekat.jpg" width="200" alt="Radar: peta fasilitas kesehatan dan apotek terdekat berdasarkan lokasi, dengan sumber data."></a><br><sub>Radar: peta fasilitas kesehatan dan apotek terdekat berdasarkan lokasi, dengan sumber data.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/33-radar-pencarian-faskes.jpg"><img src="docs/screenshots/33-radar-pencarian-faskes.jpg" width="200" alt="Radar Faskes: lokasi GPS, pencarian kota atau alamat, radius, dan filter jenis fasilitas."></a><br><sub>Radar Faskes: lokasi GPS, pencarian kota atau alamat, radius, dan filter jenis fasilitas.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/34-radar-direktori-obat.jpg"><img src="docs/screenshots/34-radar-direktori-obat.jpg" width="200" alt="Direktori Obat: daftar obat dengan golongan dan tombol atur jadwal minum."></a><br><sub>Direktori Obat: daftar obat dengan golongan dan tombol atur jadwal minum.</sub></td>
</tr>
</table>

</details>

<details open>
<summary><b>Pengingat</b> (2 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/35-pengingat-daftar-jadwal.jpg"><img src="docs/screenshots/35-pengingat-daftar-jadwal.jpg" width="200" alt="Jadwal dan Pengingat: daftar jadwal obat dan rawat luka."></a><br><sub>Jadwal dan Pengingat: daftar jadwal obat dan rawat luka.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/36-pengingat-statistik-kepatuhan.jpg"><img src="docs/screenshots/36-pengingat-statistik-kepatuhan.jpg" width="200" alt="Statistik kepatuhan minum obat: persentase, jumlah jadwal, dan tren harian."></a><br><sub>Statistik kepatuhan minum obat: persentase, jumlah jadwal, dan tren harian.</sub></td>
</tr>
</table>

</details>

<details open>
<summary><b>Konsultasi dokter dan pesan langsung</b> (12 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/37-konsultasi-pilih-jadwal-dokter.jpg"><img src="docs/screenshots/37-konsultasi-pilih-jadwal-dokter.jpg" width="200" alt="Pemesanan konsultasi: kalender, slot jadwal dokter, dan tombol kirim permintaan."></a><br><sub>Pemesanan konsultasi: kalender, slot jadwal dokter, dan tombol kirim permintaan.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/38-konsultasi-saya-riwayat.jpg"><img src="docs/screenshots/38-konsultasi-saya-riwayat.jpg" width="200" alt="Konsultasi Saya: riwayat konsultasi dan tombol kirim atau ganti SOAP untuk dokter."></a><br><sub>Konsultasi Saya: riwayat konsultasi dan tombol kirim atau ganti SOAP untuk dokter.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/39-konsultasi-saya-menunggu-konfirmasi.jpg"><img src="docs/screenshots/39-konsultasi-saya-menunggu-konfirmasi.jpg" width="200" alt="Konsultasi Saya: janji yang menunggu konfirmasi dokter."></a><br><sub>Konsultasi Saya: janji yang menunggu konfirmasi dokter.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/40-profil-dokter-terverifikasi.jpg"><img src="docs/screenshots/40-profil-dokter-terverifikasi.jpg" width="200" alt="Profil dokter terverifikasi: jadwalkan konsultasi, ikuti, dan postingan."></a><br><sub>Profil dokter terverifikasi: jadwalkan konsultasi, ikuti, dan postingan.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/41-chat-dengan-dokter.jpg"><img src="docs/screenshots/41-chat-dengan-dokter.jpg" width="200" alt="Chat dengan dokter."></a><br><sub>Chat dengan dokter.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/42-pesan-langsung-dm.jpg"><img src="docs/screenshots/42-pesan-langsung-dm.jpg" width="200" alt="Pesan Langsung (DM): cari anggota dan daftar percakapan."></a><br><sub>Pesan Langsung (DM): cari anggota dan daftar percakapan.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/43-konsultasi-video-kirim-soap.jpg"><img src="docs/screenshots/43-konsultasi-video-kirim-soap.jpg" width="200" alt="Konsultasi video di ponsel: mengirim SOAP dari riwayat agar dokter langsung bisa membacanya."></a><br><sub>Konsultasi video di ponsel: mengirim SOAP dari riwayat agar dokter langsung bisa membacanya.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/44-konsultasi-soap-ringkasan-klinis-terpadu.jpg"><img src="docs/screenshots/44-konsultasi-soap-ringkasan-klinis-terpadu.jpg" width="200" alt="SOAP untuk dokter: identitas pasien dan ringkasan klinis terpadu yang ditandai perlu konfirmasi dokter."></a><br><sub>SOAP untuk dokter: identitas pasien dan ringkasan klinis terpadu yang ditandai perlu konfirmasi dokter.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/45-konsultasi-video-membuka-ruang.jpg"><img src="docs/screenshots/45-konsultasi-video-membuka-ruang.jpg" width="200" alt="Konsultasi video: membuka ruang video."></a><br><sub>Konsultasi video: membuka ruang video.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/46-konsultasi-video-terhubung.jpg"><img src="docs/screenshots/46-konsultasi-video-terhubung.jpg" width="200" alt="Konsultasi video terhubung dengan sisa waktu sesi dan tombol kamera, mikrofon, dan keluar."></a><br><sub>Konsultasi video terhubung dengan sisa waktu sesi dan tombol kamera, mikrofon, dan keluar.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/47-web-portal-dokter-catatan-klinis.jpg"><img src="docs/screenshots/47-web-portal-dokter-catatan-klinis.jpg" width="200" alt="Portal Dokter (web): ruang video konsultasi dengan panel SOAP, riwayat, keluhan, dan catatan klinis."></a><br><sub>Portal Dokter (web): ruang video konsultasi dengan panel SOAP, riwayat, keluhan, dan catatan klinis.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/48-web-ruang-video-layar-penuh.jpg"><img src="docs/screenshots/48-web-ruang-video-layar-penuh.jpg" width="200" alt="Ruang video konsultasi di web, tampilan layar penuh."></a><br><sub>Ruang video konsultasi di web, tampilan layar penuh.</sub></td>
</tr>
</table>

</details>

<details open>
<summary><b>Komunitas</b> (2 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/49-komunitas-daftar-postingan.jpg"><img src="docs/screenshots/49-komunitas-daftar-postingan.jpg" width="200" alt="Komunitas: daftar postingan dengan suka, komentar, dan tombol bagikan cerita."></a><br><sub>Komunitas: daftar postingan dengan suka, komentar, dan tombol bagikan cerita.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/50-komunitas-buat-postingan.jpg"><img src="docs/screenshots/50-komunitas-buat-postingan.jpg" width="200" alt="Komunitas: membuat postingan dengan foto atau video, dan opsi kirim sebagai anonim."></a><br><sub>Komunitas: membuat postingan dengan foto atau video, dan opsi kirim sebagai anonim.</sub></td>
</tr>
</table>

</details>

<details open>
<summary><b>SOS, keamanan, dan pengaturan</b> (9 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/51-sos-bantuan-darurat.jpg"><img src="docs/screenshots/51-sos-bantuan-darurat.jpg" width="200" alt="Bantuan darurat: kirim SOS ke Telegram dan panggilan ke Ambulans Nasional 119."></a><br><sub>Bantuan darurat: kirim SOS ke Telegram dan panggilan ke Ambulans Nasional 119.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/52-sos-hitung-mundur-pembatalan.jpg"><img src="docs/screenshots/52-sos-hitung-mundur-pembatalan.jpg" width="200" alt="SOS: hitung mundur 6 detik sebelum terkirim dan tombol batalkan."></a><br><sub>SOS: hitung mundur 6 detik sebelum terkirim dan tombol batalkan.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/53-pengaturan-keamanan-kunci-aplikasi.jpg"><img src="docs/screenshots/53-pengaturan-keamanan-kunci-aplikasi.jpg" width="200" alt="Pengaturan Keamanan: kunci aplikasi dengan kata sandi dan sidik jari."></a><br><sub>Pengaturan Keamanan: kunci aplikasi dengan kata sandi dan sidik jari.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/54-layar-terkunci-kata-sandi-sidik-jari.jpg"><img src="docs/screenshots/54-layar-terkunci-kata-sandi-sidik-jari.jpg" width="200" alt="Layar BantuSehat terkunci: buka dengan kata sandi aplikasi atau sidik jari."></a><br><sub>Layar BantuSehat terkunci: buka dengan kata sandi aplikasi atau sidik jari.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/55-pengaturan-privasi-hak-data-uu-pdp.jpg"><img src="docs/screenshots/55-pengaturan-privasi-hak-data-uu-pdp.jpg" width="200" alt="Pengaturan Privasi: hak data pasien menurut UU PDP, unduh salinan rekam medis, dan hapus akun."></a><br><sub>Pengaturan Privasi: hak data pasien menurut UU PDP, unduh salinan rekam medis, dan hapus akun.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/56-persetujuan-privasi-ketentuan-data.jpg"><img src="docs/screenshots/56-persetujuan-privasi-ketentuan-data.jpg" width="200" alt="Pemberitahuan privasi dan data kesehatan: data yang diproses serta penyimpanan dan penghapusan."></a><br><sub>Pemberitahuan privasi dan data kesehatan: data yang diproses serta penyimpanan dan penghapusan.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/57-pengaturan-profil-medis.jpg"><img src="docs/screenshots/57-pengaturan-profil-medis.jpg" width="200" alt="Pengaturan Profil Medis dan Identitas Pasien."></a><br><sub>Pengaturan Profil Medis dan Identitas Pasien.</sub></td>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/58-pengaturan-notifikasi-telegram.jpg"><img src="docs/screenshots/58-pengaturan-notifikasi-telegram.jpg" width="200" alt="Pengaturan Notifikasi: notifikasi aplikasi dan integrasi Telegram untuk pengingat."></a><br><sub>Pengaturan Notifikasi: notifikasi aplikasi dan integrasi Telegram untuk pengingat.</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="25%"><a href="docs/screenshots/59-pengaturan-akun-keluarga-perangkat.jpg"><img src="docs/screenshots/59-pengaturan-akun-keluarga-perangkat.jpg" width="200" alt="Pengaturan Akun: beralih antarakun di perangkat tanpa keluar."></a><br><sub>Pengaturan Akun: beralih antarakun di perangkat tanpa keluar.</sub></td>
</tr>
</table>

</details>

### Web, Portal Dokter, dan Panel Admin

<details>
<summary><b>Landing page dan halaman publik</b> (20 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W01-landing-hero-sehat-dimulai-dari-rumah.jpg"><img src="docs/screenshots/W01-landing-hero-sehat-dimulai-dari-rumah.jpg" width="420" alt="Landing: hero sehat dimulai dari rumah"></a><br><sub>Landing: hero sehat dimulai dari rumah</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W02-landing-maskot-bino.jpg"><img src="docs/screenshots/W02-landing-maskot-bino.jpg" width="420" alt="Landing: maskot bino"></a><br><sub>Landing: maskot bino</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W03-landing-empat-maskot-bino.jpg"><img src="docs/screenshots/W03-landing-empat-maskot-bino.jpg" width="420" alt="Landing: empat maskot bino"></a><br><sub>Landing: empat maskot bino</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W04-landing-peta-fitur-keluhan-malam-01-39.jpg"><img src="docs/screenshots/W04-landing-peta-fitur-keluhan-malam-01-39.jpg" width="420" alt="Landing: peta fitur keluhan malam 01 39"></a><br><sub>Landing: peta fitur keluhan malam 01 39</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W05-landing-peta-fitur-jadwal-obat-03-23.jpg"><img src="docs/screenshots/W05-landing-peta-fitur-jadwal-obat-03-23.jpg" width="420" alt="Landing: peta fitur jadwal obat 03 23"></a><br><sub>Landing: peta fitur jadwal obat 03 23</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W06-landing-peta-fitur-memeriksa-gejala-12-01.jpg"><img src="docs/screenshots/W06-landing-peta-fitur-memeriksa-gejala-12-01.jpg" width="420" alt="Landing: peta fitur memeriksa gejala 12 01"></a><br><sub>Landing: peta fitur memeriksa gejala 12 01</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W07-landing-peta-fitur-membuka-catatan-21-03.jpg"><img src="docs/screenshots/W07-landing-peta-fitur-membuka-catatan-21-03.jpg" width="420" alt="Landing: peta fitur membuka catatan 21 03"></a><br><sub>Landing: peta fitur membuka catatan 21 03</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W08-landing-satu-hari-bersama-bantusehat.jpg"><img src="docs/screenshots/W08-landing-satu-hari-bersama-bantusehat.jpg" width="420" alt="Landing: satu hari bersama bantusehat"></a><br><sub>Landing: satu hari bersama bantusehat</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W09-landing-fitur-utama-kartu-fitur.jpg"><img src="docs/screenshots/W09-landing-fitur-utama-kartu-fitur.jpg" width="420" alt="Landing: fitur utama kartu fitur"></a><br><sub>Landing: fitur utama kartu fitur</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W10-landing-fitur-radar-otomatis.jpg"><img src="docs/screenshots/W10-landing-fitur-radar-otomatis.jpg" width="420" alt="Landing: fitur radar otomatis"></a><br><sub>Landing: fitur radar otomatis</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W11-landing-fitur-deteksi-dini.jpg"><img src="docs/screenshots/W11-landing-fitur-deteksi-dini.jpg" width="420" alt="Landing: fitur deteksi dini"></a><br><sub>Landing: fitur deteksi dini</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W12-landing-fitur-chat-ai.jpg"><img src="docs/screenshots/W12-landing-fitur-chat-ai.jpg" width="420" alt="Landing: fitur chat ai"></a><br><sub>Landing: fitur chat ai</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W13-landing-konsultasi-dokter-sesuai-jadwal.jpg"><img src="docs/screenshots/W13-landing-konsultasi-dokter-sesuai-jadwal.jpg" width="420" alt="Landing: konsultasi dokter sesuai jadwal"></a><br><sub>Landing: konsultasi dokter sesuai jadwal</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W14-landing-nilai-kesehatan-hak-setiap-keluarga.jpg"><img src="docs/screenshots/W14-landing-nilai-kesehatan-hak-setiap-keluarga.jpg" width="420" alt="Landing: nilai kesehatan hak setiap keluarga"></a><br><sub>Landing: nilai kesehatan hak setiap keluarga</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W15-landing-empat-langkah-bantusehat.jpg"><img src="docs/screenshots/W15-landing-empat-langkah-bantusehat.jpg" width="420" alt="Landing: empat langkah bantusehat"></a><br><sub>Landing: empat langkah bantusehat</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W16-landing-ajakan-buat-akun-dan-footer.jpg"><img src="docs/screenshots/W16-landing-ajakan-buat-akun-dan-footer.jpg" width="420" alt="Landing: ajakan buat akun dan footer"></a><br><sub>Landing: ajakan buat akun dan footer</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W17-halaman-kebijakan-privasi.jpg"><img src="docs/screenshots/W17-halaman-kebijakan-privasi.jpg" width="420" alt="Halaman: kebijakan privasi"></a><br><sub>Halaman: kebijakan privasi</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W18-halaman-disclaimer-medis-cdss.jpg"><img src="docs/screenshots/W18-halaman-disclaimer-medis-cdss.jpg" width="420" alt="Halaman: disclaimer medis cdss"></a><br><sub>Halaman: disclaimer medis cdss</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W19-halaman-panduan-penggunaan.jpg"><img src="docs/screenshots/W19-halaman-panduan-penggunaan.jpg" width="420" alt="Halaman: panduan penggunaan"></a><br><sub>Halaman: panduan penggunaan</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W20-halaman-masuk-pasien-dokter.jpg"><img src="docs/screenshots/W20-halaman-masuk-pasien-dokter.jpg" width="420" alt="Halaman: masuk pasien dokter"></a><br><sub>Halaman: masuk pasien dokter</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Aplikasi web: Beranda, Deteksi Dini, Wawancara</b> (13 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W21-app-beranda-jadwal-minggu-ini.jpg"><img src="docs/screenshots/W21-app-beranda-jadwal-minggu-ini.jpg" width="420" alt="Aplikasi: beranda jadwal minggu ini"></a><br><sub>Aplikasi: beranda jadwal minggu ini</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W22-app-beranda-agenda-hari-ini.jpg"><img src="docs/screenshots/W22-app-beranda-agenda-hari-ini.jpg" width="420" alt="Aplikasi: beranda agenda hari ini"></a><br><sub>Aplikasi: beranda agenda hari ini</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W23-app-beranda-ringkasan-lanjutkan-aktivitas.jpg"><img src="docs/screenshots/W23-app-beranda-ringkasan-lanjutkan-aktivitas.jpg" width="420" alt="Aplikasi: beranda ringkasan lanjutkan aktivitas"></a><br><sub>Aplikasi: beranda ringkasan lanjutkan aktivitas</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W24-app-deteksi-dini-daftar-tes.jpg"><img src="docs/screenshots/W24-app-deteksi-dini-daftar-tes.jpg" width="420" alt="Aplikasi: deteksi dini daftar tes"></a><br><sub>Aplikasi: deteksi dini daftar tes</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W25-app-deteksi-dini-metode-dan-sumber.jpg"><img src="docs/screenshots/W25-app-deteksi-dini-metode-dan-sumber.jpg" width="420" alt="Aplikasi: deteksi dini metode dan sumber"></a><br><sub>Aplikasi: deteksi dini metode dan sumber</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W26-app-tes-warna-panduan.jpg"><img src="docs/screenshots/W26-app-tes-warna-panduan.jpg" width="420" alt="Aplikasi: tes warna panduan"></a><br><sub>Aplikasi: tes warna panduan</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W27-app-tes-warna-gambar-ishihara.jpg"><img src="docs/screenshots/W27-app-tes-warna-gambar-ishihara.jpg" width="420" alt="Aplikasi: tes warna gambar ishihara"></a><br><sub>Aplikasi: tes warna gambar ishihara</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W28-app-tes-warna-hasil-skor.jpg"><img src="docs/screenshots/W28-app-tes-warna-hasil-skor.jpg" width="420" alt="Aplikasi: tes warna hasil skor"></a><br><sub>Aplikasi: tes warna hasil skor</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W29-app-tes-warna-hasil-penjelasan.jpg"><img src="docs/screenshots/W29-app-tes-warna-hasil-penjelasan.jpg" width="420" alt="Aplikasi: tes warna hasil penjelasan"></a><br><sub>Aplikasi: tes warna hasil penjelasan</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W30-app-wawancara-daftar-modul.jpg"><img src="docs/screenshots/W30-app-wawancara-daftar-modul.jpg" width="420" alt="Aplikasi: wawancara daftar modul"></a><br><sub>Aplikasi: wawancara daftar modul</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W31-app-wawancara-dasar-pertanyaan.jpg"><img src="docs/screenshots/W31-app-wawancara-dasar-pertanyaan.jpg" width="420" alt="Aplikasi: wawancara dasar pertanyaan"></a><br><sub>Aplikasi: wawancara dasar pertanyaan</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W32-app-wawancara-pertanyaan-pilihan-tunggal.jpg"><img src="docs/screenshots/W32-app-wawancara-pertanyaan-pilihan-tunggal.jpg" width="420" alt="Aplikasi: wawancara pertanyaan pilihan tunggal"></a><br><sub>Aplikasi: wawancara pertanyaan pilihan tunggal</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W33-app-wawancara-pertanyaan-pilihan-ganda.jpg"><img src="docs/screenshots/W33-app-wawancara-pertanyaan-pilihan-ganda.jpg" width="420" alt="Aplikasi: wawancara pertanyaan pilihan ganda"></a><br><sub>Aplikasi: wawancara pertanyaan pilihan ganda</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Aplikasi web: Pindai</b> (10 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W34-app-pindai-hasil-lab-unggah.jpg"><img src="docs/screenshots/W34-app-pindai-hasil-lab-unggah.jpg" width="420" alt="Aplikasi: pindai hasil lab unggah"></a><br><sub>Aplikasi: pindai hasil lab unggah</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W35-app-pindai-kulit-contoh-demo.jpg"><img src="docs/screenshots/W35-app-pindai-kulit-contoh-demo.jpg" width="420" alt="Aplikasi: pindai kulit contoh demo"></a><br><sub>Aplikasi: pindai kulit contoh demo</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W36-app-pindai-luka-contoh-demo.jpg"><img src="docs/screenshots/W36-app-pindai-luka-contoh-demo.jpg" width="420" alt="Aplikasi: pindai luka contoh demo"></a><br><sub>Aplikasi: pindai luka contoh demo</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W37-app-pindai-lab-berkas-siap-analisis.jpg"><img src="docs/screenshots/W37-app-pindai-lab-berkas-siap-analisis.jpg" width="420" alt="Aplikasi: pindai lab berkas siap analisis"></a><br><sub>Aplikasi: pindai lab berkas siap analisis</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W38-app-pindai-lab-hasil-penjelasan.jpg"><img src="docs/screenshots/W38-app-pindai-lab-hasil-penjelasan.jpg" width="420" alt="Aplikasi: pindai lab hasil penjelasan"></a><br><sub>Aplikasi: pindai lab hasil penjelasan</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W39-app-pindai-lab-hasil-saran-tindakan.jpg"><img src="docs/screenshots/W39-app-pindai-lab-hasil-saran-tindakan.jpg" width="420" alt="Aplikasi: pindai lab hasil saran tindakan"></a><br><sub>Aplikasi: pindai lab hasil saran tindakan</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W40-app-pindai-kulit-atur-area-foto.jpg"><img src="docs/screenshots/W40-app-pindai-kulit-atur-area-foto.jpg" width="420" alt="Aplikasi: pindai kulit atur area foto"></a><br><sub>Aplikasi: pindai kulit atur area foto</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W41-app-pindai-kulit-sedang-menganalisis.jpg"><img src="docs/screenshots/W41-app-pindai-kulit-sedang-menganalisis.jpg" width="420" alt="Aplikasi: pindai kulit sedang menganalisis"></a><br><sub>Aplikasi: pindai kulit sedang menganalisis</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W42-app-pindai-kulit-hasil-segera-diperiksa.jpg"><img src="docs/screenshots/W42-app-pindai-kulit-hasil-segera-diperiksa.jpg" width="420" alt="Aplikasi: pindai kulit hasil segera diperiksa"></a><br><sub>Aplikasi: pindai kulit hasil segera diperiksa</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W43-app-pindai-kulit-hasil-tindak-lanjut.jpg"><img src="docs/screenshots/W43-app-pindai-kulit-hasil-tindak-lanjut.jpg" width="420" alt="Aplikasi: pindai kulit hasil tindak lanjut"></a><br><sub>Aplikasi: pindai kulit hasil tindak lanjut</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Aplikasi web: Konsultasi dan Chat AI</b> (8 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W44-app-konsultasi-janji-aktif.jpg"><img src="docs/screenshots/W44-app-konsultasi-janji-aktif.jpg" width="420" alt="Aplikasi: konsultasi janji aktif"></a><br><sub>Aplikasi: konsultasi janji aktif</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W45-app-konsultasi-riwayat.jpg"><img src="docs/screenshots/W45-app-konsultasi-riwayat.jpg" width="420" alt="Aplikasi: konsultasi riwayat"></a><br><sub>Aplikasi: konsultasi riwayat</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W46-app-chat-ai-awal.jpg"><img src="docs/screenshots/W46-app-chat-ai-awal.jpg" width="420" alt="Aplikasi: chat ai awal"></a><br><sub>Aplikasi: chat ai awal</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W47-app-chat-ai-membaca-konteks.jpg"><img src="docs/screenshots/W47-app-chat-ai-membaca-konteks.jpg" width="420" alt="Aplikasi: chat ai membaca konteks"></a><br><sub>Aplikasi: chat ai membaca konteks</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W48-app-chat-ai-parameter-nyeri-durasi.jpg"><img src="docs/screenshots/W48-app-chat-ai-parameter-nyeri-durasi.jpg" width="420" alt="Aplikasi: chat ai parameter nyeri durasi"></a><br><sub>Aplikasi: chat ai parameter nyeri durasi</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W49-app-chat-ai-konteks-soap.jpg"><img src="docs/screenshots/W49-app-chat-ai-konteks-soap.jpg" width="420" alt="Aplikasi: chat ai konteks soap"></a><br><sub>Aplikasi: chat ai konteks soap</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W50-app-chat-ai-jawaban-saran-perawatan.jpg"><img src="docs/screenshots/W50-app-chat-ai-jawaban-saran-perawatan.jpg" width="420" alt="Aplikasi: chat ai jawaban saran perawatan"></a><br><sub>Aplikasi: chat ai jawaban saran perawatan</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W51-app-chat-ai-riwayat-percakapan.jpg"><img src="docs/screenshots/W51-app-chat-ai-riwayat-percakapan.jpg" width="420" alt="Aplikasi: chat ai riwayat percakapan"></a><br><sub>Aplikasi: chat ai riwayat percakapan</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Aplikasi web: Komunitas dan Chats</b> (8 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W52-komunitas-beranda-untuk-kamu.jpg"><img src="docs/screenshots/W52-komunitas-beranda-untuk-kamu.jpg" width="420" alt="Komunitas: beranda untuk kamu"></a><br><sub>Komunitas: beranda untuk kamu</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W53-komunitas-profil-dokter.jpg"><img src="docs/screenshots/W53-komunitas-profil-dokter.jpg" width="420" alt="Komunitas: profil dokter"></a><br><sub>Komunitas: profil dokter</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W54-komunitas-profil-dokter-kalender-jadwal.jpg"><img src="docs/screenshots/W54-komunitas-profil-dokter-kalender-jadwal.jpg" width="420" alt="Komunitas: profil dokter kalender jadwal"></a><br><sub>Komunitas: profil dokter kalender jadwal</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W55-komunitas-profil-dokter-pilih-slot.jpg"><img src="docs/screenshots/W55-komunitas-profil-dokter-pilih-slot.jpg" width="420" alt="Komunitas: profil dokter pilih slot"></a><br><sub>Komunitas: profil dokter pilih slot</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W56-komunitas-profil-dokter-ringkasan-permintaan.jpg"><img src="docs/screenshots/W56-komunitas-profil-dokter-ringkasan-permintaan.jpg" width="420" alt="Komunitas: profil dokter ringkasan permintaan"></a><br><sub>Komunitas: profil dokter ringkasan permintaan</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W57-komunitas-daftar-postingan-cari-anggota.jpg"><img src="docs/screenshots/W57-komunitas-daftar-postingan-cari-anggota.jpg" width="420" alt="Komunitas: daftar postingan cari anggota"></a><br><sub>Komunitas: daftar postingan cari anggota</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W58-komunitas-postingan-dengan-foto.jpg"><img src="docs/screenshots/W58-komunitas-postingan-dengan-foto.jpg" width="420" alt="Komunitas: postingan dengan foto"></a><br><sub>Komunitas: postingan dengan foto</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W59-app-chats-pesan-pribadi.jpg"><img src="docs/screenshots/W59-app-chats-pesan-pribadi.jpg" width="420" alt="Aplikasi: chats pesan pribadi"></a><br><sub>Aplikasi: chats pesan pribadi</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Aplikasi web: Radar, Pengingat, Catatan SOAP</b> (12 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W60-app-radar-faskes-pencarian.jpg"><img src="docs/screenshots/W60-app-radar-faskes-pencarian.jpg" width="420" alt="Aplikasi: radar faskes pencarian"></a><br><sub>Aplikasi: radar faskes pencarian</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W61-app-radar-faskes-peta-hasil.jpg"><img src="docs/screenshots/W61-app-radar-faskes-peta-hasil.jpg" width="420" alt="Aplikasi: radar faskes peta hasil"></a><br><sub>Aplikasi: radar faskes peta hasil</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W62-app-radar-direktori-obat-bpom.jpg"><img src="docs/screenshots/W62-app-radar-direktori-obat-bpom.jpg" width="420" alt="Aplikasi: radar direktori obat bpom"></a><br><sub>Aplikasi: radar direktori obat bpom</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W63-app-pengingat-jadwal.jpg"><img src="docs/screenshots/W63-app-pengingat-jadwal.jpg" width="420" alt="Aplikasi: pengingat jadwal"></a><br><sub>Aplikasi: pengingat jadwal</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W64-app-pengingat-statistik-tren-harian.jpg"><img src="docs/screenshots/W64-app-pengingat-statistik-tren-harian.jpg" width="420" alt="Aplikasi: pengingat statistik tren harian"></a><br><sub>Aplikasi: pengingat statistik tren harian</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W65-app-pengingat-statistik-ringkasan.jpg"><img src="docs/screenshots/W65-app-pengingat-statistik-ringkasan.jpg" width="420" alt="Aplikasi: pengingat statistik ringkasan"></a><br><sub>Aplikasi: pengingat statistik ringkasan</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W66-app-catatan-buat-soap-baru.jpg"><img src="docs/screenshots/W66-app-catatan-buat-soap-baru.jpg" width="420" alt="Aplikasi: catatan buat soap baru"></a><br><sub>Aplikasi: catatan buat soap baru</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W67-app-catatan-soap-daftar-ringkasan.jpg"><img src="docs/screenshots/W67-app-catatan-soap-daftar-ringkasan.jpg" width="420" alt="Aplikasi: catatan soap daftar ringkasan"></a><br><sub>Aplikasi: catatan soap daftar ringkasan</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W68-app-catatan-soap-peringatan-darurat.jpg"><img src="docs/screenshots/W68-app-catatan-soap-peringatan-darurat.jpg" width="420" alt="Aplikasi: catatan soap peringatan darurat"></a><br><sub>Aplikasi: catatan soap peringatan darurat</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W69-app-catatan-bagikan-pilih-data.jpg"><img src="docs/screenshots/W69-app-catatan-bagikan-pilih-data.jpg" width="420" alt="Aplikasi: catatan bagikan pilih data"></a><br><sub>Aplikasi: catatan bagikan pilih data</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W70-app-catatan-bagikan-qr.jpg"><img src="docs/screenshots/W70-app-catatan-bagikan-qr.jpg" width="420" alt="Aplikasi: catatan bagikan qr"></a><br><sub>Aplikasi: catatan bagikan qr</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W71-web-soap-dibagikan-tampilan-publik.jpg"><img src="docs/screenshots/W71-web-soap-dibagikan-tampilan-publik.jpg" width="420" alt="Web: soap dibagikan tampilan publik"></a><br><sub>Web: soap dibagikan tampilan publik</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Aplikasi web: Pengaturan dan SOS</b> (6 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W72-app-pengaturan-akun-keluarga-informasi-klinis.jpg"><img src="docs/screenshots/W72-app-pengaturan-akun-keluarga-informasi-klinis.jpg" width="420" alt="Aplikasi: pengaturan akun keluarga informasi klinis"></a><br><sub>Aplikasi: pengaturan akun keluarga informasi klinis</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W73-app-pengaturan-multi-akun-header-dan-beralih-akun.jpg"><img src="docs/screenshots/W73-app-pengaturan-multi-akun-header-dan-beralih-akun.jpg" width="420" alt="Aplikasi: pengaturan multi akun header dan beralih akun"></a><br><sub>Aplikasi: pengaturan multi akun header dan beralih akun</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W74-app-pengaturan-profil-medis-alergi.jpg"><img src="docs/screenshots/W74-app-pengaturan-profil-medis-alergi.jpg" width="420" alt="Aplikasi: pengaturan profil medis alergi"></a><br><sub>Aplikasi: pengaturan profil medis alergi</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W75-app-pengaturan-notifikasi-telegram.jpg"><img src="docs/screenshots/W75-app-pengaturan-notifikasi-telegram.jpg" width="420" alt="Aplikasi: pengaturan notifikasi telegram"></a><br><sub>Aplikasi: pengaturan notifikasi telegram</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W76-app-pengaturan-aksesibilitas-privasi-uu-pdp.jpg"><img src="docs/screenshots/W76-app-pengaturan-aksesibilitas-privasi-uu-pdp.jpg" width="420" alt="Aplikasi: pengaturan aksesibilitas privasi uu pdp"></a><br><sub>Aplikasi: pengaturan aksesibilitas privasi uu pdp</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W77-web-sos-layanan-darurat-119.jpg"><img src="docs/screenshots/W77-web-sos-layanan-darurat-119.jpg" width="420" alt="Web: sos layanan darurat 119"></a><br><sub>Web: sos layanan darurat 119</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Portal Dokter</b> (9 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W78-dokter-portal-beranda.jpg"><img src="docs/screenshots/W78-dokter-portal-beranda.jpg" width="420" alt="Dokter: portal beranda"></a><br><sub>Dokter: portal beranda</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W79-dokter-portal-soap-pasien-pindai-qr.jpg"><img src="docs/screenshots/W79-dokter-portal-soap-pasien-pindai-qr.jpg" width="420" alt="Dokter: portal soap pasien pindai qr"></a><br><sub>Dokter: portal soap pasien pindai qr</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W80-dokter-pindai-qr-kamera.jpg"><img src="docs/screenshots/W80-dokter-pindai-qr-kamera.jpg" width="420" alt="Dokter: pindai qr kamera"></a><br><sub>Dokter: pindai qr kamera</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W81-dokter-permintaan-konsultasi.jpg"><img src="docs/screenshots/W81-dokter-permintaan-konsultasi.jpg" width="420" alt="Dokter: permintaan konsultasi"></a><br><sub>Dokter: permintaan konsultasi</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W82-dokter-kalender-jadwal.jpg"><img src="docs/screenshots/W82-dokter-kalender-jadwal.jpg" width="420" alt="Dokter: kalender jadwal"></a><br><sub>Dokter: kalender jadwal</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W83-dokter-tambah-jadwal-praktik.jpg"><img src="docs/screenshots/W83-dokter-tambah-jadwal-praktik.jpg" width="420" alt="Dokter: tambah jadwal praktik"></a><br><sub>Dokter: tambah jadwal praktik</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W84-dokter-catatan-pasien-tulis.jpg"><img src="docs/screenshots/W84-dokter-catatan-pasien-tulis.jpg" width="420" alt="Dokter: catatan pasien tulis"></a><br><sub>Dokter: catatan pasien tulis</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W85-dokter-catatan-pasien-soap-ringkasan-klinis.jpg"><img src="docs/screenshots/W85-dokter-catatan-pasien-soap-ringkasan-klinis.jpg" width="420" alt="Dokter: catatan pasien soap ringkasan klinis"></a><br><sub>Dokter: catatan pasien soap ringkasan klinis</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W86-dokter-catatan-pasien-soap-dari-pasien-header.jpg"><img src="docs/screenshots/W86-dokter-catatan-pasien-soap-dari-pasien-header.jpg" width="420" alt="Dokter: catatan pasien soap dari pasien header"></a><br><sub>Dokter: catatan pasien soap dari pasien header</sub></td>
</tr>
</table>

</details>

<details>
<summary><b>Panel Admin</b> (4 gambar)</summary>

<table>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W87-admin-dashboard-verifikasi-dokter.jpg"><img src="docs/screenshots/W87-admin-dashboard-verifikasi-dokter.jpg" width="420" alt="Admin: dashboard verifikasi dokter"></a><br><sub>Admin: dashboard verifikasi dokter</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W88-admin-dokter-aktif.jpg"><img src="docs/screenshots/W88-admin-dokter-aktif.jpg" width="420" alt="Admin: dokter aktif"></a><br><sub>Admin: dokter aktif</sub></td>
</tr>
<tr>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W89-admin-moderasi-laporan.jpg"><img src="docs/screenshots/W89-admin-moderasi-laporan.jpg" width="420" alt="Admin: moderasi laporan"></a><br><sub>Admin: moderasi laporan</sub></td>
<td align="center" valign="top" width="50%"><a href="docs/screenshots/W90-admin-kapasitas-dan-log-audit.jpg"><img src="docs/screenshots/W90-admin-kapasitas-dan-log-audit.jpg" width="420" alt="Admin: kapasitas dan log audit"></a><br><sub>Admin: kapasitas dan log audit</sub></td>
</tr>
</table>

</details>

### Alat bantu pengembang

<details>
<summary><b>CLI satu pintu <code>./bantusehat</code></b> (1 gambar)</summary>

<p align="center"><a href="docs/screenshots/bantusehatcli.jpg"><img src="docs/screenshots/bantusehatcli.jpg" width="640" alt="CLI BantuSehat"></a><br><sub>CLI BantuSehat: setup, up, dev, deploy, status, doctor, dan test dari satu perintah.</sub></p>

</details>

<!-- GALLERY:END -->

---

## Lisensi

Kode BantuSehat dirilis di bawah [Apache License 2.0](LICENSE). Hak cipta © 2027 Rafa-Smart; lihat [NOTICE](NOTICE).

Lisensi ini hanya berlaku untuk kode di repositori ini. Data, model, dan sumber pihak ketiga tetap mengikuti ketentuan pemakaian masing-masing (lihat [asal data dan peluncuran](docs/data-provenance-and-rollout.md)). Perangkat lunak diberikan "apa adanya" tanpa jaminan, dan bukan pengganti nasihat tenaga kesehatan.
