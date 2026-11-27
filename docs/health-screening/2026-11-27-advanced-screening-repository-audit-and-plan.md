# Audit Repository dan Rencana Sistem Skrining Kesehatan Lanjutan

Tanggal audit: 27 November 2026  
Status: **audit dan prototipe BPM, Tumbling E, serta metrik gerakan tangan tersedia di source; validasi rilis masih berjalan**

## 1. Ringkasan keputusan

HEALTY sudah memiliki fondasi skrining berbasis kuesioner klinis, riwayat skrining, chat AI/RAG, konteks perjalanan klinis, dan—di working tree lokal saat audit—prototipe pengukuran BPM kamera/flash Android. Fondasi ini bukan sistem generik yang siap menerima tujuh pemeriksaan berbasis sensor begitu saja. Kontrak sekarang dibentuk untuk pertanyaan dan jawaban kuesioner, sedangkan penglihatan, PPG, tremor, pendengaran, dan kognitif membutuhkan akuisisi, validasi kualitas, protokol, pemrosesan, provenance, dan persetujuan yang berbeda.

Rekomendasi: bangun **kerangka hasil pengukuran terstruktur yang terpisah dari mesin kuesioner**, lalu integrasikan hasil yang lolos kualitas ke riwayat, SOAP, dan chat sebagai fakta terukur. Penjelasan LLM/RAG boleh memberi konteks dengan sumber; LLM tidak boleh menentukan angka, mengubah skor, atau mendiagnosis. Implementasi harus digerakkan bersama penanggung jawab klinis dan pemegang lisensi instrumen.

**Urutan yang disarankan:** (0) tata kelola klinis, lisensi, kontrak data, keamanan dan baseline test; (1) hardening BPM PPG Android yang sudah ada dan persistensi riwayat; (2) ketajaman penglihatan Tumbling E sebagai skrining indikatif setelah kalibrasi; (3) astigmatisme indikatif berbasis dial; (4) tremor sensor sebagai metrik eksploratif; (5) pendengaran dan kognitif hanya sebagai pilot setelah instrumen, bahasa, lisensi, norma dan validasinya disetujui; (6) tes buta warna setelah stimulus berlisensi dan tervalidasi tersedia.

Estimasi pada dokumen ini adalah rentang perencanaan engineering, **bukan janji waktu peluncuran** dan tidak mencakup lama rekrutmen/validasi klinis penuh.

## 2. Ruang lingkup dan batas audit

Audit mencakup struktur sumber Flutter, Web Next.js, backend FastAPI, kontrak skrining/chat yang terlihat, file heart-rate lokal, dependency yang relevan, status Git, serta repositori/paket publik yang disebut atau relevan di prompt utama. Kode aplikasi dan file perubahan yang telah ada dibaca secara lokal; tidak ada tes atau build dijalankan pada fase ini.

Status awal Git menunjukkan banyak perubahan lokal di backend, Flutter, Web, serta berkas baru seperti implementasi BPM/PPG, tes BPM, dan sejumlah dokumen/asset. Perubahan tersebut telah ada sebelum audit ini. Dokumen ini adalah satu-satunya artefak baru dari pekerjaan audit. Tidak ada source code, secret, file `.env`, signing key, atau konfigurasi rahasia yang diubah.

Repositori publik dinilai sebagai **referensi teknis**, bukan bukti klinis. Klaim README tidak dianggap validasi klinis independen. Lisensi aplikasi tidak otomatis melisensikan aset tes, norma, protokol, terjemahan, atau merek instrumen.

### Catatan kelanjutan implementasi

Setelah gap diperdalam, kontrak hasil pengukuran dibuat terpisah dari questionnaire. Endpoint `/api/v1/measurements`, migration `patient_measurement_records`, repository Flutter, riwayat BPM Web/Flutter, dan tes Tumbling E interaktif Web/Flutter tersedia di source. Prototipe metrik gerakan tangan memakai accelerometer Android, pemrosesan deterministik RMS/DFT, pemeriksaan frekuensi/jitter sampling, persistensi dan riwayat Android/Web juga tersedia. Web hanya mengelola riwayat sensor, bukan mengaku melakukan capture setara. Hasil visual dan gerakan diberi label indikatif/eksploratif non-diagnostik. Belum siap rilis produksi sampai migration diterapkan, validasi lintas perangkat dan evaluasi agreement/usability dilakukan. Fitur lain tetap mengikuti gate dan roadmap di bawah.

## 3. Kondisi repository sekarang

### 3.1 Arsitektur

| Area | Kondisi yang ditemukan | Dampak untuk fitur |
|---|---|---|
| Flutter | Clean Architecture di `mobile/lib/{core,data,domain,presentation}`, state aplikasi terpusat di `HealtyAppState`, service locator, layar domain terpisah | Dapat menjadi klien utama akuisisi kamera/sensor Android. Jangan taruh DSP, persistence, atau aturan klinis hanya di widget/state. |
| Web | Next.js App Router dengan pemisahan `src/app`, `domain`, `data`, `presentation`; React 19 | Dapat menampilkan katalog, panduan, hasil, dan riwayat. Browser web tidak setara dengan akses kamera/flash belakang Android untuk contact PPG. |
| Backend | FastAPI dengan layer API/use case/domain/infrastructure dan integrasi Supabase serta layanan AI/RAG | Cocok untuk katalog berversi, riwayat lintas-perangkat, aturan deterministik, dan akses yang dilindungi RLS. Hindari mengirim waveform mentah tanpa alasan/consent. |
| Skrining sekarang | `screening_engine.py`, modul JSON di `backend/app/domain/screening/modules`, endpoint `GET /api/v1/screening/modules`, `POST /{module_id}/next`, `POST /{module_id}/evaluate`, riwayat terautentikasi | Mesin tersebut berorientasi kuesioner dan scoring aturan, bukan pipeline kamera, sensor, audio, atau tes waktu reaksi. |
| Katalog sekarang | Modul penyakit/kuesioner seperti diabetes, dengue, common cold, diare, dispepsia, malaria, alergi kulit, TBC, sakit kepala tegang. Sebagian memuat status review seperti `draft_unreviewed`. | Beda secara semantik dari katalog modalitas fisik. Status review harus menjadi syarat publikasi; draft tidak boleh direkomendasikan sebagai protokol klinis aktif. |
| Integrasi klinis | Screening record dan konteks screening ke Chat/RAG telah ada; aplikasi mempunyai journey screening → chat → SOAP | Pakai jalur integrasi yang ada hanya setelah kontrak membedakan jawaban kuesioner dari hasil pengukuran. Kirim ringkasan bertipe dan provenance, bukan raw data. |

