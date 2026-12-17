/// Panduan P3K darurat untuk layar SOS. Isi disalin dari
/// `web/src/domain/entities/emergency-ice.ts` (EMERGENCY_FIRST_AID_GUIDES)
/// agar mobile dan web menampilkan langkah yang sama.
enum FirstAidUrgency { critical, high }

class FirstAidGuide {
  final String id;
  final String title;
  final String subtitle;
  final FirstAidUrgency urgency;
  final List<String> steps;
  final String warningNote;

  const FirstAidGuide({
    required this.id,
    required this.title,
    required this.subtitle,
    required this.urgency,
    required this.steps,
    required this.warningNote,
  });
}

const List<FirstAidGuide> emergencyFirstAidGuides = [
  FirstAidGuide(
    id: 'cpr',
    title: 'Bantuan Hidup Dasar (BHD / CPR)',
    subtitle: 'Untuk korban tidak sadar dan tidak bernapas normal',
    urgency: FirstAidUrgency.critical,
    steps: [
      'Pastikan lokasi aman untuk penolong dan korban (3A: Aman Diri, Aman Pasien, Aman Lingkungan).',
      'Cek respons korban dengan menepuk bahu dan memanggil dengan suara lantang: "Pak/Bu, buka mata!".',
      'Jika tidak ada respons dan napas berhenti/hanya mendengkur, segera hubungi 119 dan minta AED.',
      'Posisikan tumit telapak tangan di tengah dada (tulang dada bawah), kunci dengan tangan lainnya.',
      'Lakukan kompresi dada sedalam 5-6 cm dengan kecepatan 100-120 kali per menit (30 kompresi berbanding 2 napas buatan).',
      'Biarkan dada mengembang sempurna (recoil penuh) di setiap kompresi. Lanjutkan hingga tim medis tiba.',
    ],
    warningNote: 'Jangan hentikan kompresi dada lebih dari 10 detik kecuali korban mulai sadar atau tim medis mengambil alih.',
  ),
  FirstAidGuide(
    id: 'choking',
    title: 'Tersedak Saluran Napas (Heimlich Maneuver)',
    subtitle:
        'Korban memegang leher, tidak bisa bicara, batuk lemah, atau membiru',
    urgency: FirstAidUrgency.critical,
    steps: [
      'Tanyakan: "Apakah Anda tersedak?". Jika korban mengangguk dan tidak bersuara, segera bertindak.',
      'Bungkukkan korban sedikit ke depan dan berikan 5 hentakan kuat di punggung antara kedua tulang belikat dengan tumit tangan.',
      'Jika sumbatan belum keluar, berdiri di belakang korban, lingkarkan lengan di sekitar pinggangnya.',
      'Kepalkan satu tangan di atas pusar dan di bawah tulang rusuk, genggam kepalan dengan tangan lain.',
      'Lakukan 5 dorongan cepat dan mendalam ke arah dalam dan ke atas (abdominal thrust).',
      'Ulangi siklus 5 pukulan punggung dan 5 dorongan perut hingga benda asing keluar atau korban pingsan.',
    ],
    warningNote: 'Pada ibu hamil atau obesitas berat, gantikan dorongan perut dengan dorongan dada di tengah tulang dada.',
  ),
  FirstAidGuide(
    id: 'bleeding',
    title: 'Perdarahan Masif / Akut',
    subtitle: 'Darah memancar atau mengalir deras dari luka',
    urgency: FirstAidUrgency.high,
    steps: [
      'Segera tekan sumber perdarahan secara langsung (direct pressure) menggunakan kassa steril atau kain bersih.',
      'Pertahankan tekanan konstan selama minimal 5-10 menit tanpa membuka atau mengintip luka.',
      'Jika darah menembus kain, tambahkan lapisan kain baru di atasnya tanpa melepas lapisan pertama.',
      'Tinggikan area luka di atas level jantung korban jika memungkinkan dan tidak dicurigai patah tulang.',
      'Bila perdarahan ekstremitas tidak terkendali dan membahayakan nyawa, gunakan turniket di atas luka.',
    ],
    warningNote: 'Jangan mencabut benda asing yang tertancap di dalam luka. Balut dan fiksasi benda tersebut di tempatnya.',
  ),
  FirstAidGuide(
    id: 'anaphylaxis',
    title: 'Syok Anafilaktik (Alergi Berat)',
    subtitle: 'Sesak napas berat, bengkak bibir/wajah, pusing hebat setelah obat/makanan',
    urgency: FirstAidUrgency.critical,
    steps: [
      'Segera hubungi 119 dan minta bantuan darurat dengan menyebutkan dugaan syok anafilaktik.',
      'Baringkan korban dalam posisi telentang dan tinggikan kedua kakinya sekitar 30 cm untuk menjaga aliran darah ke organ vital.',
      'Jika korban mengalami sesak napas berat atau muntah, posisikan duduk atau miringkan tubuh.',
      'Bila korban memiliki auto-injektor epinefrin (EpiPen), bantu injeksikan pada paha luar sisi samping.',
      'Longgarkan pakaian ketat di sekitar leher dan dada agar pernapasan tidak terhambat.',
    ],
    warningNote: 'Jangan biarkan korban berdiri atau berjalan mendadak karena tekanan darah dapat anjlok seketika.',
  ),
  FirstAidGuide(
    id: 'seizure',
    title: 'Serangan Kejang / Epilepsi',
    subtitle: 'Tubuh kaku, kelojotan, hilang kesadaran mendadak',
    urgency: FirstAidUrgency.high,
    steps: [
      'Tetap tenang dan catat waktu dimulainya kejang.',
      'Jauhkan benda keras, tajam, atau berbahaya di sekitar korban untuk mencegah benturan dan luka fisik.',
      'Letakkan bantal tipis atau lipatan jaket/kain lembut di bawah kepala korban.',
      'Jangan menahan atau membatasi gerakan tubuh korban saat kejang sedang berlangsung.',
      'Setelah kejang berhenti, miringkan korban ke posisi pemulihan (recovery position) untuk mengamankan jalan napas.',
    ],
    warningNote: 'JANGAN PERNAH memasukkan sendok, jari, atau benda apapun ke dalam mulut korban saat sedang kejang.',
  ),
];
