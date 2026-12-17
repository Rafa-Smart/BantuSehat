part of 'screening_evidence.dart';

const _pulse = ScreeningEvidence(
  title: 'Nadi dari kamera PPG',
  rationale: 'Cahaya dari flash membantu kamera membaca perubahan terang pada ujung jari ketika volume darah berubah tiap denyut.',
  data: 'Rata-rata intensitas frame, waktu sampel, interval denyut, serta perkiraan BPM dan kualitas sinyal. Bingkai diproses untuk mengambil intensitas.',
  limitations: 'Gerakan, penempatan jari, flash, dan model kamera memengaruhi nilai. Ini perkiraan nadi dan bukan EKG, alat diagnosis aritmia, atau pengukur oksigen.',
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
  title: 'Catatan tekanan darah rumahan',
  rationale: 'Pembacaan berulang dari tensimeter membantu melihat pola yang tidak tampak pada satu kali pengukuran.',
  data: 'Sistolik, diastolik, nadi bila dicatat, dan waktu pengukuran.',
  limitations: 'Aplikasi mencatat angka dari tensimeter. Pakai alat lengan atas yang tervalidasi dengan manset sesuai dan gunakan catatan untuk konsultasi.',
  sources: [
    ScreeningSource(
      'Panduan ESC tekanan darah, 2024',
      'https://academic.oup.com/eurheartj/article/45/38/3912/7741010',
      'Menempatkan pengukuran di luar klinik sebagai bagian penting penilaian dan menekankan prosedur serta perangkat yang tepat.',
    ),
  ],
);

const _glucose = ScreeningEvidence(
  title: 'Catatan glukosa dan HbA1c',
  rationale: 'Konteks puasa, sewaktu, setelah makan, dan HbA1c memiliki arti berbeda. Konteks dicatat bersama hasil.',
  data: 'Nilai glukosa dalam mg/dL atau HbA1c dalam persen, konteks pemeriksaan, dan waktu.',
  limitations: 'Aplikasi tidak mengukur gula darah. Cek dua jam setelah makan biasa berbeda dari tes toleransi glukosa terstandar; diagnosis memerlukan interpretasi dan konfirmasi klinis yang sesuai.',
  sources: [
    ScreeningSource(
      'Pedoman PERKENI, 2021',
      'https://pbperkeni.or.id/wp-content/uploads/2021/11/22-10-21-Website-Pedoman-Pengelolaan-dan-Pencegahan-DMT2-Ebook.pdf',
      'Menjelaskan perbedaan peran glukosa plasma puasa, tes toleransi glukosa, glukosa sewaktu, dan HbA1c.',
    ),
  ],
);

const _anthropometry = ScreeningEvidence(
  title: 'Antropometri dewasa',
  rationale: 'Indeks massa tubuh merangkum berat terhadap tinggi. Lingkar pinggang memberi informasi tambahan tentang distribusi lemak.',
  data: 'Berat, tinggi, lingkar pinggang bila diisi, dan IMT yang dihitung dari berat dibagi tinggi kuadrat.',
  limitations: 'IMT adalah indikator populasi. Komposisi tubuh, usia, kehamilan, dan teknik pengukuran memengaruhi interpretasi hasil individu.',
  sources: [
    ScreeningSource(
      'Konsultasi pakar WHO, 2004',
      'https://pubmed.ncbi.nlm.nih.gov/14726171/',
      'Menemukan bahwa risiko metabolik dapat muncul pada IMT lebih rendah pada populasi Asia dan bahwa ambangnya bervariasi antar populasi.',
    ),
  ],
);

const _fetalMovement = ScreeningEvidence(
  title: 'Catatan gerakan janin',
  rationale: 'Pencatatan membantu ibu mengingat dan menjelaskan pola gerakan kepada bidan atau dokter.',
  data: 'Jumlah ketukan saat gerakan dirasakan, durasi, serta status sesi hitung.',
  limitations: 'Tidak ada satu jumlah yang berlaku untuk semua janin. Jika gerakan berkurang, berhenti, atau polanya berubah, segera hubungi layanan kebidanan tanpa menunggu penghitung atau target.',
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
