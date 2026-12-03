# BantuSehat — Metode Implementasi, Rujukan, dan Batas Validasi

Dokumen ini merangkum metode yang dipakai fitur deteksi dini mandiri BantuSehat serta sumber dan batas buktinya. Algoritma yang terinspirasi instrumen penelitian tidak otomatis memvalidasi implementasi aplikasi.

> **Prinsip Etis & Regulasi (Non-Diagnostik):**
> **Batas bukti:** Belum ada studi validasi klinis yang membandingkan implementasi BantuSehat dengan instrumen baku pada populasi rujukan. Sensitivitas, spesifisitas, dan akurasi klinis belum diketahui. Semua hasil adalah catatan respons/tugas edukatif, bukan diagnosis dan tidak dapat menyingkirkan penyakit.

---

## Ringkasan 4 Domain Deteksi Dini

| Domain | Instrumen & Protokol | Platform | `instrument_id` Backend |
|---|---|---|---|
| **1. Penglihatan** | Tumbling E / Landolt C Adaptive Staircase (logMAR + Snellen) | Android & Web | `visual_acuity` |
| | Tugas persepsi garis radial buatan | Android & Web | `astigmatism` |
| | Stimulus persepsi warna prosedural (bukan Ishihara/HRR) | Android & Web | `color_vision` |
| | Tugas persepsi kontras (bukan Pelli–Robson terkalibrasi) | Android & Web | `contrast_sensitivity` |
| | Grid dan tugas visual tambahan (bukan perimetri klinis) | Android & Web | `amsler_grid` |
| **2. Pendengaran & Tinnitus** | Tugas nada relatif perangkat (bukan audiometri dB HL) | Android & Web | `hearing_screening` |
| | DIN Bahasa Indonesia 12 triplet (belum tervalidasi) | Android & Web | `digits_in_noise` |
| | Tinnitus Fine Pitch Matching Logaritmik (250–12000 Hz + Cek Oktaf) & THI-25 Penuh | Android & Web | `tinnitus_screening` |
| **3. Kognitif** | Psychomotor Vigilance Task (PVT · 2 Latihan + 10 Trial, ISI 1,5–4,5 dtk) | Android & Web | `cognitive_screening` (`reaction`) |
| | Memori Tertunda 5 Kata (5 Set Acak + 3 Pengalih Hitung + Bebas & Rekognisi) | Android & Web | `cognitive_screening` (`recall`) |
| | Trail Making Test Part A Spasial 2D (15 Titik + Garis Jalur) | Android & Web | `cognitive_screening` (`trail_making`) |
| | Trail Making Test Part B Spasial 2D (16 Titik `1-A..8-H` + Rasio B/A) | Android & Web | `cognitive_screening` (`tmt_b`) |
| | Tes Stroop 24 Trial Seimbang (Netral/Kongruen/Inkongruen) | Android & Web | `cognitive_screening` (`stroop`) |
| | Digit Span WAIS (1 Angka/Detik, 2 Trial/Panjang, Stop 2/2 Gagal) | Android & Web | `cognitive_screening` (`digit_span`) |
| | Symbol-Digit Modalities Test (SDMT · 9 Simbol · 90 Detik · 3 Segmen 30s) | Android & Web | `cognitive_screening` (`sdmt`) |
| | Digital Clock Drawing (Kinematika Goresan + Rubrik Shulman 5-Poin) | Android & Web | `cognitive_screening` (`clock_drawing`) |
| **4. Motorik & Keseimbangan** | Spiral Archimedes v2 (Proyeksi Putaran Terdekat + 40 Hz Hann DFT 3–12 Hz + Kanan/Kiri) | Android & Web | `spiral_drawing` |
| | Dual-Pad Alternating Finger Tapping 10 Detik (5-Bin Kelelahan + Slope + Hesitasi) | Android & Web | `finger_tapping` |
| | Keseimbangan Statis Modified Romberg Posturografi 2D (Elips 95% + Statokinesigram) | Android (IMU) | `balance_romberg` |
| | Analisis Gerakan Tangan IMU (Countdown 3s + 3 Postur + Kanan/Kiri + Hann DFT 1–15 Hz) | Android (IMU) & Web History | `hand_tremor` |