Mesin kuesioner sekarang memiliki pertanyaan kondisional dan scoring deterministik. Namun, hasil low risk dapat salah dimaknai bila jawaban yang wajib belum lengkap atau pertanyaan kondisional terlewati. Pemeriksaan fisik/sensor perlu guard kelengkapan dan kualitas tersendiri, bukan menyamakan “belum terjawab” dengan nilai normal.

### 3.2 BPM/PPG yang tersedia pada working tree

File berikut **ada pada working tree saat audit, namun berstatus untracked**: `mobile/lib/domain/entities/heart_rate_entity.dart`, `mobile/lib/domain/services/ppg_signal_processor.dart`, `mobile/lib/presentation/screens/heart_rate_screen.dart`, tes terkait, serta route Web placeholder `web/src/app/app/detak-jantung/` dan komponen terkait. Karena statusnya untracked, audit tidak menganggapnya sebagai baseline yang sudah tercatat di Git.

Prototipe Flutter:

- menggunakan package `heart_bpm` dan menangkap callback intensitas mentah, warm-up kira-kira 4 detik, jendela total sekitar 20 detik;
- menyimpan sejumlah sampel, menggabungkan pembacaan package dengan median/outlier check dan DSP/autokorelasi khusus untuk mengecek konsistensi;
- menolak beberapa kondisi sinyal lemah/tidak konsisten; memasukkan waveform ringkas pada hasil;
- juga menyediakan input BPM manual yang dibedakan melalui `isManualEntry`;
- memakai kategori tetap `<60`, `60–100`, `>100` dan menamai kategori tersebut bradikardia/normal/takikardia;
- memanggil `recordHeartRateResult`, tetapi saat ini hanya mengubah `_latestHeartRate` di `HealtyAppState`; tidak ada persistence/history repository yang ditemukan. Hasil hilang setelah lifecycle state/aplikasi berakhir;
- ketersediaan helper YUV/BGRA untuk menghitung statistik frame tidak berarti jalur kamera aktif memakainya. Layar saat ini menerima nilai dari package `heart_bpm`, jadi pipeline frame-level perlu dipastikan dan diuji pada perangkat nyata;
- data “confidence” adalah skor heuristik kualitas/konsistensi, bukan confidence klinis atau akurasi terhadap ECG/oximeter rujukan;
- input manual bukan hasil PPG dan harus dikeluarkan dari dataset pengukuran perangkat, dipisahkan jelas di riwayat dan konteks chat.

Web secara eksplisit hanya menampilkan bahwa pengukuran contact PPG berjalan di Android/native; itu keterbatasan yang jujur dan sebaiknya dipertahankan sampai ada modalitas kamera web tervalidasi. Paritas sebaiknya berarti kesamaan fungsi katalog, panduan, hasil, dan riwayat; bukan janji pengukuran yang browser/perangkatnya tidak mampu lakukan.

### 3.3 Dependency dan Android

`mobile/pubspec.yaml` saat audit memuat `camera` dan `heart_bpm`, tetapi belum memuat `sensors_plus` maupun library audio khusus. Toolchain Android yang tampak di source lokal memakai AGP 9.1.0, Kotlin 2.4.0, Gradle 9.3.1, Java 17, compile SDK 36. `sensors_plus` adalah kandidat untuk sampling akselerometer/giroskop, tetapi kompatibilitasnya tetap harus dibuktikan lewat build proyek ini dan perangkat sasaran; jangan menambahkan dependency hanya berdasar halaman paket.

### 3.4 Git dan keselamatan perubahan

Awal audit menampilkan banyak file modified/untracked di backend, Flutter, Web, dan docs. Ada material lokal yang tidak terkait langsung, termasuk asset/foto dan backup. Tidak dilakukan checkout, reset, stash, penghapusan, atau staging. Saat implementasi dimulai, perubahan perlu dibuat tanpa menimpa fondasi dan pekerjaan paralel pengguna.

## 4. Matriks gap per fitur

| Fitur | Yang tersedia | Gap utama | Bentuk hasil aman | Prioritas |
|---|---|---|---|---|
| BPM contact PPG | Prototipe Android di working tree; filter dan quality heuristic | Belum ada riwayat durable; audit perangkat/sampling belum dilakukan; nilai batas/kategori memberi kesan diagnosis; Web belum mengukur | BPM + timestamp, sumber (`camera_ppg`/`manual`), kualitas teknis, protokol/versi, kegagalan/ulang. Tanpa diagnosis | P1, hardening dahulu |
| Ketajaman penglihatan | Belum terdeteksi sebagai fitur | Ukuran layar, jarak, orientasi, pencahayaan, koreksi optik, satu mata, respons dan scoring belum ada | Jumlah benar per mata, jarak dan kalibrasi, protokol/optotype version; hasil indikatif | P2 |
| Astigmatisme | Belum ada pipeline | Dial rentan bias kontras/jarak; smartphone bukan refraksi | Respons dial per mata dengan disclaimer kualitatif; jangan beri dioptri | P3 |
| Buta warna | Belum ada stimulus/izin yang diverifikasi di repository | Plate Ishihara adalah materi berlisensi; layar/brightness mempengaruhi stimulus; normal vision display belum dikalibrasi | Jawaban per plate authorized dan ringkasan indikatif sesuai protokol berlisensi | P6, blocker lisensi |
| Tremor tangan | Prototipe sensor accelerometer Android, ringkasan RMS dan peak frekuensi deterministik, quality check cadence/jitter, penyimpanan dan riwayat lintas Android/Web | Belum ada validasi lintas perangkat atau agreement klinis; faktor orientasi, tangan dominan, gerak sukarela dan artefak dapat memengaruhi nilai | Fitur sinyal berversi, kualitas sampling dan provenance; tanpa label penyakit. Web hanya menampilkan riwayat | P4 eksploratif, bukan rilis klinis |
| Pendengaran | Tidak ditemukan tes audio/acquisition | Level suara headphone tidak diketahui; noise ruangan, model headphone, bahasa, stimulus, umur, kalibrasi dan norma Indonesia | Hasil pass/refer skrining saja bila protokol serta perangkat tervalidasi | P5 pilot terkontrol |
| Kognitif | Tidak ditemukan tes terstruktur tervalidasi | Instrumen, hak pakai, adaptasi bahasa, pendidikan/umur, praktik ulang, privasi, risiko distress dan norma | Hasil hanya mengikuti instrumen tervalidasi, dengan batas penggunaan jelas | P7, blocker governance |

