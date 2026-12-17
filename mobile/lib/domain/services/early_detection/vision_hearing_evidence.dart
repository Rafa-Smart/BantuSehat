part of 'screening_evidence.dart';

const _visualAcuity = ScreeningEvidence(
  title: 'Ketajaman penglihatan',
  rationale: 'Arah bukaan E atau C memberi tugas yang bisa dilakukan tanpa membaca huruf. Ukuran simbol berubah menurut respons untuk mendekati ambang penglihatan.',
  data: 'Respons arah, ukuran simbol, dan hasil per mata. Skala logMAR dan Snellen ditampilkan sebagai perkiraan.',
  limitations: 'Jarak, ukuran layar, koreksi kacamata, dan pencahayaan dapat mengubah hasil. Angka pada ponsel belum dapat disamakan dengan pemeriksaan ketajaman terkalibrasi.',
  sources: [
    ScreeningSource(
      'Bailey dan Lovie, 1976',
      'https://pubmed.ncbi.nlm.nih.gov/998716/',
      'Menjelaskan mengapa ukuran huruf bertahap logaritmis, jumlah huruf, dan pengaturan jarak antarsimbol perlu konsisten.',
    ),
    ScreeningSource(
      'Ferris dkk., 1982',
      'https://pubmed.ncbi.nlm.nih.gov/7091289/',
      'Mengembangkan bagan ketajaman baku untuk penelitian dengan tingkat kesulitan huruf yang diseimbangkan.',
    ),
    ScreeningSource(
      'Bastawrous dkk., 2015',
      'https://pubmed.ncbi.nlm.nih.gov/26022921/',
      'Membandingkan aplikasi Peek Acuity dengan bagan baku. Studi ini menunjukkan kelayakan untuk protokol Peek pada kondisi yang diuji.',
    ),
  ],
);

const _advancedVision = ScreeningEvidence(
  title: 'Lima tugas penglihatan',
  rationale: 'Kontras, grid pusat, baca dekat, pilihan merah atau hijau, dan deteksi stimulus mengamati aspek penglihatan yang berbeda.',
  data: 'Pilihan kontras, laporan distorsi grid, respons baca dekat, pilihan duokrom, dan stimulus yang terdeteksi.',
  limitations: 'Tugas aplikasi bersifat eksploratif. Layar dan jarak yang tidak terkalibrasi membatasi interpretasi. Hasil tidak mengukur resep kacamata dan tidak menggantikan perimetri.',
  sources: [
    ScreeningSource(
      'Studi bagan kontras digital, 2023',
      'https://pubmed.ncbi.nlm.nih.gov/38059109/',
      'Mengembangkan dan membandingkan bagan kontras digital pada pengaturan tertentu. Validasi tersebut berlaku pada bagan dan kondisi yang diteliti.',
    ),
    ScreeningSource(
      'Validasi kartu baca dekat Runge, 2019',
      'https://pubmed.ncbi.nlm.nih.gov/30792525/',
      'Menguji kartu baca dekat dengan prosedur tersendiri. Hasilnya tidak berlaku otomatis pada teks di ponsel.',
    ),
    ScreeningSource(
      'Studi uji duokrom merah–hijau',
      'https://pubmed.ncbi.nlm.nih.gov/1469739/',
      'Meneliti teknik pembanding merah–hijau dalam pemeriksaan refraksi, yang memakai pengaturan optik terkontrol.',
    ),
    ScreeningSource(
      'Kajian bukti grid Amsler, 2023',
      'https://pubmed.ncbi.nlm.nih.gov/36795396/',
      'Merangkum studi akurasi dan menemukan keterbatasan sensitivitas. Grid saja tidak cukup untuk menyingkirkan gangguan makula.',
    ),
    ScreeningSource(
      'Studi perimetri tablet, 2017',
      'https://pubmed.ncbi.nlm.nih.gov/28976067/',
      'Menguji perimetri ambang pada iPad dengan prosedur khusus. Deteksi stimulus sederhana di BantuSehat tidak memiliki kalibrasi dan protokol yang sama.',
    ),
  ],
);