---

## 1. Domain Penglihatan

### 1.1 Ketajaman Penglihatan Adaptif (Tumbling E & Landolt C)
- **Kalibrasi Layar Fisik (ISO/IEC 7810 ID-1):** Pengguna mencocokkan penggeser layar dengan kartu fisik standar (`85,60 mm`), menghasilkan faktor `pxPerMm` yang tersimpan lokal (`DisplayCalibrationStore`).
- **Geometri Optotipe (5 arcmin):** Pada jarak uji $D$ (default $40\text{ cm}$ untuk dekat / $100\text{ cm}$ untuk menengah), tinggi optotipe 5 menit busur untuk level $\text{logMAR}$ dihitung melalui:
  $$H_{\text{mm}}(\text{logMAR}) = D_{\text{mm}} \cdot \tan\!\left(\frac{5}{60}^\circ\right) \cdot 10^{\text{logMAR}}$$
- **Staircase Adaptif 1-Up 2-Down:** Tangga $0{,}1\text{ logMAR}$ dari $1{,}0$ ($6/60$) hingga $-0{,}1$ ($6/4{,}8$). Dua jawaban benar berturut-turut memperkecil optotipe $0{,}1\text{ logMAR}$; satu jawaban salah atau pilihan *"Buram/Tidak Jelas"* memperbesar $0{,}1\text{ logMAR}$. Ambang final adalah rata-rata 4 titik pembalikan (*reversal*) terakhir.
- **Crowding Bars:** Empat batang kontur opsional mengelilingi optotipe pada jarak 1 stroke-width untuk mengurangi efek *contour interaction*.
- **Batas validasi:** BantuSehat belum diuji berpasangan terhadap ETDRS/kartu standar. Validasi Peek Acuity tidak dapat dipindahkan ke aplikasi ini. Kemenkes memakai batas 6/12 dalam alur skrining komunitas; hasil logMAR aplikasi hanya perkiraan, bukan ekuivalen pemeriksaan baku.
- **Referensi konteks:** Kemenkes RI, KMK tentang Integrasi Pelayanan Kesehatan Primer (2023); Bastawrous A, et al. *Peek Acuity Validation Study* (2015); Ferris FL, et al. *ETDRS Visual Acuity Chart Standard* (1982).

### 1.2 Tugas Persepsi Kontras Buatan (bukan Pelli–Robson)
- **Pemetaan tampilan sRGB:** Level stimulus internal dikonversi ke nilai kanal sRGB. Ini transformasi sinyal digital, bukan ukuran luminansi atau kontras fisik:
  $$V_{\text{sRGB}} = \begin{cases} 12{,}92 \cdot L & L \le 0{,}0031308 \\ 1{,}055 \cdot L^{1/2{,}4} - 0{,}055 & L > 0{,}0031308 \end{cases}$$
- **Skoring:** Skor internal dari jawaban pada tingkat kontras digital. Koreksi transfer sRGB tidak mengukur luminansi fisik; layar tidak dikalibrasi fotometer.
- **Batas validasi:** Belum dibandingkan dengan chart baku; skor ini bukan nilai Pelli–Robson dan akurasi klinisnya tidak diketahui. Rujukan Pelli–Robson hanya konteks teori pengukuran kontras.

### 1.3 Tugas Persepsi Warna dan Penglihatan Tambahan
- **Persepsi warna:** Stimulus prosedural belum dibandingkan dengan Ishihara, HRR, atau anomaloskop. Kontrol benar hanya menguji pemahaman instruksi, bukan validitas atau reliabilitas klinis. Gamut, kecerahan, filter, dan profil warna layar dapat mengubah stimulus.
- **Grid, baca dekat, duokrom, dan deteksi stimulus:** Mencatat respons pilihan/penandaan pada layar. Bukan Amsler klinis terstandar, kartu Jaeger, pemeriksaan refraksi, atau perimetri. Hasil tidak dapat menyatakan fungsi makula, lapang pandang, atau penglihatan baca normal.

---

## 2. Domain Pendengaran & Tinnitus

> **Penting:** Semua pengujian audio menggunakan `calibrated: false` dan skala **dB relatif perangkat**, bukan dB HL audiometer klinis.