### 4.1 Baseline, kriteria selesai, dan blocker lintas fitur

Tabel ringkas di atas menunjukkan arah hasil aman. Rincian berikut membedakan kode yang benar-benar ditemukan dari hal yang belum berfungsi, lalu menetapkan acceptance boundary agar “selesai” tidak hanya berarti layar sudah tampil.

| Fitur | Baseline yang benar-benar ditemukan | Status | Pekerjaan yang masih menghalangi penggunaan | Kriteria selesai untuk engineering | Blocker sebelum klaim klinis/rilis luas |
|---|---|---|---|---|---|
| BPM PPG | Flutter memiliki widget `heart_bpm`, callback intensitas, warm-up sekitar 4 detik, sesi sekitar 20 detik, median dan filter/autokorelasi lokal, quality heuristic, input manual; Web hanya halaman informasi/locked. Hasil memanggil `recordHeartRateResult`. | Prototipe di working tree, bukan catatan Git; hasil hanya `_latestHeartRate` di memori. | Belum ada repository, sinkronisasi, riwayat, detail, hapus/ekspor; belum terikat profile keluarga; callback sample cadence, frame path, torch, lifecycle dan perilaku ragam device belum dikonfirmasi; input manual dan capture kamera harus bertipe berbeda; batas `<60/60–100/>100` tidak memperhitungkan konteks. | Typed source (`camera_ppg`/`manual`), timestamp, nilai/unit, status mutu, device/protocol/algorithm version; simpan per owner/profile; offline/idempotent sync; detail/hapus/ekspor; rejected capture tidak tampak sebagai hasil valid; web dapat membaca hasil sync namun tidak mengaku menangkap PPG. | Validasi terhadap alat rujukan dan device matrix. Jangan pakai label `normal`, `bradikardia`, `takikardia` untuk keputusan klinis sebelum aturan/populasi direview. Heuristik confidence bukan probabilitas akurasi. |
| Ketajaman penglihatan | Belum ditemukan engine, route, atau hasil di kode aktif; baru ada usulan Tumbling E dan referensi eksternal. | Belum dibuat. | Tidak ada kalibrasi fisik ukuran stimulus, jarak, per mata, koreksi optik, response flow, scoring, quality, riwayat. | Protokol/versi, orientasi per mata, instruksi dan jawaban, hasil per mata, metode kalibrasi/jarak tercatat; gagal kalibrasi membatalkan hasil. | Review ahli mata, lisensi optotype, validasi usability/akurasi pada display yang didukung. CSS pixel saja tidak cukup untuk acuity. |
| Astigmatisme | Tidak ada pipeline aktif; astigmatic dial hanya pada referensi luar. | Belum dibuat. | Tidak ada kontrol ukuran/kontras/jarak, flow tiap mata, kualitas jawaban atau persistence. | Output kualitatif, per mata, protocol version dan batas penggunaan; tidak menyimpulkan nilai refraksi. | Review klinis dan validasi protokol. Dial tidak menghasilkan dioptri/sumbu refraksi. |
| Buta warna | Tidak ada plate atau scoring aktif yang ditemukan. Referensi luar mencakup plate Ishihara atau approximation. | Belum dibuat; lisensi stimulus belum diketahui. | Belum ada hak pakai, stimulus resmi, display constraints, jawaban/scoring version, history. | Authorized stimulus dan scoring; versi dan display context tercatat; hasil/retry disimpan aman. | Izin tertulis, gamut/brightness/display validation dan review ahli. Gambar procedural/random bukan pengganti plate tervalidasi. |
| Tremor | `sensors_plus` Android; sesi 15 detik dengan consent, instruksi posisi aman, penghentian manual, waveform; generic measurement API dan riwayat Android/Web. RMS vector dan dominant peak 3–12 Hz dihitung deterministik; cadence <25Hz dan jitter >0.35 ditolak. | Web tidak menangkap sensor (hanya riwayat); prototipe sensor belum divalidasi pada device matrix; belum mencatat tangan dominan dan tidak dapat memisahkan artefak/gerak sukarela secara klinis. | Simpan ringkasan metrik saja, sumber accelerometer, protocol/algorithm version dan sampling metadata; hasil `indicative`, tanpa label/diagnosis. | Reviewer neurologi/rehabilitasi, protokol direview, studi agreement dan usability lintas perangkat sebelum klaim klinis. FFT/RMS adalah fitur sinyal, bukan diagnosis. |
| Pendengaran | Tidak ditemukan audio player/stimulus/acquisition/hasil tes. | Belum dibuat. | Belum ada headphone/channel/environment checks, calibrated sound level, stimulus legal dalam Bahasa Indonesia, score/norm, safety limit, persistence. | Hanya tes berdasar protokol approved; hasil pass/refer indikatif dengan device/headphone conditions, provenance dan history. | Hak stimulus/terjemahan, kalibrasi akustik, reviewer audiologi dan studi lokal. Tidak klaim dB HL dari volume digital tanpa kalibrasi. |
| Kognitif | Tidak ditemukan instrument/test flow/hasil di aplikasi. Repo luar yang ditemukan merupakan aplikasi generik yang mengklaim banyak tes. | Belum dibuat. | Belum ada instrument/license, versi digital, Bahasa Indonesia, norma umur/pendidikan, retest policy, validasi psikometrik, distress flow, storage. | Hanya protokol yang terpilih dan licensed; administrasi/scoring terversi, validasi input, history/provenance, aksesibilitas dan rujukan jelas. | Psikolog/klinisi, izin pemegang instrumen, adaptasi dan norma lokal serta validasi digital. UI permainan bukan instrumen skrining. |

