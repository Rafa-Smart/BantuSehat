part of 'screening_evidence.dart';

const _pulse = ScreeningEvidence(
  title: 'Denyut nadi lewat kamera (PPG)',
  rationale: 'Saat jantung berdenyut, jumlah darah di ujung jari berubah sedikit. Dengan bantuan lampu flash, kamera menangkap perubahan terang-gelap itu.',
  data: 'Tingkat terang gambar kamera, waktu, jarak antar-denyut, perkiraan denyut per menit (BPM), dan mutu sinyal. Gambar hanya diproses untuk membaca tingkat terang.',
  limitations: 'Gerakan, posisi jari, lampu flash, dan jenis kamera memengaruhi hasil. Ini hanya perkiraan nadi, bukan rekam jantung (EKG), bukan alat untuk mendeteksi irama jantung tidak teratur (aritmia), dan bukan pengukur oksigen.',
  sources: [
    ScreeningSource(
      'PPG dengan kamera ponsel, 2010',
      'https://pubmed.ncbi.nlm.nih.gov/20815022/',
      'Menunjukkan bahwa variasi intensitas dari kamera ponsel dapat dipakai untuk mengambil sinyal PPG dengan konfigurasi penelitian.',
    ),
    ScreeningSource(
      'Validasi prospektif algoritme kamera, 2022',
      'https://pubmed.ncbi.nlm.nih.gov/35603304/',
      'Membandingkan algoritme ponsel yang diteliti dengan pengukuran pembanding. Hasil berlaku untuk perangkat dan algoritme yang diuji.',
    ),
  ],
);

const _bloodPressure = ScreeningEvidence(
  title: 'Catatan tekanan darah di rumah',
  rationale: 'Mengukur berulang kali dengan tensimeter membantu melihat pola yang tidak terlihat dari satu kali ukur.',
  data: 'Angka atas (sistolik), angka bawah (diastolik), nadi bila diisi, dan waktu pengukuran.',
  limitations: 'Aplikasi hanya mencatat angka dari tensimeter Anda. Pakai tensimeter lengan atas yang sudah teruji dengan manset yang pas, lalu bawa catatannya saat konsultasi.',
  sources: [
    ScreeningSource(
      'Panduan ESC tekanan darah, 2024',
      'https://academic.oup.com/eurheartj/article/45/38/3912/7741010',
      'Menempatkan pengukuran di luar klinik sebagai bagian penting penilaian dan menekankan prosedur serta perangkat yang tepat.',
    ),
  ],
);

const _glucose = ScreeningEvidence(
  title: 'Catatan gula darah dan HbA1c',
  rationale: 'Gula darah saat puasa, sewaktu-waktu, setelah makan, dan rata-rata 3 bulan (HbA1c) punya arti berbeda. Karena itu jenis pemeriksaan dicatat bersama hasilnya.',
  data: 'Nilai gula darah dalam mg/dL atau HbA1c dalam persen, jenis pemeriksaan, dan waktu.',
  limitations: 'Aplikasi tidak mengukur gula darah. Cek dua jam setelah makan biasa berbeda dengan tes minum gula di laboratorium (TTGO). Diagnosis tetap perlu dinilai dan dipastikan oleh dokter.',
  sources: [
    ScreeningSource(
      'Pedoman PERKENI, 2021',
      'https://pbperkeni.or.id/wp-content/uploads/2021/11/22-10-21-Website-Pedoman-Pengelolaan-dan-Pencegahan-DMT2-Ebook.pdf',
      'Menjelaskan perbedaan peran glukosa plasma puasa, tes toleransi glukosa, glukosa sewaktu, dan HbA1c.',
    ),
  ],
);

const _anthropometry = ScreeningEvidence(
  title: 'Berat, tinggi, dan lingkar perut (antropometri)',
  rationale: 'Indeks berat badan (IMT) membandingkan berat dengan tinggi badan. Lingkar perut menambah gambaran tentang letak lemak di tubuh.',
  data: 'Berat, tinggi, lingkar perut bila diisi, dan IMT, yaitu berat badan dibagi tinggi badan (dalam meter) kuadrat.',
  limitations: 'IMT adalah ukuran umum untuk banyak orang. Otot, usia, kehamilan, dan cara mengukur memengaruhi arti hasil untuk Anda pribadi.',
  sources: [
    ScreeningSource(
      'Konsultasi pakar WHO, 2004',
      'https://pubmed.ncbi.nlm.nih.gov/14726171/',
      'Menemukan bahwa risiko metabolik dapat muncul pada IMT lebih rendah pada populasi Asia dan bahwa ambangnya bervariasi antar populasi.',
    ),
  ],
);

const _fetalMovement = ScreeningEvidence(
  title: 'Catatan gerakan bayi dalam kandungan',
  rationale: 'Mencatat gerakan membantu Ibu mengingat dan menceritakan pola gerakan bayi kepada bidan atau dokter.',
  data: 'Jumlah ketukan setiap kali gerakan terasa, lama penghitungan, dan status penghitungan.',
  limitations: 'Setiap bayi punya pola gerak sendiri. Jika gerakan berkurang, berhenti, atau polanya berubah, segera hubungi bidan atau layanan kebidanan, tanpa menunggu penghitung atau target.',
  sources: [
    ScreeningSource(
      'Buku KIA Kementerian Kesehatan RI',
      'https://ayosehat.kemkes.go.id/buku-kia-kesehatan-ibu-dan-anak',
      'Buku resmi keluarga untuk mendampingi pemantauan dan komunikasi dengan tenaga kesehatan selama kehamilan.',
    ),
    ScreeningSource(
      'Panduan gerakan janin RCOG',
      'https://www.rcog.org.uk/for-the-public/browse-our-patient-information/your-babys-movements-in-pregnancy/',
      'Menekankan pola gerak janin masing-masing serta pemeriksaan segera jika gerakan berkurang atau berubah.',
    ),
  ],
);