### 2.1 Nada Murni Modified Hughson-Westlake + Verifikasi Stereo L/R
- **Verifikasi Stereo Pra-Tes:** Memutar nada $1000\text{ Hz}$ eksklusif pada kanal kanan untuk mendeteksi earphone terbalik atau mode mono sebelum tes dimulai.
- **7 Level Logaritmik Tersinkronisasi Android & Web:** Amplitudo `[0.006, 0.012, 0.024, 0.048, 0.095, 0.190, 0.360]` ($\approx -36$ s.d. $0\text{ dB rel}$, langkah $6\text{ dB}$).
- **Algoritma Down-2 / Up-1 & Catch Trial Hening:** Diuji pada 7 frekuensi (`250, 500, 1000, 2000, 4000, 6000, 8000 Hz`) per telinga. Respons *"Terdengar"* menurunkan 2 langkah; *"Tidak Terdengar"* menaikkan 1 langkah; ambang dicatat pada 2 konfirmasi menanjak. Sekitar 20% stimulus adalah *silent catch trial* (amplitudo 0) untuk menghitung `false_positive_rate` dan derajat reliabilitas. Asimetri kanan/kiri $\ge 12\text{ dB rel}$ memicu peringatan konsultasi THT-KL.
- **Referensi:** ASHA (2005), *Guidelines for Manual Pure-Tone Threshold Audiometry*.

### 2.2 Digits-in-Noise (DIN) Bahasa Indonesia Adaptif
- **Protokol aplikasi:** 12 triplet angka Indonesia di atas derau adaptif buatan aplikasi. Implementasi ini berbeda dari hearWHO (23 triplet) dan belum memiliki norma Bahasa Indonesia atau validasi terhadap audiometri.
- **Adaptasi 1-Up 1-Down:** SNR relatif dimulai dari $+2\text{ dB rel}$ (rentang $+6$ hingga $-12\text{ dB rel}$, langkah $2\text{ dB}$). Triplet tepat menurunkan SNR $2\text{ dB}$; salah menaikkan $2\text{ dB}$.
- **SRT dan skor:** Nilai SNR dan skor 0–100 adalah skala internal aplikasi, bukan dB HL atau norma audiologi. Sensitivitas/spesifisitas yang dilaporkan untuk hearWHO tidak berlaku pada BantuSehat. Rujukan: Potgieter JM, Swanepoel DW, et al. (2016), *Int J Audiol*.

### 2.3 Tinnitus Pitch Matching Logaritmik & Kuesioner THI-25 Penuh
- **Pitch Matching Logaritmik + Cek Oktaf:** Slider logaritmik basis-2 (`250–12000 Hz`) dilengkapi tombol verifikasi `0.5×`, `1×`, dan `2×` pada telinga kanan, kiri, atau keduanya untuk mencegah *octave confusion*.
- **THI-25 Bahasa Indonesia:** Seluruh 25 butir (Ya = 4, Kadang = 2, Tidak = 0; total `0–100`) diuraikan ke 3 subskala (**Fungsional 0–44**, **Emosional 0–36**, **Katastropik 0–20**) dan 5 derajat keparahan (`0–16`, `18–36`, `38–56`, `58–76`, `78–100`).
- **Referensi:** Newman CW, Jacobson GP, Spitzer JB (1996); Bashiruddin J, et al. (FKUI-RSCM) — Validasi THI Indonesia.

---

## 3. Domain Kognitif (8 Tugas Non-Diagnostik)