| Gap lintas fitur | Kondisi awal | Perbaikan yang diperlukan |
|---|---|---|
| Kontrak/persistence | `HeartRateResult` berdiri sendiri; screening history memakai model penyakit/kuesioner dan risk-level. | Entitas session/result berversi dan endpoint/tabel measurement tersendiri. Jangan menyamarkan nilai sensor sebagai `risk_level` kuesioner. |
| Akun keluarga | Profile/multi-account sudah ada, tetapi hasil BPM belum membawa profile pemilik. | Simpan owner dan profile aktif; RLS/otorisasi server, scoping read/delete, clear cache saat switch, tes isolasi antar profil. |
| Validitas input | Screening questionnaire dapat memiliki pertanyaan conditional; unresolved/incomplete harus ditangani hati-hati. | Untuk semua modality ada status `complete/invalid/retry`; data kosong/sinyal buruk tidak pernah berubah menjadi nilai normal/low-risk. |
| Katalog | Katalog module skrining ada untuk questionnaire dan review status; belum instrument registry. | Metadata hak, populasi, versi protocol/algorithm, reviewer, platform support, calibration requirements, status draft/approved/retired. Hanya approved dapat dimulai. |
| Riwayat & data rights | Screening history ada, BPM belum persisten; multi-account punya cache/session handling yang masih perlu dipakai. | Pagination, filter jenis/profile, local timezone, detail provenance, ekspor/delete cascade, offline sync idempotent, cache isolation. |
| Chat/SOAP | Konteks questionnaire → chat/SOAP tersedia pada fondasi lokal. | Adapter hanya mengirim nilai valid + source, quality, waktu, protocol; AI memberi penjelasan bersumber saja. SOAP menyebut consumer screening measurement, bukan vital sign klinisi terverifikasi. |
| Web/mobile parity | Web mengunci kamera PPG, Flutter mengukur. | Paritas untuk katalog/panduan/histori/detail/export; akuisisi dibatasi ke device/platform yang kompatibel. Tidak semua platform harus memiliki sensor-identik. |
| Privasi | Tidak ada measurement-specific retention/consent lintas-modalitas. | Consent purpose-bound; raw frame/audio/waveform tidak disimpan default; minimal summary, retention jelas, cascading deletion, no raw upload to RAG. |

**Prioritas yang bisa dieksekusi sekarang:** hardening BPM dan histori, lalu kerangka measurement typed yang mendukung visual acuity/astigmatism/tremor. Pendengaran, color vision, dan kognitif boleh disiapkan sebagai katalog `planned/blocked`, tetapi tidak boleh diaktifkan untuk pengguna sampai lisensi, reviewer, dan validasi yang sesuai tersedia.

## 5. Prinsip klinis dan produk yang perlu diputuskan terlebih dahulu

1. **Definisikan intended use tiap tes.** Apakah skrining mandiri/edukasi, triase awal, atau pemeriksaan dalam supervisi tenaga kesehatan. Jangan menyebut diagnosis atau menggantikan pemeriksaan profesional.
2. **Tentukan populasi, usia, bahasa, konteks, dan pengecualian.** Ambang pada populasi dewasa sehat tidak otomatis berlaku untuk anak, atlet, orang hamil, pengguna obat, atau orang dengan kondisi tertentu.
3. **Gunakan instrumen/stimulus dengan hak yang jelas.** Simpan pemilik hak, lisensi, versi dan bukti izin pada registry. MIT atas source bukan izin memakai ulang materi berhak cipta.
4. **Pisahkan validitas akuisisi dari interpretasi.** UI harus dapat menyatakan gagal/ulang/hasil tidak dapat dinilai tanpa mengarang status “normal”.
5. **Simpan versi protokol, model/algoritma, parameter, timestamp, perangkat, metode dan kalibrasi** bersama hasil agar riwayat bisa ditafsirkan dan diaudit.
6. **Jangan biarkan AI menghasilkan angka atau kategori klinis.** Skor, threshold, kategori skrining, dan red flag datang dari aturan terversi yang direview; AI hanya menjelaskan dengan sumber dan menyarankan tindak lanjut yang disetujui.
7. **Perlakukan hasil sebagai data kesehatan sensitif.** Minimalisasi data, enkripsi sesuai infrastruktur, RLS per pemilik data/profil keluarga, consent yang granular, ekspor/hapus yang konsisten, retensi yang jelas.
8. **Pakai kata-kata hasil yang tidak berlebihan.** “Sinyal tidak memadai”, “hasil indikatif”, “ulang di fasilitas kesehatan” lebih akurat daripada label penyakit berdasarkan tes ponsel.
9. **Aksesibilitas dan safety.** Instruksi Bahasa Indonesia yang sederhana, keyboard/screen-reader, kontras, ukuran teks, jeda, tombol hentikan, peringatan nyeri/pusing, pilihan tidak menyimpan.
10. **Paritas lintas platform mengikuti kemampuan perangkat.** Riwayat dan tampilan hasil dapat sinkron, tetapi sensor kamera/flash, sensor gerak dan reproduksi audio hanya ditawarkan saat dukungan dan kalibrasi memungkinkan.

## 6. Arsitektur target

### 6.1 Batas bounded context

Pertahankan `screening` untuk modul pertanyaan risiko/keluhan yang ada. Tambahkan bounded context baru, misalnya `health_measurements` atau `instrument_screening`, untuk tes berinstrumen. Nama final mengikuti konvensi repository saat implementasi.

Lapisan yang disarankan:

1. **Registry katalog/protokol**: `instrument_id`, versi protokol, modalitas, populasi/umur, instruksi, hak/izin stimulus, intended use, status review, versi algoritma/threshold, dan platform yang didukung. Perubahan threshold melalui review dan versioning; jangan mengganti interpretasi historis diam-diam lewat remote config.
2. **Klien acquisition**: kamera/flash, accelerometer/gyroscope, audio, atau input visual. Menerbitkan sample dengan timestamp monotonic dan status permission/device capability.
3. **Validator kualitas**: kelengkapan, sampling interval, saturasi/clipping, gerakan, pencahayaan, jarak/kalibrasi, headphone/noise bila sesuai. Output valid/retry/rejected dengan alasan yang bisa ditampilkan.
4. **Processor deterministik**: pure function berversi, parameter eksplisit, unit teruji, input fixture, output bertipe. Tidak menanam threshold dari teks AI.
5. **Interpreter aturan**: membentuk kesimpulan hanya bila protokol, populasi, kelengkapan, kualitas, kalibrasi, dan consent sesuai.
6. **Repository/history**: lokal/offline queue + backend persisten saat login; retry idempotent; akses per owner/profile; hapus dan ekspor.
7. **Clinical journey adapter**: memberi ringkasan measurement ke chat/SOAP dengan `source`, `measured_at`, `quality`, `protocol_version`, `interpretation_status`, dan disclaimer. Pisahkan dari `screeningContext` kuesioner yang telah ada.
8. **RAG explanation**: hanya menjelaskan hasil/edukasi dengan sumber rujukan yang dapat ditampilkan. Red flag darurat mengikuti aturan deterministic dan safety copy yang ditinjau klinis.

