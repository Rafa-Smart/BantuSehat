part of 'screening_evidence.dart';

const _cognitive = ScreeningEvidence(
  title: 'Delapan tes daya ingat dan berpikir (kognitif)',
  rationale: 'Tes reaksi melihat kewaspadaan, tes lima kata melihat ingatan, sedangkan tes menyambung titik (A/B), kata dan warna (Stroop), mengingat urutan angka, mencocokkan simbol, dan menggambar jam melihat sisi perhatian dan cara berpikir yang berbeda.',
  data: 'Kecepatan menjawab, ketepatan, urutan dan kesalahan, kata yang Anda ingat, serta gambar jam dan waktunya.',
  limitations: 'Bahasa, pendidikan, latihan, rasa lelah, dan kecepatan layar memengaruhi hasil. Versi tes dan skor aplikasi ini belum dibandingkan dengan hasil orang Indonesia pada umumnya, dan belum bisa dipakai untuk diagnosis.',
  sources: [
    ScreeningSource(
      'Basner dan Dinges, 2011',
      'https://pubmed.ncbi.nlm.nih.gov/21532951/',
      'Mengukur perubahan waktu reaksi dan kelengahan pada PVT setelah kurang tidur. Mendasari tugas kewaspadaan.',
    ),
    ScreeningSource(
      'Dubois dkk., 2002',
      'https://pubmed.ncbi.nlm.nih.gov/12467149/',
      'Meneliti tugas ingatan lima kata dengan prosedur pengodean dan pengingatan terstandar.',
    ),
    ScreeningSource(
      'Stroop, 1935',
      'https://doi.org/10.1037/h0054651',
      'Eksperimen menunjukkan bahwa kata dan warna yang bertentangan dapat memperlambat respons.',
    ),
    ScreeningSource(
      'Tombaugh, 2004',
      'https://pubmed.ncbi.nlm.nih.gov/15010086/',
      'Norma Trail Making A/B berbeda menurut usia dan pendidikan. Norma tersebut tidak dapat dipindahkan ke tugas layar yang dimodifikasi.',
    ),
    ScreeningSource(
      'Studi norma rentang digit, 2013',
      'https://pubmed.ncbi.nlm.nih.gov/22689311/',
      'Menyusun norma rentang maju dan mundur untuk populasi dewasa yang diteliti.',
    ),
    ScreeningSource(
      'Studi norma Trail Making dan Symbol Digit',
      'https://pubmed.ncbi.nlm.nih.gov/12092785/',
      'Menunjukkan bahwa usia dan variabel sosial memengaruhi hasil pencocokan simbol dan tugas jejak.',
    ),
    ScreeningSource(
      'Studi pembandingan skor gambar jam',
      'https://pubmed.ncbi.nlm.nih.gov/9215942/',
      'Membandingkan tiga cara menilai gambar jam pada klinik memori. Rubrik aplikasi belum dibandingkan dengan protokol tersebut.',
    ),
  ],
);

const _motor = ScreeningEvidence(
  title: 'Gerak tangan dan keseimbangan (motorik)',
  rationale: 'Menggambar spiral melihat seberapa rapi garis Anda, mengetuk layar melihat irama dan perubahan kecepatan, dan sensor ponsel saat berdiri memperkirakan seberapa besar tubuh bergoyang.',
  data: 'Posisi dan waktu garis yang Anda gambar, jarak dari spiral contoh, ketukan tiap tangan, dan gerakan yang dibaca sensor saat tes keseimbangan.',
  limitations: 'Ukuran layar, cara menyentuh, kekuatan genggaman, dan posisi ponsel memengaruhi hasil. Batas nilai aplikasi belum diuji dan tidak menghasilkan skor penyakit Parkinson (MDS-UPDRS). Jangan lakukan tes berdiri bila Anda mudah jatuh.',
  sources: [
    ScreeningSource(
      'Alty dkk., 2017',
      'https://pubmed.ncbi.nlm.nih.gov/28844041/',
      'Memaparkan bagaimana klinisi menggunakan gambar spiral dan tugas kertas untuk mengamati ciri tremor.',
    ),
    ScreeningSource(
      'Studi ketukan jari berbasis web, 2022',
      'https://pubmed.ncbi.nlm.nih.gov/35013372/',
      'Mengevaluasi protokol ketukan digital tertentu pada Parkinson. Tugas aplikasi memakai rancangan ketukannya sendiri.',
    ),
    ScreeningSource(
      'Mancini dkk., 2012',
      'https://pubmed.ncbi.nlm.nih.gov/22913719/',
      'Menguji ukuran goyangan berbasis sensor menggunakan penempatan dan prosedur yang ditetapkan peneliti.',
    ),
    ScreeningSource(
      'Pullman, 1998',
      'https://pubmed.ncbi.nlm.nih.gov/9827601/',
      'Menguji analisis jejak spiral dari tablet digitizer untuk mengukur tremor. Resolusi pengukuran dan metode inputnya berbeda dari layar ponsel.',
    ),
  ],
);

const _handTremor = ScreeningEvidence(
  title: 'Gerakan tangan dengan sensor ponsel',
  rationale: 'Sensor gerak ponsel (akselerometer dan giroskop) merekam getaran tangan. Aplikasi lalu menghitung seberapa cepat getaran itu berulang.',
  data: 'Gerakan dan putaran ponsel dari waktu ke waktu, posisi tangan, kecepatan getaran utama, dan besar getaran.',
  limitations: 'Jenis ponsel, kecepatan sensor, letak ponsel, dan posisi tangan memengaruhi hasil. Catatan ini tidak bisa membedakan Parkinson, tremor esensial, atau penyebab lain; itu perlu diperiksa dokter.',
  sources: [
    ScreeningSource(
      'Studi komparatif akselerometri, 2020',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC7137336/',
      'Pada 20 pasien, frekuensi puncak dari perangkat konsumen sebanding dengan alat referensi yang diuji. Amplitudo dipengaruhi letak sensor.',
    ),
  ],
);
