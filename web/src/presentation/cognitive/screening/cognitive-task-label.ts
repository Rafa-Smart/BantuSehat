import type { CognitiveTaskType } from '../cognitive-screening-helpers';

/** Nama tes yang tampil di kepala halaman. */
export const COGNITIVE_TASK_LABEL: Record<CognitiveTaskType, string> = {
  reaction: 'Kecepatan Reaksi',
  recall: 'Ingat 5 Kata',
  trail: 'Sambung Titik A',
  tmt_b: 'Sambung Titik B',
  stroop: 'Warna & Kata',
  digit_span: 'Ingat Angka',
  sdmt: 'Cocokkan Simbol',
};