### 6.2 Kontrak data konseptual

Satu catatan hasil setidaknya memuat:

```text
id, owner_user_id, patient_profile_id, instrument_id, protocol_version,
algorithm_version, measured_at_utc, source_type, device/platform metadata,
calibration metadata, quality_status, quality_metrics,
measurement_summary, deterministic_result, interpretation_status,
evidence/protocol references, consent/version, created_at, sync_status
```

Raw waveform, frame kamera, audio, dan sensor berfrekuensi tinggi jangan disimpan default. Jika keperluan evaluasi/riset benar-benar meminta data mentah, lakukan consent terpisah, tujuan dan retensi eksplisit, minimisasi, kontrol akses, serta mekanisme hapus. Untuk penggunaan klinis biasa, persist summary dan sinyal mutu yang cukup untuk menjelaskan keterbatasan.

### 6.3 API dan database

Jangan memaksakan hasil ke kolom/endpoint questionnaire `screening/history` tanpa discriminator bertipe. Rekomendasi awal:

- katalog terversi yang hanya mengekspos protokol approved untuk pasien;
- endpoint simpan hasil idempotent per ID klien, riwayat dengan filter `instrument_id` dan `patient_profile_id`, detail, hapus, ekspor;
- kebijakan RLS yang menegakkan pemilik/profil keluarga di DB, bukan sekadar filter UI;
- schema hasil typed atau tabel header `measurement_sessions` plus tabel/JSON payload per modality dengan constraint schema version;
- migration additive/backward compatible dan audit migrasi sebelum menghubungkan klien.

Detail URL/schema perlu disesuaikan setelah inspeksi skema Supabase/migration aktif dan API existing pada tahap implementasi. Hindari menyimpan gambar plate, wajah, fingerprint, atau raw audio di tabel biasa.

## 7. Rencana tiap modalitas

### 7.1 BPM dengan kamera/flash PPG

**Target tahap pertama:** mengukur denyut nadi perifer saat diam sebagai informasi wellness/skrining terbatas; bukan ECG, aritmia detection, atau diagnosis.

- Audit callback `heart_bpm`: frekuensi sample aktual, kebijakan torch, kamera tertutup, pause/resume, permission, lifecycle, panas, device orientation, torch throttling dan frame drop.
- Bandingkan output dengan referensi pulse oximeter tervalidasi dan idealnya ECG/alat klinis pada peserta dan model ponsel yang disetujui; simpan analisis error/bias dan kegagalan, bukan hanya hasil sukses.
- Tinjau ulang hard boundary 60–100 kategori. Usia, kondisi, keadaan istirahat, obat dan konteks membuat interpretasi “normal/takikardia/bradikardia” tidak cocok sebagai keputusan universal. Tampilkan BPM plus konteks dan rujukan; kategori klinis hanya setelah protokol disetujui.
- Tetapkan syarat minimum sample count, interval, robust beat consistency, signal quality index, range fisiologis, dan aturan retry dari bukti/protokol; kalibrasikan terhadap device matrix. “confidence” teknis jangan tampil seolah probability benar.
- Manual entry harus menjadi tipe sumber terpisah, tidak dicampur dengan pengukuran kamera, dan jelas meminta sumber (misalnya oximeter) bila diperlukan.
- Buat storage/history, retensi, ekspor, delete dan journey context. Jangan persistenkan waveform kecuali opsi terpisah untuk QA dengan consent.
- Web tetap menampilkan hasil synced/panduan; camera PPG di web hanya dipertimbangkan sebagai proyek terpisah setelah browser/device capability dan usability diuji.

### 7.2 Ketajaman penglihatan

Pilih **Tumbling E** untuk orientasi bahasa-independen; pertimbangkan logMAR progresif dan protokol per mata, jarak, koreksi kacamata/lensa kontak, pencahayaan dan ukuran layar. Kalibrasikan tampilan menggunakan panjang fisik referensi atau prosedur yang punya bukti; jangan mengklaim ukuran “20/20” hanya dari CSS pixel. Validasi posisi, viewing distance dan brightness. Hasil ponsel harus disebut indikatif; gagal kalibrasi berarti tes tidak dilanjutkan.

### 7.3 Astigmatisme

Astigmatic dial dapat mengumpulkan laporan garis mana terlihat lebih gelap/tegas per mata. Jaga ukuran dan jarak stimulus, instruksi, kacamata, brightness, serta posisi. Output hanya “persepsi garis berbeda; pemeriksaan refraksi dianjurkan” sesuai aturan klinis yang disetujui. Jangan menghitung diopter, sumbu silinder, atau diagnosis dari dial mandiri.

### 7.4 Buta warna

Ishihara adalah stimulus terstruktur yang tidak boleh diambil dari repositori tanpa bukti lisensi eksplisit. Jangan mengganti plate autentik dengan gambar procedural/random lalu melabeli tes Ishihara. Bila belum memperoleh izin stimulus dan protokol, tunda fitur klinis; opsi edukasi tanpa scoring pun harus diberi label jelas. Validasi warna perangkat dan kondisi display adalah blocker utama.

### 7.5 Tremor tangan

Sampling accelerometer/gyroscope memakai timestamp monotonic dan frame koordinat yang konsisten. Protokol menentukan posisi tubuh/tangan, durasi, tangan dominan, kondisi istirahat/postur/aksi, perangkat dipegang/ditaruh, dan ulangan. Pipeline: detrend/gravity handling yang sesuai orientasi → cek missing/jitter → segmentasi → band-limited filter tervalidasi → RMS/SD/amplitudo, dominant frequency, spectral power dan kualitas. FFT seperti `fftea` hanya primitive matematis, bukan algoritma interpretasi medis. Jangan menjuluki essential tremor/Parkinson; tampilkan metrik eksploratif dan saran pemeriksaan profesional.

### 7.6 Pendengaran

Jangan mengklaim dB HL pada smartphone + headphone yang tidak dikalibrasi. Tes digits-in-noise memerlukan materi audio/language yang valid, headphone kanan-kiri, level playback, noise stimulus yang konsisten, lingkungan sunyi dan validasi populasi/bahasa. WHO `hearWHO` memakai DIN, tetapi dukungan bahasa resmi yang ditemukan belum mencakup Bahasa Indonesia; menerjemahkan sendiri mengubah validitas. WHOears menunjukkan jalur tone-screening dalam setting penyedia kesehatan dengan headphone standar, bukan bukti bahwa tes rumahan tanpa kalibrasi setara.