Seluruh tugas kognitif menyertakan **konteks demografi opsional** (`age_bracket`, `education_level`) dalam `metadata` untuk membantu interpretasi klinisi:
1. **PVT Reaksi:** 2 latihan + 10 percobaan dengan *inter-stimulus interval* (ISI) acak $1{,}5\text{–}4{,}5\text{ detik}$. Mengukur Median RT, IQR ($Q_3 - Q_1$), *Lapse* ($\ge 500\text{ ms}$), dan *False Start*. (Dinges & Powell, 1985)
2. **Memori Tertunda 5 Kata:** 5 set kata acak (`recallWordSets`) + 3 soal pengalih aritmetika berurutan + skor terpisah **Ingatan Bebas** (*free recall*) dan **Rekognisi** (10 kata, menghitung *false alarm*).
3. **TMT-A (15 Titik) & TMT-B (16 Titik `1-A..8-H`) Spasial 2D:** Penempatan titik non-tumpang-tindih menggunakan *stratified jitter grid* dengan gambar garis jalur penghubung, jeda terlama (*max hesitation*), dan perhitungan otomatis **Rasio TMT-B/A** saat kedua bagian selesai. (Reitan, 1958)
4. **Stroop 24 Trial Seimbang:** 3 percobaan latihan + 24 percobaan acak seimbang (8 Netral `XXXX`, 8 Kongruen, 8 Inkongruen). Menghitung **Stroop Interference Cost** $= \text{Median}(\text{RT}_{\text{inkongruen}}) - \text{Median}(\text{RT}_{\text{kongruen}})$ tanpa nilai fallback palsu. (Golden, 1978)
5. **Digit Span WAIS:** Penyajian sekuensial 1 digit/detik, 2 percobaan per panjang digit (maju 3–9, mundur 2–8), aturan berhenti resmi (*discontinue*) saat gagal 2/2 pada panjang yang sama, dengan keypad layar tanpa loncatan keyboard. (Wechsler, 2008)
6. **SDMT 9-Simbol (90 Detik):** 9 simbol kontras tinggi, mode latihan 6 soal opsional, durasi baku 90 detik, serta grafik kelelahan 3 segmen (`0–30s`, `30–60s`, `60–90s`). (Smith, 1982)
7. **Digital Clock Drawing:** Kanvas menggambar jam pukul 11:10 dengan perekaman cap waktu setiap titik untuk menghitung **sirkularitas kontur**, **cakupan 4 kuadran**, **ink-time ratio**, dan **jeda terlama**, dipadukan checklist verifikasi **5 kriteria Rubrik Shulman**. (Shulman, 2000; Davis et al., MIT Digital CDT)

---

## 4. Domain Motorik & Keseimbangan

### 4.1 Spiral Archimedes v2 (Proyeksi Putaran Terdekat + FFT Tremor 3–12 Hz)
- Untuk setiap titik $(x_i, y_i)$ relatif terhadap pusat $(c_x, c_y)$, deviasi radial bertanda dihitung terhadap **putaran spiral terdekat** $k \in \{0,\dots,5\}$:
  $$e_i = \arg\min_{k} \left| r_i - \left(a + b(\theta_i + 2\pi k)\right) \right|$$
  Pendekatan ini meniadakan galat palsu akibat arah putaran atau sudut mulai pengguna.
- Deret $e(t)$ di-resample seragam pada $40\text{ Hz}$, dikalikan **jendela Hann** $w_n = 0{,}5\bigl(1 - \cos\frac{2\pi n}{N-1}\bigr)$, dan ditransformasi DFT untuk mendeteksi frekuensi tremor kinetik dominan ($3\text{–}12\text{ Hz}$) serta **CV kecepatan** dan **Asimetri Kanan/Kiri (%)**. (Pullman, 1998)

### 4.2 Dual-Pad Alternating Finger Tapping (10 Detik)
- Dua pad besar bergantian (`PAD KIRI` / `PAD KANAN`) per tangan selama 10 detik.
- Menghitung total ketukan, frekuensi ($\text{Hz}$), CV *inter-tap interval* (ITI), **kemiringan regresi linier 5-bin** (5 interval @ 2 detik untuk mengukur *sequence effect* / penurunan kecepatan), jumlah **hesitasi/freezing** ($\text{ITI} > 2 \times \text{Median}(\text{ITI})$ dan $\ge 350\text{ ms}$), serta asimetri kanan/kiri. (Goetz et al., MDS-UPDRS, 2008)