const _radialLines = ScreeningEvidence(
  title: 'Pola garis radial',
  rationale: 'Garis beragam arah mengajak pengguna melaporkan apakah arah tertentu terlihat lebih tegas.',
  data: 'Pilihan arah dan penilaian tampilan garis untuk masing-masing mata.',
  limitations: 'Ponsel tidak melakukan prosedur refraksi, dan tidak mengukur kekuatan atau sumbu silinder resep.',
  sources: [
    ScreeningSource(
      'Teknik refraksi subjektif: astigmatic dial',
      'https://pubmed.ncbi.nlm.nih.gov/36943999/',
      'Menjelaskan dial klinis sebagai bagian dari rangkaian refraksi dengan lensa. Pilihan garis saja tidak cukup untuk menegakkan diagnosis.',
    ),
  ],
);

const _colorVision = ScreeningEvidence(
  title: 'Persepsi warna',
  rationale: 'Pola titik berwarna digunakan untuk mengamati apakah pengguna dapat membedakan bentuk pada kombinasi warna yang berbeda.',
  data: 'Jawaban untuk 12 stimulus yang dibuat aplikasi serta pola respons per kelompok stimulus.',
  limitations: 'Stimulus ini belum tervalidasi sebagai alat diagnosis. Kalibrasi warna, kecerahan dan filter layar memengaruhi hasil. Skor bukan hasil Ishihara atau HRR.',
  sources: [
    ScreeningSource(
      'National Eye Institute',
      'https://www.nei.nih.gov/eye-health-information/eye-conditions-and-diseases/color-blindness/testing-color-vision-deficiency',
      'Menjelaskan bagaimana pelat titik, pencocokan, dan penyusunan warna dipakai dalam pemeriksaan penglihatan warna.',
    ),
  ],
);

const _hearing = ScreeningEvidence(
  title: 'Pendengaran dan tinnitus',
  rationale: 'Nada murni mengamati respons pada frekuensi berbeda. Digits-in-Noise mengamati pengenalan angka dalam bising. THI mencatat dampak tinnitus terhadap aktivitas.',
  data: 'Respons nada tiap telinga, jawaban triplet angka, pilihan kecocokan nada, serta jawaban kuesioner dampak tinnitus.',
  limitations: 'Volume perangkat bukan dB HL terkalibrasi. Triplet Bahasa Indonesia dan skor aplikasi belum divalidasi setara alat penelitian. Pencocokan nada dan kuesioner tidak menentukan penyebab tinnitus.',
  sources: [
    ScreeningSource(
      'Panduan audiometri nada murni ASHA',
      'https://www.asha.org/policy/gl2005-00014/',
      'Audiometri ambang nada membutuhkan peralatan terkalibrasi dan kondisi pengukuran yang terkendali.',
    ),
    ScreeningSource(
      'Smits, Goverts, dan Festen, 2013',
      'https://pubmed.ncbi.nlm.nih.gov/23464039/',
      'Menilai uji angka dalam bising untuk mengukur kemampuan mengenali ujaran pada prosedur dan perangkat penelitian tersebut.',
    ),
    ScreeningSource(
      'Newman, Jacobson, dan Spitzer, 1996',
      'https://pubmed.ncbi.nlm.nih.gov/8630207/',
      'Mengembangkan Tinnitus Handicap Inventory untuk menilai dampak tinnitus yang dilaporkan pasien.',
    ),
    ScreeningSource(
      'Bashiruddin dkk., validasi THI Bahasa Indonesia',
      'https://mji.ui.ac.id/journal/index.php/mji/article/download/1193/1080',
      'Menilai validitas dan reliabilitas adaptasi THI Bahasa Indonesia sebagai kuesioner dampak tinnitus.',
    ),
  ],
);
