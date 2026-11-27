// Full 25-Item Indonesian Tinnitus Handicap Inventory (THI).
// Adapted from Newman et al. (1996) & Indonesian validation by Bashiruddin et al. (FKUI-RSCM).

export type ThiSubscale = 'functional' | 'emotional' | 'catastrophic';

export interface ThiQuestion {
  number: number;
  subscale: ThiSubscale;
  text: string;
}

export const THI_QUESTIONS_25: readonly ThiQuestion[] = [
  { number: 1, subscale: 'functional', text: 'Akibat tinitus Anda, apakah Anda sulit berkonsentrasi?' },
  { number: 2, subscale: 'functional', text: 'Apakah kerasnya tinitus membuat Anda sulit mendengar orang lain?' },
  { number: 3, subscale: 'emotional', text: 'Apakah tinitus membuat Anda merasa marah?' },
  { number: 4, subscale: 'functional', text: 'Apakah tinitus membuat Anda merasa bingung?' },
  { number: 5, subscale: 'catastrophic', text: 'Apakah tinitus membuat Anda merasa putus asa?' },
  { number: 6, subscale: 'emotional', text: 'Apakah tinitus membuat Anda merasa sangat frustrasi?' },
  { number: 7, subscale: 'functional', text: 'Apakah tinitus membuat Anda kesulitan menikmati hidup?' },
  { number: 8, subscale: 'emotional', text: 'Apakah tinitus membuat Anda merasa terganggu saat berhubungan dengan orang lain?' },
  { number: 9, subscale: 'functional', text: 'Apakah tinitus mengganggu kemampuan Anda menikmati aktivitas sosial (misalnya makan malam atau bioskop)?' },
  { number: 10, subscale: 'emotional', text: 'Apakah tinitus membuat Anda merasa stres atau tertekan?' },
  { number: 11, subscale: 'catastrophic', text: 'Apakah tinitus membuat Anda merasa menderita penyakit yang berat?' },
  { number: 12, subscale: 'functional', text: 'Apakah tinitus membuat Anda sulit menikmati suasana tenang atau membaca?' },
  { number: 13, subscale: 'functional', text: 'Apakah tinitus mengganggu pekerjaan atau tanggung jawab rumah tangga Anda?' },
  { number: 14, subscale: 'emotional', text: 'Apakah tinitus membuat Anda mudah tersinggung?' },
  { number: 15, subscale: 'functional', text: 'Apakah tinitus membuat Anda sulit tidur di malam hari?' },
  { number: 16, subscale: 'emotional', text: 'Apakah tinitus membuat Anda merasa sedih atau kesal?' },
  { number: 17, subscale: 'emotional', text: 'Apakah tinitus memberi beban pada hubungan Anda dengan keluarga atau teman?' },
  { number: 18, subscale: 'functional', text: 'Apakah sulit bagi Anda untuk mengalihkan perhatian dari tinitus ke hal lain?' },
  { number: 19, subscale: 'catastrophic', text: 'Apakah Anda merasa tidak memiliki kendali atas tinitus Anda?' },
  { number: 20, subscale: 'functional', text: 'Apakah tinitus sering membuat Anda merasa lelah?' },
  { number: 21, subscale: 'emotional', text: 'Apakah tinitus membuat Anda merasa tertekan secara emosional?' },
  { number: 22, subscale: 'emotional', text: 'Apakah tinitus membuat Anda merasa cemas?' },
  { number: 23, subscale: 'catastrophic', text: 'Apakah Anda merasa tidak sanggup lagi mengatasi tinitus Anda?' },
  { number: 24, subscale: 'functional', text: 'Apakah tinitus Anda memburuk saat Anda sedang stres?' },
  { number: 25, subscale: 'catastrophic', text: 'Apakah tinitus membuat Anda merasa tidak aman?' },
] as const;

export interface ThiEvaluation {
  totalScore: number;
  functionalScore: number;
  emotionalScore: number;
  catastrophicScore: number;
  grade: 1 | 2 | 3 | 4 | 5;
  gradeLabel: string;
  summary: string;
}

export function evaluateThi25(answers: Record<number, number>): ThiEvaluation {
  let functional = 0;
  let emotional = 0;
  let catastrophic = 0;

  for (const q of THI_QUESTIONS_25) {
    const raw = answers[q.number] ?? 0;
    const score = raw === 4 ? 4 : raw === 2 ? 2 : 0;
    if (q.subscale === 'functional') functional += score;
    else if (q.subscale === 'emotional') emotional += score;
    else catastrophic += score;
  }
  const totalScore = Math.min(100, Math.max(0, functional + emotional + catastrophic));

  if (totalScore <= 16) {
    return {
      totalScore,
      functionalScore: functional,
      emotionalScore: emotional,
      catastrophicScore: catastrophic,
      grade: 1,
      gradeLabel: 'Derajat 1 · Sangat Ringan',
      summary: 'Dampak tinitus minimal; biasanya hanya terasa di lingkungan sunyi dan mudah diabaikan.',
    };
  }
  if (totalScore <= 36) {
    return {
      totalScore,
      functionalScore: functional,
      emotionalScore: emotional,
      catastrophicScore: catastrophic,
      grade: 2,
      gradeLabel: 'Derajat 2 · Ringan',
      summary: 'Tinitus mudah disadari saat lelah/stres, namun umumnya dapat tertutup suara sekitar.',
    };
  }
  if (totalScore <= 56) {
    return {
      totalScore,
      functionalScore: functional,
      emotionalScore: emotional,
      catastrophicScore: catastrophic,
      grade: 3,
      gradeLabel: 'Derajat 3 · Sedang',
      summary: 'Tinitus mulai terasa meski ada suara latar dan dapat mengganggu fokus atau tidur sesekali.',
    };
  }
  if (totalScore <= 76) {
    return {
      totalScore,
      functionalScore: functional,
      emotionalScore: emotional,
      catastrophicScore: catastrophic,
      grade: 4,
      gradeLabel: 'Derajat 4 · Berat',
      summary: 'Tinitus sangat mengganggu aktivitas harian dan tidur. Disarankan konsultasi dokter THT-KL.',
    };
  }
  return {
    totalScore,
    functionalScore: functional,
    emotionalScore: emotional,
    catastrophicScore: catastrophic,
    grade: 5,
    gradeLabel: 'Derajat 5 · Katastropik',
    summary: 'Beban tinitus sangat berat terhadap kualitas hidup. Sangat dianjurkan evaluasi komprehensif dokter THT-KL.',
  };
}