### 4.3 Modified Romberg Posturografi 2D (Android IMU)
- Aba-aba **hitung mundur audio + haptik** (3-2-1 dan nada selesai) untuk 15 detik Mata Terbuka dan 15 detik Mata Tertutup, merekam `UserAccelerometer` (sumbu ML & AP) + `Gyroscope`.
- Menghitung **ML RMS**, **AP RMS**, **Sway Path Length**, **Rasio Romberg**, dan **Luas Elips Kepercayaan 95%** bivariat:
  $$\text{Area}_{95} = \chi^2_{2,\,0.95}\cdot\pi\cdot\sqrt{\det(\Sigma)} \approx 5{,}991 \cdot \pi \cdot \sqrt{\sigma_{ML}^2\sigma_{AP}^2 - \text{Cov}(ML,AP)^2}$$
- Ditampilkan sebagai plot 2D **Statokinesigram** (Biru: Mata Terbuka vs Oranye: Mata Tertutup). (Prieto et al., 1996)

### 4.4 Analisis Gerakan Tangan IMU (`hand_tremor`)
- Mendukung pilihan sisi tangan (Kanan/Kiri), 3 postur (**Istirahat**, **Postural**, **Aksi/Kinetik**), dan **hitung mundur pra-rekam 3 detik** untuk meniadakan artefak sentuhan tombol.
- Sumbu dominan dianalisis menggunakan **Hann-windowed DFT (1–20 Hz)** dengan keluaran visualisasi **spektrum daya 1–15 Hz**, rasio daya pita $4\text{–}12\text{ Hz}$, RMS akselerasi ($\text{m/s}^2$), dan RMS giroskop ($\text{rad/s}$). (Deuschl et al., MDS Consensus, 1998; Barrantes et al., 2017)

---

## 5. Log Metabolik & Modul Wawancara Gelombang 1

### 5.1 Instrumen Log Deteksi Dini Baru (Web + Backend)
- **Log Tekanan Darah Rumahan (`blood_pressure_log`):** Ambang rumahan $\ge 135/85\text{ mmHg}$ (setara $\ge 140/90$ di klinik), krisis $\ge 180/120\text{ mmHg}$. (PERHI/INA-SH; ESC/ESH; ISH 2020)
- **Log Gula Darah & HbA1c (`glucose_log`):** GDP $\ge 126$, GDS/2j $\ge 200$, HbA1c $\ge 6{,}5\%$; hipoglikemia $<70\text{ mg/dL}$. (PERKENI 2021; ADA Standards of Care)
- **Antropometri Dewasa (`anthropometry`):** IMT Asia-Pasifik ($\ge 23{,}0$ berat berlebih, $\ge 25{,}0$ obesitas) dan lingkar perut risiko sentral ($\ge 90\text{ cm}$ laki-laki, $\ge 80\text{ cm}$ perempuan). (WHO WPRO; Kemenkes RI)

### 5.2 Modul Wawancara Baru (7 Modul `approved_clinical` — diverifikasi mandiri terhadap instrumen terbitan)
1. **SRQ-20 (`srq20`):** 20 butir WHO, titik potong Indonesia $\ge 6$, butir 17 jalur darurat 119. (WHO 1994; Kemenkes Riskesdas)
2. **PHQ-9 (`phq9`):** 9 butir + item fungsi, titik potong $\ge 10$ (sedang–berat), butir 9 jalur darurat. (Kroenke 2001; Manea 2012; validasi Indonesia)
3. **GAD-7 (`gad7`):** 7 butir, titik potong $\ge 10$. (Spitzer 2006; Plummer 2016; validasi Indonesia)
4. **Tanda Bahaya Kehamilan (`pregnancy_danger_signs`):** Berbasis Buku KIA Kemenkes & Permenkes 21/2021; 1 tanda bahaya langsung memicu darurat.
5. **Balita Sakit MTBS (`child_illness_imci`):** 7 Tanda Bahaya Umum MTBS Kemenkes & WHO IMCI; bayi $<2$ bulan otomatis risiko tinggi.
6. **Risiko Diabetes FINDRISC (`diabetes_risk_findrisc`):** 8 item FINDRISC + tanda ketoasidosis darurat. (Lindström 2003; PERKENI 2021; Posbindu PTM)
7. **Apnea Tidur STOP-Bang (`sleep_apnea_stopbang`):** 8 item STOP-Bang + pertanyaan keselamatan mengemudi. (Chung 2008/2016; Nagappa 2015; PDPI)
