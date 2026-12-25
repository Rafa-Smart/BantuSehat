// Full 25-Item Indonesian Tinnitus Handicap Inventory (THI).
// Adapted from Newman et al. (1996) & Indonesian validation by Bashiruddin et al. (FKUI-RSCM).
// Scoring: Ya = 4, Kadang-kadang = 2, Tidak = 0 (Total 0-100 across 3 subscales & 5 grades).

enum ThiSubscale { functional, emotional, catastrophic }

class ThiQuestion {
  final int number;
  final ThiSubscale subscale;
  final String text;

  const ThiQuestion({
    required this.number,
    required this.subscale,
    required this.text,
  });
}

const thiQuestions25 = <ThiQuestion>[
  ThiQuestion(
    number: 1,
    subscale: ThiSubscale.functional,
    text: 'Akibat tinitus Anda, apakah Anda sulit berkonsentrasi?',
  ),
  ThiQuestion(
    number: 2,
    subscale: ThiSubscale.functional,
    text: 'Apakah kerasnya tinitus membuat Anda sulit mendengar orang lain?',
  ),
  ThiQuestion(
    number: 3,
    subscale: ThiSubscale.emotional,
    text: 'Apakah tinitus membuat Anda merasa marah?',
  ),
  ThiQuestion(
    number: 4,
    subscale: ThiSubscale.functional,
    text: 'Apakah tinitus membuat Anda merasa bingung?',
  ),
  ThiQuestion(
    number: 5,
    subscale: ThiSubscale.catastrophic,
    text: 'Apakah tinitus membuat Anda merasa putus asa?',
  ),
  ThiQuestion(
    number: 6,
    subscale: ThiSubscale.emotional,
    text: 'Apakah tinitus membuat Anda merasa sangat frustrasi?',
  ),
  ThiQuestion(
    number: 7,
    subscale: ThiSubscale.functional,
    text: 'Apakah tinitus membuat Anda kesulitan menikmati hidup?',
  ),
  ThiQuestion(
    number: 8,
    subscale: ThiSubscale.emotional,
    text: 'Apakah tinitus membuat Anda merasa terganggu saat berhubungan dengan orang lain?',
  ),
  ThiQuestion(
    number: 9,
    subscale: ThiSubscale.functional,
    text: 'Apakah tinitus mengganggu kemampuan Anda menikmati aktivitas sosial (misalnya makan malam atau bioskop)?',
  ),
  ThiQuestion(
    number: 10,
    subscale: ThiSubscale.emotional,
    text: 'Apakah tinitus membuat Anda merasa stres atau tertekan?',
  ),
  ThiQuestion(
    number: 11,
    subscale: ThiSubscale.catastrophic,
    text: 'Apakah tinitus membuat Anda merasa menderita penyakit yang berat?',
  ),
  ThiQuestion(
    number: 12,
    subscale: ThiSubscale.functional,
    text: 'Apakah tinitus membuat Anda sulit menikmati suasana tenang atau membaca?',
  ),
  ThiQuestion(
    number: 13,
    subscale: ThiSubscale.functional,
    text: 'Apakah tinitus mengganggu pekerjaan atau tanggung jawab rumah tangga Anda?',
  ),
  ThiQuestion(
    number: 14,
    subscale: ThiSubscale.emotional,
    text: 'Apakah tinitus membuat Anda mudah tersinggung?',
  ),
  ThiQuestion(
    number: 15,
    subscale: ThiSubscale.functional,
    text: 'Apakah tinitus membuat Anda sulit tidur di malam hari?',
  ),
  ThiQuestion(
    number: 16,
    subscale: ThiSubscale.emotional,
    text: 'Apakah tinitus membuat Anda merasa sedih atau kesal?',
  ),
  ThiQuestion(
    number: 17,
    subscale: ThiSubscale.emotional,
    text: 'Apakah tinitus memberi beban pada hubungan Anda dengan keluarga atau teman?',
  ),
  ThiQuestion(
    number: 18,
    subscale: ThiSubscale.functional,
    text: 'Apakah sulit bagi Anda untuk mengalihkan perhatian dari tinitus ke hal lain?',
  ),
  ThiQuestion(
    number: 19,
    subscale: ThiSubscale.catastrophic,
    text: 'Apakah Anda merasa tidak memiliki kendali atas tinitus Anda?',
  ),
  ThiQuestion(
    number: 20,
    subscale: ThiSubscale.functional,
    text: 'Apakah tinitus sering membuat Anda merasa lelah?',
  ),
  ThiQuestion(
    number: 21,
    subscale: ThiSubscale.emotional,
    text: 'Apakah tinitus membuat Anda merasa tertekan secara emosional?',
  ),
  ThiQuestion(
    number: 22,
    subscale: ThiSubscale.emotional,
    text: 'Apakah tinitus membuat Anda merasa cemas?',
  ),
  ThiQuestion(
    number: 23,
    subscale: ThiSubscale.catastrophic,
    text: 'Apakah Anda merasa tidak sanggup lagi mengatasi tinitus Anda?',
  ),
  ThiQuestion(
    number: 24,
    subscale: ThiSubscale.functional,
    text: 'Apakah tinitus Anda memburuk saat Anda sedang stres?',
  ),
  ThiQuestion(
    number: 25,
    subscale: ThiSubscale.catastrophic,
    text: 'Apakah tinitus membuat Anda merasa tidak aman?',
  ),
];

