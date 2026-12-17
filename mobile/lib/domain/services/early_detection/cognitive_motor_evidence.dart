part of 'screening_evidence.dart';

const _cognitive = ScreeningEvidence(
  title: 'Delapan tugas kognitif',
  rationale: 'Reaksi mengamati kewaspadaan, lima kata mengamati ingatan, dan tugas jejak A/B, Stroop, rentang digit, pencocokan simbol, serta gambar jam mengamati aspek perhatian atau pemrosesan yang berbeda.',
  data: 'Waktu respons, ketepatan, urutan dan galat, kata yang diingat, serta garis dan waktu gambar jam.',
  limitations: 'Bahasa, pendidikan, latihan, kelelahan dan latensi layar memengaruhi hasil. Versi tugas serta skor aplikasi belum diuji terhadap norma populasi atau nilai diagnostik.',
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
  title: 'Motorik dan keseimbangan',
  rationale: 'Spiral mengamati keteraturan jejak, ketukan mengamati ritme serta perubahan kecepatan, dan sensor saat berdiri memperkirakan goyangan.',
  data: 'Koordinat serta waktu jejak, jarak dari spiral, ketukan tiap tangan, dan percepatan sensor saat tugas keseimbangan.',
  limitations: 'Ukuran layar, jenis input, kekuatan genggaman, serta posisi perangkat memengaruhi hasil. Ambang aplikasi belum divalidasi dan tidak menghasilkan skor klinis MDS-UPDRS. Hindari tugas berdiri bila berisiko jatuh.',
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
  rationale: 'Akselerometer dan giroskop merekam gerakan berulang. Analisis frekuensi membantu merangkum ritme yang dominan.',
  data: 'Percepatan dan rotasi dengan waktu, postur, frekuensi puncak, dan ukuran besar gerakan.',
  limitations: 'Model ponsel, laju sampel, posisi sensor dan postur memengaruhi hasil. Catatan tidak dapat membedakan sendiri Parkinson, tremor esensial, dan penyebab lainnya.',
  sources: [
    ScreeningSource(
      'Studi komparatif akselerometri, 2020',
      'https://pmc.ncbi.nlm.nih.gov/articles/PMC7137336/',
      'Pada 20 pasien, frekuensi puncak dari perangkat konsumen sebanding dengan alat referensi yang diuji. Amplitudo dipengaruhi letak sensor.',
    ),
  ],
);
