# Panduan Bahasa Pasien BantuSehat

Panduan ini adalah acuan tunggal untuk semua teks yang dibaca **pasien** di web, aplikasi Flutter, landing page, dan pesan dari backend (galat, notifikasi, Telegram, isi wawancara). Halaman dokter dan admin tetap memakai istilah medis baku.

Tujuannya: pasien paham dalam sekali baca, merasa tenang, dan tetap mendapat informasi yang akurat.

---

## 1. Nada

| Lakukan | Hindari |
|---|---|
| Hangat, tenang, sopan | Kaku, birokratis, dingin |
| Jelas dan langsung | Berbelit, penuh singkatan |
| Menjelaskan "apa artinya bagi Anda" | Hanya menyebut istilah atau angka |
| Mendorong langkah berikutnya | Menggurui atau menakut-nakuti |
| Tegas untuk keadaan darurat | Melunakkan pesan bahaya |

## 2. Aturan kalimat

1. **Sapaan "Anda"** dengan huruf A kapital, termasuk di landing page. Hindari "kamu", "kalian", "pengguna", "user".
2. **Kalimat pendek**: satu gagasan per kalimat, idealnya di bawah 20 kata.
3. **Kata kerja aktif**: "Ukur tekanan darah Anda", bukan "Tekanan darah dapat diukur".
4. **Kata sehari-hari**: "periksa" bukan "lakukan pemeriksaan", "hasil" bukan "luaran", "gunakan" bukan "utilisasi".
5. **Tombol** memakai kata kerja yang jelas: "Mulai tes", "Simpan", "Lihat hasil", "Cari puskesmas terdekat".
6. **Angka dan satuan tidak diubah** (mmHg, mg/dL, dB, kg/m²). Tambahkan arti di sampingnya bila perlu: "135/85 mmHg — sedikit di atas normal".
7. **Huruf kapital** hanya di awal kalimat dan nama diri. Judul memakai gaya kalimat ("Riwayat hasil tes"), kecuali nama fitur resmi (Deteksi Dini, Wawancara AI, Radar, SOS).

## 3. Pola istilah medis

Istilah medis **tetap ditampilkan kecil** supaya pasien mengenalinya saat berbicara dengan dokter. Tiga pola:

- **Dalam kurung**, untuk judul atau label pendek:
  `Telinga berdenging (tinnitus)`
- **Baris kedua kecil**, untuk pertanyaan wawancara (sudah ada sebagai `text_doctor_style`):
  `Istilah dokter: Apakah terdapat tanda dehidrasi seperti mukosa kering atau oliguria?`
- **Penjelasan singkat setelah tanda pisah**, untuk hasil:
  `HbA1c 6,1% — rata-rata gula darah 3 bulan terakhir sedikit tinggi.`

Jangan menumpuk lebih dari satu istilah dalam kurung pada satu kalimat.

## 4. Kalimat wajib (makna tidak boleh hilang)

| Situasi | Contoh kalimat baru |
|---|---|
| Bukan diagnosis | "Hasil ini perkiraan awal, bukan diagnosis dokter." |
| Darurat | "Segera ke IGD terdekat atau hubungi 119." (tetap tegas, tanpa basa-basi) |
| Tanda bahaya | "Ada tanda bahaya. Mohon segera periksakan diri ke dokter hari ini." |
| Batas alat | "Hasil bisa berbeda karena jarak, layar, atau earphone. Pastikan dengan pemeriksaan langsung." |
| Privasi | Kewajiban dan hak tetap sama; hanya kalimatnya yang disederhanakan. |

## 5. Glosarium

Kolom **Bahasa awam** dipakai sebagai teks utama. Kolom **Tampilan** menunjukkan bentuk akhirnya.

### Umum dan layanan
| Istilah | Bahasa awam | Tampilan |
|---|---|---|
| skrining | pemeriksaan awal / tes awal | "Tes awal" |
| triase | pemilahan tingkat darurat | "Seberapa mendesak (triase)" |
| red flag | tanda bahaya | "Tanda bahaya" |
| faskes | fasilitas kesehatan | "Puskesmas & rumah sakit" / "fasilitas kesehatan" |
| IGD | IGD (unit gawat darurat) | "IGD" (sudah umum) |
| anamnesis | riwayat keluhan | "Riwayat keluhan" |
| konsultasi | konsultasi | tetap |
| rujukan | rujukan | tetap; di daftar bukti pakai "Sumber" |
| diagnosis | diagnosis | tetap ("bukan diagnosis dokter") |
| indikatif | perkiraan awal | "Hasil perkiraan awal" |
| eksploratif | tes latihan / tes awal | "Tes awal (latihan)" |
| validasi / tervalidasi | sudah diuji | "sudah diuji pada penelitian" |
| kalibrasi | penyesuaian layar / suara | "Atur layar dulu (kalibrasi)" |
| ambang | batas | "batas normal" |
| prosedural | dibuat otomatis | "gambar dibuat otomatis" |
| handoff | dilanjutkan ke | "Lanjutkan ke Chat AI" |
| BPOM, izin edar | terdaftar resmi di BPOM | "Terdaftar di BPOM" |
| SOAP (sisi pasien) | catatan pemeriksaan | "Catatan pemeriksaan (SOAP)" |
| RAG | (jangan ditampilkan) | "Chat AI yang menyertakan sumber" |

