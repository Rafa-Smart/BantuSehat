import { buildAnswerSheet, type AnswerSheet } from './answer-sheet';
import type { SpiralSummary, TappingSummary } from '@/domain/services/motor-assessment';

const COLUMNS = ['Yang diminta', 'Hasil pengukuran'];
const HAND = { right: 'tangan kanan', left: 'tangan kiri' } as const;

/** Gambar spiral: tugas yang diminta dan hasil ukur pada gambar pasien. */
export function buildSpiralAnswerSheet(hand: 'right' | 'left', s: SpiralSummary, pointCount: number, image = ''): AnswerSheet {
  return buildAnswerSheet([
    {
      title: 'Gambar spiral',
      columns: COLUMNS,
      rows: [
        ['Tugas', `Menggambar spiral mengikuti garis panduan dengan ${HAND[hand]}`],
        ...(image ? [['Gambar pasien (biru) pada pola panduan (abu-abu)', image]] : []),
        ['Titik gambar terekam', `${pointCount} titik dalam ${Math.round(s.durationMs / 100) / 10} detik`],
        ['Simpangan dari garis panduan', `rata-rata ${s.meanRadialErrorPx} px, terbesar ${s.maxRadialErrorPx} px`],
        ['Kecepatan goresan', `rata-rata ${s.meanSpeedPxPerSec} px/detik, variasi ${s.speedCvPct}%`],
        ['Getaran garis', `${s.dominantTremorHz} Hz dominan, rasio pita getaran ${s.tremorBandRatio}`],
      ],
    },
  ]);
}

/** Ketuk jari: tugas, jumlah ketukan per 2 detik, dan kestabilan irama. */
export function buildTappingAnswerSheet(hand: 'right' | 'left', s: TappingSummary): AnswerSheet {
  return buildAnswerSheet([
    {
      title: 'Ketuk jari 10 detik',
      columns: COLUMNS,
      rows: [
        ['Tugas', `Mengetuk bantalan yang menyala bergantian secepat mungkin dengan ${HAND[hand]} selama 10 detik`],
        ['Jumlah ketukan', `${s.totalTaps} ketukan (${s.frequencyHz} per detik)`],
        ...s.binCounts5.map((n, i) => [`Detik ${i * 2}–${(i + 1) * 2}`, `${n} ketukan`]),
        ['Kestabilan irama', `jeda rata-rata ${s.meanItiMs} ms, variasi ${s.itiCvPct}%`],
        ['Melambat di akhir', `rasio kelelahan ${s.fatigueRatio}, ragu ${s.hesitationCount} kali`],
      ],
    },
  ]);
}
