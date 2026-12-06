import type { MethodologyReference } from '@/presentation/components/screening-flow-shell';

export type HearingTab = 'pure_tone' | 'din' | 'tinnitus';
export type StereoCheckState = 'unchecked' | 'right_ok' | 'reversed' | 'both_ears';

export const HEARING_METHODOLOGY: MethodologyReference = {
  title: 'Pemeriksaan Mandiri Pendengaran dan Dampak Tinnitus',
  protocolSummary:
    'Nada dan Digits-in-Noise adalah tugas audio indikatif dengan headphone; skala output perangkat tidak terkalibrasi. ' +
    'Tinnitus mencakup pencocokan nada subjektif dan kuesioner dampak THI.',
  metricNotes:
    'Hasil nada dan DIN adalah respons terhadap level relatif pada perangkat ini, bukan dB HL. THI-25 mencatat dampak yang dirasakan, bukan ambang pendengaran.',
  validationStatus:
    'Protokol audio BantuSehat belum divalidasi terhadap audiometri pada kombinasi ponsel/headphone yang didukung. DIN 12-triplet Bahasa Indonesia berbeda dari hearWHO (23 triplet); angka akurasi WHO tidak berlaku untuk tes ini.',
  citations: [
    'ASHA (2005). Guidelines for Manual Pure-Tone Threshold Audiometry (Modified Hughson-Westlake).',
    'Potgieter JM, Swanepoel DW, et al. (2016). Smartphone-based Digits-in-Noise hearing test (WHO hearWHO).',
    'Newman CW, et al. (1996); Bashiruddin J, et al. (FKUI-RSCM) — Validasi THI Bahasa Indonesia.',
  ],
  limitations:
    'Bukan audiometri diagnostik dan tidak dapat menyingkirkan gangguan pendengaran. Volume, respons frekuensi perangkat/headphone, pemakaian satu/dua telinga, dan kebisingan memengaruhi hasil.',
};