class ThiEvaluation {
  final int totalScore; // 0..100
  final int functionalScore; // 0..44 (11 items)
  final int emotionalScore; // 0..36 (9 items)
  final int catastrophicScore; // 0..20 (5 items)
  final int grade; // 1..5
  final String gradeLabel;
  final String summary;

  const ThiEvaluation({
    required this.totalScore,
    required this.functionalScore,
    required this.emotionalScore,
    required this.catastrophicScore,
    required this.grade,
    required this.gradeLabel,
    required this.summary,
  });
}

/// Evaluates a map of question number (1..25) -> score (0, 2, or 4).
ThiEvaluation evaluateThi25(Map<int, int> answers) {
  var functional = 0;
  var emotional = 0;
  var catastrophic = 0;

  for (final q in thiQuestions25) {
    final raw = answers[q.number] ?? 0;
    final score = raw == 4 ? 4 : (raw == 2 ? 2 : 0);
    switch (q.subscale) {
      case ThiSubscale.functional:
        functional += score;
      case ThiSubscale.emotional:
        emotional += score;
      case ThiSubscale.catastrophic:
        catastrophic += score;
    }
  }
  final total = (functional + emotional + catastrophic).clamp(0, 100);

  if (total <= 16) {
    return ThiEvaluation(
      totalScore: total,
      functionalScore: functional,
      emotionalScore: emotional,
      catastrophicScore: catastrophic,
      grade: 1,
      gradeLabel: 'Derajat 1 · Sangat Ringan',
      summary: 'Telinga berdenging (tinitus) hampir tidak mengganggu. Biasanya hanya terasa di tempat sunyi dan mudah diabaikan.',
    );
  }
  if (total <= 36) {
    return ThiEvaluation(
      totalScore: total,
      functionalScore: functional,
      emotionalScore: emotional,
      catastrophicScore: catastrophic,
      grade: 2,
      gradeLabel: 'Derajat 2 · Ringan',
      summary: 'Dengingan mudah terasa saat lelah atau stres, tetapi biasanya tertutup suara di sekitar.',
    );
  }
  if (total <= 56) {
    return ThiEvaluation(
      totalScore: total,
      functionalScore: functional,
      emotionalScore: emotional,
      catastrophicScore: catastrophic,
      grade: 3,
      gradeLabel: 'Derajat 3 · Sedang',
      summary: 'Dengingan tetap terasa meski ada suara di sekitar, dan kadang mengganggu konsentrasi atau tidur.',
    );
  }
  if (total <= 76) {
    return ThiEvaluation(
      totalScore: total,
      functionalScore: functional,
      emotionalScore: emotional,
      catastrophicScore: catastrophic,
      grade: 4,
      gradeLabel: 'Derajat 4 · Berat',
      summary: 'Dengingan sangat mengganggu kegiatan sehari-hari dan tidur. Sebaiknya periksakan ke dokter THT.',
    );
  }
  return ThiEvaluation(
    totalScore: total,
    functionalScore: functional,
    emotionalScore: emotional,
    catastrophicScore: catastrophic,
    grade: 5,
    gradeLabel: 'Derajat 5 · Sangat Berat',
    summary: 'Dengingan sangat membebani hidup Anda sehari-hari. Sangat dianjurkan untuk diperiksa menyeluruh oleh dokter THT.',
  );
}
