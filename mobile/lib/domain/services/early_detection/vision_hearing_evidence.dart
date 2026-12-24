part of 'screening_evidence.dart';

const _visualAcuity = ScreeningEvidence(
  title: 'Ketajaman penglihatan',
  rationale: 'Anda cukup menunjuk arah bukaan huruf E atau C, jadi tidak perlu bisa membaca. Ukuran huruf mengecil atau membesar mengikuti jawaban Anda sampai ditemukan ukuran terkecil yang masih terlihat.',
  data: 'Arah yang Anda pilih, ukuran huruf, dan hasil tiap mata. Angka logMAR dan Snellen (skala ukur dokter mata) ditampilkan sebagai perkiraan.',
  limitations: 'Jarak, ukuran layar, kacamata, dan cahaya ruangan dapat mengubah hasil. Angka dari ponsel belum bisa disamakan dengan pemeriksaan mata di klinik.',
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
  title: 'Lima tes penglihatan',
  rationale: 'Setiap tes melihat sisi penglihatan yang berbeda: membedakan warna samar (kontras), garis kotak di tengah pandangan (grid Amsler), membaca dekat, pilihan merah atau hijau, dan melihat titik yang muncul di tepi pandangan.',
  data: 'Pilihan kontras, laporan garis yang tampak bengkok, jawaban baca dekat, pilihan merah atau hijau (duokrom), dan titik yang Anda lihat.',
  limitations: 'Ini tes awal untuk latihan. Layar dan jarak belum disetel seperti alat klinik, jadi hasilnya terbatas. Hasil ini tidak menentukan ukuran kacamata dan tidak menggantikan tes lapang pandang (perimetri) di dokter mata.',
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
  title: 'Pola garis memancar (radial)',
  rationale: 'Garis ke berbagai arah membantu Anda memberi tahu apakah ada arah yang terlihat lebih tegas dari yang lain.',
  data: 'Arah yang Anda pilih dan penilaian tampilan garis untuk tiap mata.',
  limitations: 'Ponsel tidak bisa memeriksa ukuran kacamata (refraksi), jadi tidak mengukur besar atau arah silinder.',
  sources: [
    ScreeningSource(
      'Teknik refraksi subjektif: astigmatic dial',
      'https://pubmed.ncbi.nlm.nih.gov/36943999/',
      'Menjelaskan dial klinis sebagai bagian dari rangkaian refraksi dengan lensa. Pilihan garis saja tidak cukup untuk menegakkan diagnosis.',
    ),
  ],
);

const _colorVision = ScreeningEvidence(
  title: 'Membedakan warna',
  rationale: 'Pola titik berwarna dipakai untuk melihat apakah Anda bisa mengenali bentuk di antara warna-warna yang berbeda.',
  data: 'Jawaban Anda untuk 12 gambar buatan aplikasi dan pola jawaban per kelompok gambar.',
  limitations: 'Gambar ini belum diuji sebagai alat diagnosis. Pengaturan warna, kecerahan, dan filter layar memengaruhi hasil. Skor ini bukan hasil tes buta warna resmi (Ishihara atau HRR).',
  sources: [
    ScreeningSource(
      'National Eye Institute',
      'https://www.nei.nih.gov/eye-health-information/eye-conditions-and-diseases/color-blindness/testing-color-vision-deficiency',
      'Menjelaskan bagaimana pelat titik, pencocokan, dan penyusunan warna dipakai dalam pemeriksaan penglihatan warna.',
    ),
  ],
);

const _hearing = ScreeningEvidence(
  title: 'Pendengaran dan telinga berdenging (tinnitus)',
  rationale: 'Nada tes melihat apakah Anda mendengar suara rendah sampai tinggi. Tes angka dalam bising (Digits-in-Noise) melihat kemampuan menangkap angka di tengah keramaian. Kuesioner THI mencatat seberapa besar dengingan mengganggu kegiatan Anda.',
  data: 'Nada yang terdengar di tiap telinga, jawaban tiga angka, nada yang paling mirip dengingan Anda, dan jawaban kuesioner.',
  limitations: 'Volume ponsel tidak setara alat ukur pendengaran resmi (dB HL). Tes tiga angka berbahasa Indonesia dan skor aplikasi belum diuji setara alat penelitian. Tes ini tidak bisa menentukan penyebab telinga berdenging.',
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