Tahap aman: pilot supervised atau edukasi dengan rujukan resmi; hanya luncurkan versi Indonesia setelah hak stimulus/terjemahan, kalibrasi perangkat/headphone, protocol review dan studi validasi. Hindari rekaman mikrofon bila cukup dengan tombol jawaban; itu mengurangi data sensitif.

### 7.7 Kognitif

Mulai dari pemilihan instrumen dan intended use bersama profesional, bukan dari gamifikasi. Pastikan hak, terjemahan/adaptasi Indonesia, norma umur/pendidikan, device effects, efek belajar, aksesibilitas, dan prosedur jika hasil mengkhawatirkan. Mini-Cog atau instrumen lain tidak boleh dipindahkan ke layar digital hanya karena versi kertasnya dikenal. Tes berhak cipta memerlukan izin; copy/repo “mirip” bukan pengganti instrumen tervalidasi. Hasil screening tidak mendiagnosis demensia/ADHD atau kondisi lain.

## 8. Audit referensi eksternal

| Referensi | Temuan audit | Rekomendasi |
|---|---|---|
| [OpenSnellen](https://github.com/jsansao/open_snellen) | Memuat contoh Tumbling E, kalibrasi layar, astigmatic dial dan Ishihara menurut README; repository sangat kecil (3 commits/1 star saat diperiksa) dan root tidak menampilkan LICENSE yang jelas. | Referensi workflow/UX saja; jangan menyalin code/aset sebelum lisensi diklarifikasi dan stimulus/algoritma direview. Klaim “clinical-grade” repo bukan validasi independen. |
| [AChart](https://github.com/archau-51/achart) | Contoh tes browser/tablet visual, kalibrasi fisik, Snellen/logMAR/Tumbling E/Ishihara/dial; status lisensi aset perlu dipastikan. | Referensi interaksi saja; jangan distribusikan plates/stimuli tanpa izin. |
| [EyeQ](https://github.com/recepkizilarslan/EyeQ) | MIT untuk code yang dilisensikan; README menyatakan bukan diagnosis medis dan menyebut plate Ishihara-like sebagai approximation/procedural, bukan plate autentik tervalidasi. | Bisa menjadi inspirasi UI edukasi; jangan memakai procedural plates untuk menyatakan hasil klinis. Periksa semua file dan atribusi sebelum adopsi code. |
| [`heart_bpm`](https://pub.dev/packages/heart_bpm) | Package Flutter yang telah dipakai lokal untuk nilai PPG/camera; perlu audit raw callback, lifecycle dan device behavior. Dokumen paket juga menyebut permission microphone, yang harus diverifikasi kebutuhan/implementasinya agar aplikasi tidak meminta izin yang tidak dibutuhkan. | Pertahankan sementara untuk evaluasi; ukur input dan error pada hardware sebelum memutuskan fork/ganti. MIT source tidak bermakna algoritma medis telah divalidasi. |
| [`flutter_ppg`](https://pub.dev/packages/flutter_ppg) | Package kecil dengan klaim raw red-channel/RR/SQI dan real-device use; pemeliharaan dan bukti klaim klinis terbatas. | Bandingkan sebagai prototipe teknis; jangan ganti dependensi tanpa benchmark fixture dan device study. |
| [`sensors_plus`](https://pub.dev/packages/sensors_plus) | Package komunitas umum untuk accelerometer/gyroscope; requirement toolchain dan platform perlu dicocokkan. | Kandidat untuk tremor capture; pin versi setelah build matrix, rate sampling dan lifecycle dipastikan. |
| [`fftea`](https://pub.dev/packages/fftea) | Paket Dart FFT/STFT utility (versi halaman saat audit 1.5.0+1). FFT hanya komponen pemrosesan. | Opsional; boleh gunakan setelah benchmark/test deterministic. Tidak memvalidasi cutoff tremor klinis. |
| [NeuroKit2](https://github.com/neuropsychology/NeuroKit) | Toolkit Python ilmiah untuk analisis sinyal fisiologis; terlalu luas untuk dimasukkan ke aplikasi Flutter. | Referensi/benchmark offline dengan dataset izin jelas, bukan upload PII/sensor ke service dan bukan bukti validasi algoritma lokal. |
| [HeartPy](https://github.com/paulvangentcom/heartrate_analysis_python) | Python HR analysis reference berlisensi MIT; dapat membantu evaluasi offline PPG/HRV, tetapi bukan dependensi mobile dan kompatibilitas/bukti harus ditinjau. | Benchmark algoritma dari dataset yang berizin dan protokol terdokumentasi. |
| [`just_audio`](https://pub.dev/packages/just_audio) / [`audioplayers`](https://pub.dev/packages/audioplayers) | Playback cross-platform; tidak mengkalibrasi headphone, SPL, atau dB HL. | Gunakan hanya bila playback terkontrol diperlukan dan instrumen/level bisa dipertanggungjawabkan. |
| [WHO hearWHO](https://www.who.int/activities/screening-for-hearing-loss) | Jalur DIN yang terstruktur; bahasa yang ditemukan pada dokumentasi resmi tidak menyertakan Indonesia. | Jangan sekadar menerjemahkan dan mengklaim sensitivitas/specificity yang sama; evaluasi bahasa/materi lokal dan lisensi. |
| [WHOears](https://www.who.int/teams/noncommunicable-diseases/sensory-functions-disability-and-rehabilitation/ear-and-hearing-care/whoears) | WHO menjelaskan skrining nada dengan perangkat/headphone standar, lingkungan tenang dan tenaga terlatih pada konteks layanan. | Rujukan pilot penyedia; tidak menjustifikasi home test tidak terkalibrasi. |
| [Mini-Cog permissions](https://mini-cog.com/mini-cog-instrument/mini-cog-instrument-scoring-and-data/) | Hak pakai/distribusi memiliki syarat; penggunaan komersial memerlukan izin tertulis. | Jangan digitalisasi atau distribusi tanpa konfirmasi hak, bahasa dan adaptasi. |
| [cbrain-sciences](https://github.com/1ps0/cbrain-sciences) | MIT repo kecil yang mengklaim banyak task/kuesioner/cutoff dan meniru kategori produk komersial; lisensi repo tidak membuktikan validitas, izin instrumen, terjemahan, atau norma. | Audit contoh implementasi saja; jangan ambil test items/cutoff/norma untuk keputusan klinis. |
| [TMT/ACI resource](https://www.aci.health.nsw.gov.au/networks/brain-injury-rehabilitation/clinical/assessment-and-treatment/assessment/trail-making-test) | TMT adalah instrumen performa dengan administrasi/norma; keluarga tes dan versi tidak otomatis bebas hak. | Identifikasi pemilik/versi izin tepat, norma dan validasi digital sebelum memilih. |

## 9. Data, privasi, dan integrasi chat/SOAP

- Riwayat harus punya filter account/profile aktif, bukan hanya user login, karena HEALTY memiliki dukungan multi-akun keluarga. RLS juga harus mengikat `patient_profile_id` ke pemilik yang sah.
- Hasil tidak valid/rejected bisa dicatat sebagai status sesi bila bermanfaat untuk troubleshooting, tetapi jangan masukkan ke statistik hasil atau chat sebagai nilai.
- Ekspor JSON harus menyertakan sumber, waktu, unit, versi, kualitas, disclaimer dan interpretasi; bedakan manual dari sensor.
- Hapus data harus menghapus catatan pengukuran dan turunannya menurut kebijakan retensi, serta menangani antrean offline dan cache lokal.
- Chat menerima ringkasan eksplisit seperti “BPM 78, kamera PPG, kualitas teknis cukup, waktu X, protokol Y”; jangan mengirim waveform mentah secara default. Instruksi prompt menegaskan ini data dari perangkat, bukan diagnosis.
- SOAP memetakan hasil ke Objective sebagai “reported/consumer-device screening measurement” atau provenance yang sesuai; jangan otomatis menulisnya sebagai vital sign terverifikasi klinisi. Tenaga kesehatan dapat mengoreksi/menandai validasi sesuai workflow yang ada.
- LLM tidak membaca catatan keluarga lain. Hapus/ganti akun harus membersihkan cache state/cached user ID serta membatasi histori.

## 10. UX lintas platform

Alur seragam untuk setiap tes: **deskripsi + apa yang tidak bisa diketahui → prasyarat/safety → cek izin/perangkat/kalibrasi → latihan opsional → akuisisi bertahap dengan status yang jelas → validasi kualitas → hasil atau alasan retry → tindak lanjut → simpan/ekspor → riwayat/detail provenance**.

Web dan Flutter berbagi identitas tes, protokol, copy, status, schema hasil dan riwayat. Flutter menjalankan sensor yang benar-benar didukung. Web memperlihatkan instruksi, tes yang dapat dilakukan secara valid di browser, hasil sinkron, atau arahan “lanjutkan di perangkat Android”; tampilkan unavailable state dengan alasan. Hindari tombol aktif yang hanya berakhir pada placeholder/demo.

Riwayat mengurutkan waktu lokal dengan zona yang jelas, menampilkan tipe tes, ringkasan, status kualitas, sumber/metode, profil pasien dan versi protokol. Detail menjelaskan keterbatasan, nilai input/manual, dan tindak lanjut. Jangan memberi tren perbandingan lintas versi seolah hasil sebanding jika protokol/device berubah.

## 11. Rencana kerja dan estimasi

Asumsi: satu engineer Flutter, satu Web/backend, reviewer klinis tersedia berkala. Angka adalah estimasi rekayasa kasar, belum termasuk pengadaan lisensi, rekrutmen peserta, IRB/etik, dan follow-up validasi.

| Fase | Deliverable | Estimasi engineering | Gate keluar |
|---|---|---:|---|
| 0. Tata kelola & baseline | Intended use; stakeholder klinis; instrument inventory/rights; schema & threat/privacy review; baseline tests/build; keputusan online/offline dan supported devices | 1–2 minggu | Owner klinis, scope dan instrumen tertulis; skema disepakati |
| 1. BPM hardening | Uji acquisition perangkat, quality policy, copy/non-diagnostic, manual-vs-PPG types, result repository/history, account/profile scope, web synced presentation | 2–4 minggu | Golden tests + device pilot; persistence/auth/delete bekerja |
| 2. Shared measurement foundation + visual acuity | Registry/protocol versioning, typed result, quality status, history/detail; Tumbling E calibration/interview untuk satu mata, protokol dan versioned scoring | 3–6 minggu | UI scaling/calibration/usability dan review protokol lulus |
| 3. Astigmatism indicative | Dial, per-eye response, output indikatif dan riwayat | 2–4 minggu | UX/usability/reviewer menyetujui copy dan interpretation |
| 4. Tremor exploratory | Sensor capture, signal quality, metrics, no diagnostic label | 3–6 minggu | Sampling/device validation dan expert review; status exploratory tegas |
| 5. Hearing pilot | Pilih authorized Indonesian DIN/tone protocol, headphone/device calibration, supervised pilot, playback/answer capture | 6–12+ minggu | Validasi bahasa/perangkat/level sebelum public release |
| 6. Color vision | Lisensi stimulus autentik, display constraints, scoring protocol, validation | 4–8 minggu engineering setelah hak tersedia | Written rights + clinical protocol + display validation |
| 7. Cognitive | Instrumen, rights, adaptation/norming, safety escalation, validated digital protocol | 6–12+ minggu engineering setelah governance | Rights dan independent validation; bukan sekadar lint UI |

Pendengaran/kognitif dapat butuh waktu lebih lama daripada engineering karena materi, hak, norma, etik/studi. Jangan jadikan seluruh fitur “release-ready” hanya karena semua UI telah selesai.

## 12. Daftar area file untuk implementasi nanti

Daftar ini indikatif; jalur pastinya ditentukan setelah implementasi membaca kelas/repository aktif lebih mendalam. Jalur measurement, BPM dan visual acuity sudah mulai berubah; modalitas lain belum diimplementasikan.

### Flutter

- `mobile/lib/domain/entities/` — protocol, measurement session/result, source dan quality contracts;
- `mobile/lib/domain/repositories/`, `usecases/`, `services/` — katalog, simpan/ambil riwayat, acquisition abstraction, DSP pure functions;
- `mobile/lib/data/repositories/`, `datasources/` — API, local offline persistence dan sync idempotent;
- `mobile/lib/presentation/state/healty_app_state.dart` atau state feature terisolasi — integrasi state tanpa menjadikan state global sumber data durable;
- screens/widgets untuk hub katalog, acquisition, hasil, history/detail dan safety/instructions;
- `mobile/lib/core/di/service_locator.dart`, endpoint config dan route navigation;
- unit/widget tests serta instrumented/manual device test harness.

### Web

- `web/src/domain/entities/`, `repositories/` dan `web/src/data/` — typed contract/repository;
- `web/src/app/app/...` dan `web/src/presentation/...` — katalog, platform capability, synced result/history/detail;
- Web tests untuk serialisasi, timezone, status unavailable dan ownership/profile filter.

### Backend dan database

- domain/application/api schemas/routers dan repository di `backend/app/` untuk registry dan measurement sessions;
- migrasi additive, RLS/policies, constraints/indexes dan fixture approved protocol;
- API integration tests untuk owner/profile authorization, idempotency, filtering, delete/export dan invalid protocol/version;
- jangan memasukkan service key atau rahasia ke source/fixture.

## 13. Rencana validasi

### Engineering

- **Unit DSP:** deterministic fixture sintetis untuk BPM/tremor, sampling irregular/dropout, clipping, flatline, noise, gerakan, BPM di luar fisiologis; properti unit, no-crash, rejection reason, timestamp monotonicity. Synthetic fixture memvalidasi kode, bukan performa klinis.
- **Questionnaire regression:** validasi scoring dan unanswered/conditional questions tidak menghasilkan low-risk false positive.
- **Contract/database:** serialisasi versi lama/baru, migration up/down policy, auth/RLS per user/profile, duplicate sync idempotency, timezone, delete/export.
- **Flutter UI:** izin kamera/sensor ditolak, hardware tidak ada, lifecycle background/foreground, retry, manual entry labeling, font scaling, semantics, save offline.
- **Web:** synced history, profile switching isolation, unavailable modality display, accessibility, no false affordances.
- **Build matrix:** Android min/target API dan OS/model yang ditetapkan; Play permission behavior; web browser support. Tambah dependency hanya setelah CI kompatibel.

### Clinical/usability validation

1. Tinjauan protokol dan hasil oleh ahli tiap domain; catat reviewer/date/version.
2. Bench test dengan perangkat rujukan yang terdokumentasi dan kondisi terkendali.
3. Pilot usability dahulu: instruksi, completion/retry, salah posisi, exclusion dan accessibility.
4. Studi agreement/diagnostic accuracy sesuai intended use dan desain statistik yang ditetapkan klinisi/statistikawan; laporan false positive/negative, subgroup, confidence interval, missingness, device-specific bias.
5. Untuk setiap update stimulus/threshold/algorithm/model: change control dan regression/re-validation yang proporsional. Jangan menyamakan passing automated tests dengan clinical validity.

## 14. Risiko dan mitigasi

| Risiko | Dampak | Mitigasi/gate |
|---|---|---|
| Hasil dipahami sebagai diagnosis | Terapi tertunda/kecemasan | Copy, intended use, clinician review, safety route dan no unsupported disease label |
| Instrumen/plate tanpa lisensi | Pelanggaran hak, validitas tidak diketahui | Rights register, approval sebelum assets/code masuk |
| Kualitas display/audio/device bervariasi | Bias dan false reassurance | Calibration, supported-device matrix, reject state, label indikatif |
| Data akun keluarga bercampur | Pelanggaran privasi berat | Owner/profile RLS, tests, clear caches/state on switch, explicit selected profile |
| LLM mengarang kesimpulan | Saran kesehatan salah | Hanya deterministic summary/threshold; cited RAG explanatory only; red flag rules |
| Simpan raw sensor berlebih | Privasi/retensi/breach | Raw data local ephemeral; consent terpisah jika memang perlu; TTL/delete |
| Protokol remote berubah diam-diam | Hasil historis tak dapat ditafsirkan | immutable version, approved status, signed/reviewed release, retain old definition |
| Menganggap UI semua platform = kemampuan sama | Tombol gagal/hasil menyesatkan | capability gate; parity data/history, measured acquisition hanya di platform valid |

## 15. Hal yang perlu disepakati sebelum fase implementasi

Rekomendasi default untuk bergerak: rilis awal sebagai skrining/edukasi yang tidak mendiagnosis, peserta dewasa, Bahasa Indonesia, Android untuk sensor, web untuk katalog/hasil/riwayat, hanya modul yang punya protokol dan rights approved. Sebelum modul non-BPM masuk implementasi, tentukan:

1. Apakah aplikasi untuk edukasi konsumen atau dipakai dalam workflow klinisi?
2. Model Android minimum dan headphone/perangkat yang akan didukung?
3. Siapa reviewer klinis domain mata, jantung, gerak, pendengaran dan kognitif?
4. Apakah ada lisensi/kemitraan instrumen/plate yang sudah dimiliki?
5. Berapa lama dan di mana measurement summary/raw data disimpan, dan bagaimana consent pasien keluarga diberikan?

Fase engineering dapat dimulai setelah dokumen intended use dan instrumen yang dipilih disepakati. BPM dapat dimulai dari audit teknis dan persistensi, tetapi interpretasi klinisnya tetap menunggu review/validasi.

## Sumber utama

- OpenSnellen, repositori dan README: https://github.com/jsansao/open_snellen
- AChart: https://github.com/archau-51/achart
- EyeQ: https://github.com/recepkizilarslan/EyeQ
- `heart_bpm`: https://pub.dev/packages/heart_bpm
- `flutter_ppg`: https://pub.dev/packages/flutter_ppg
- `sensors_plus`: https://pub.dev/packages/sensors_plus
- `fftea`: https://pub.dev/packages/fftea
- NeuroKit2: https://github.com/neuropsychology/NeuroKit
- HeartPy: https://github.com/paulvangentcom/heartrate_analysis_python
- `just_audio`: https://pub.dev/packages/just_audio
- WHO hearing screening/hearWHO: https://www.who.int/activities/screening-for-hearing-loss
- WHOears: https://www.who.int/teams/noncommunicable-diseases/sensory-functions-disability-and-rehabilitation/ear-and-hearing-care/whoears
- Mini-Cog permissions/instrument: https://mini-cog.com/mini-cog-instrument/mini-cog-instrument-scoring-and-data/
- ACI Trail Making Test resource: https://www.aci.health.nsw.gov.au/networks/brain-injury-rehabilitation/clinical/assessment-and-treatment/assessment/trail-making-test
- cbrain-sciences: https://github.com/1ps0/cbrain-sciences
