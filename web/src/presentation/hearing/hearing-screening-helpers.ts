import type { MethodologyReference } from '@/presentation/components/screening-flow-shell';

export type StereoCheckState = 'unchecked' | 'right_ok' | 'reversed' | 'both_ears';

export const HEARING_METHODOLOGY: MethodologyReference = {
  title: 'Tes Nada Pendengaran',
  protocolSummary:
    'Anda mendengar nada dari rendah sampai tinggi lewat earphone, di telinga kanan lalu kiri. Nada makin pelan bila terdengar dan makin keras bila tidak, sampai ketemu bunyi paling pelan yang masih terdengar. Nada 1000 Hz diulang di akhir untuk memeriksa konsistensi.',
  metricNotes:
    'Volume ponsel tidak diukur dengan alat, jadi hasil bukan angka resmi (dB HL). Yang dinilai adalah bentuk hasilnya: nada yang terdengar lebih lemah, perbedaan kiri dan kanan, dan konsistensi jawaban.',
  validationStatus:
    'Cara tes ini belum dibandingkan dengan tes pendengaran resmi (audiometri) pada ponsel dan earphone yang didukung. Volume tiap nada dikoreksi mengikuti kepekaan telinga per nada (ISO 389-1).',
  citations: [
    'ASHA (2005). Guidelines for Manual Pure-Tone Threshold Audiometry (Modified Hughson-Westlake).',
    'ISO 389-1. Reference zero for the calibration of audiometric equipment: pure-tone air conduction.',
  ],
  limitations:
    'Bukan tes pendengaran resmi (audiometri) dan tidak bisa memastikan pendengaran Anda normal. Volume, jenis ponsel dan earphone, serta suara bising di sekitar memengaruhi hasil.',
};