### Penglihatan
| Istilah | Bahasa awam | Tampilan |
|---|---|---|
| ketajaman penglihatan | seberapa jelas Anda melihat | "Ketajaman penglihatan" (sudah umum) + penjelasan |
| logMAR | skala logMAR | hanya di detail: "skor logMAR 0,2 (makin kecil makin baik)" |
| Snellen | skala Snellen | "setara 6/9 (Snellen)" |
| staircase / adaptive | ukuran simbol menyesuaikan jawaban | "Ukuran huruf menyesuaikan jawaban Anda" |
| crowding | huruf berdempetan | "huruf berdempetan" |
| astigmatisme | silinder (astigmatisme) | "Mata silinder (astigmatisme)" |
| buta warna / protan, deutan, tritan | sulit membedakan merah / hijau / biru | "sulit membedakan merah (protan)" |
| sensitivitas kontras | melihat warna pudar | "Melihat gambar pudar (kontras)" |
| Amsler / grid pusat | garis kotak di tengah penglihatan | "Tes garis kotak (Amsler)" |
| duokrom | tes warna merah-hijau | "Tes merah-hijau (duokrom)" |

### Pendengaran
| Istilah | Bahasa awam | Tampilan |
|---|---|---|
| tinnitus | telinga berdenging | "Telinga berdenging (tinnitus)" |
| audiometri / pure tone | tes nada | "Tes mendengar nada" |
| DIN (digits in noise) | tes angka di tengah bising | "Tes angka di tengah bising" |
| dB HL | tingkat suara (dB) | "suara 30 dB" |
| THI | kuesioner dampak telinga berdenging (THI) | tetap dengan penjelasan |

### Kognitif dan motorik
| Istilah | Bahasa awam | Tampilan |
|---|---|---|
| kognitif | daya ingat dan berpikir | "Daya ingat & berpikir (kognitif)" |
| motorik | gerak tubuh | "Gerak tangan & tubuh (motorik)" |
| tremor | tangan gemetar | "Tangan gemetar (tremor)" |
| recall | mengingat kembali | "Ingat kembali" |
| waktu reaksi | kecepatan merespons | "Kecepatan respons" |

### Pengukuran tubuh
| Istilah | Bahasa awam | Tampilan |
|---|---|---|
| hipertensi | tekanan darah tinggi | "Tekanan darah tinggi (hipertensi)" |
| hipotensi | tekanan darah rendah | "Tekanan darah rendah" |
| sistolik / diastolik | angka atas / angka bawah | "angka atas (sistolik)" |
| glukosa | gula darah | "Gula darah" |
| GDP / GDS / 2JPP | gula darah puasa / sewaktu / 2 jam setelah makan | "Gula darah puasa" |
| HbA1c | rata-rata gula darah 3 bulan | "Rata-rata gula 3 bulan (HbA1c)" |
| hipoglikemia | gula darah terlalu rendah | "Gula darah terlalu rendah" |
| IMT / BMI | indeks berat badan (IMT) | "Indeks berat badan (IMT)" |
| lingkar pinggang | lingkar pinggang | tetap |
| denyut / BPM | detak jantung per menit | "72 detak per menit" |
| gerakan janin | gerakan bayi dalam kandungan | "Gerakan bayi" |

### Pemindai, obat, kepatuhan
| Istilah | Bahasa awam | Tampilan |
|---|---|---|
| lesi | bercak / benjolan di kulit | "Bercak kulit" |
| melanoma / karsinoma | (nama tetap, dengan penjelasan) | "Melanoma — jenis kanker kulit" |
| luka kronis / eksudat | luka lama / cairan luka | "Cairan dari luka" |
| OCR | membaca tulisan pada foto | "Membaca hasil lab dari foto" |
| adherence / kepatuhan | ketepatan minum obat | "Ketepatan minum obat" |
| dosis | dosis | tetap |

## 6. Yang tidak boleh diubah

- Nama fitur resmi, nama obat dan produk, nama instrumen pada judul sumber (misalnya judul jurnal), dan nama lembaga (BPOM, Kemenkes, WHO).
- Angka, batas, satuan, dan nilai skor.
- Kode program: identifier, rute/URL, nama field API, kunci JSON, `value`/`points`.
- Halaman dokter dan admin, catatan SOAP versi dokter, prompt narasi SOAP.

## 7. Daftar periksa sebelum commit

- [ ] Tidak ada istilah medis tanpa penjelasan di layar pasien.
- [ ] Semua sapaan memakai "Anda".
- [ ] Pesan darurat dan tanda bahaya tetap tegas.
- [ ] Kalimat "bukan diagnosis" masih ada di tempat yang sama.
- [ ] Teks yang sama di web dan Flutter identik (cek fixture paritas).
- [ ] aria-label ikut diperbarui bila teks tombol berubah.
