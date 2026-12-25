import type { MethodologyReference } from '@/presentation/components/screening-flow-shell';

export type HearingTab = 'pure_tone' | 'din' | 'tinnitus';
export type StereoCheckState = 'unchecked' | 'right_ok' | 'reversed' | 'both_ears';

export const HEARING_METHODOLOGY: MethodologyReference = {
  title: 'Tes Mandiri Pendengaran dan Telinga Berdenging',
  protocolSummary:
    'Tes nada dan tes angka dalam bising memakai earphone dan memberi perkiraan awal; volume perangkat tidak diukur dengan alat. ' +
    'Tes telinga berdenging (tinnitus) berisi mencocokkan nada dengingan dan kuesioner dampaknya (THI).',
  metricNotes:
    'Hasil tes nada dan angka hanya berlaku untuk volume perangkat ini, bukan satuan resmi (dB HL). Kuesioner THI-25 mencatat dampak yang Anda rasakan, bukan batas pendengaran.',
  validationStatus:
    'Cara tes suara BantuSehat belum dibandingkan dengan tes pendengaran resmi (audiometri) pada ponsel/earphone yang didukung. Tes 12 set angka Bahasa Indonesia ini berbeda dari hearWHO (23 set), jadi angka ketepatan WHO tidak berlaku.',
  citations: [
    'ASHA (2005). Guidelines for Manual Pure-Tone Threshold Audiometry (Modified Hughson-Westlake).',
    'Potgieter JM, Swanepoel DW, et al. (2016). Smartphone-based Digits-in-Noise hearing test (WHO hearWHO).',
    'Newman CW, et al. (1996); Bashiruddin J, et al. (FKUI-RSCM) — Validasi THI Bahasa Indonesia.',
  ],
  limitations:
    'Bukan tes pendengaran resmi (audiometri) dan tidak bisa memastikan pendengaran Anda normal. Volume, jenis ponsel/earphone, pemakaian satu/dua telinga, dan suara bising di sekitar memengaruhi hasil.',
};
