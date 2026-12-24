import type { MethodologyReference } from '@/presentation/components/screening-flow-shell';

export type MotorTab = 'spiral' | 'tapping';

export const CANVAS_SIZE = 264;

export const METHODOLOGY: MethodologyReference = {
  title: 'Tes Gerak Tangan (Gambar Spiral · Ketuk Jari)',
  protocolSummary:
    'Tes gambar spiral mengukur getaran tangan lewat pola garis yang Anda gambar (3–12 Hz). ' +
    'Warna garis menunjukkan seberapa jauh goresan melenceng dari pola spiral, per tangan. ' +
    'Tes ketuk jari memakai dua kotak ketuk bergantian selama 10 detik untuk mengukur kecepatan, tanda kelelahan, dan jeda ragu-ragu.',
  metricNotes:
    'Mencatat rata-rata simpangan garis, kecepatan getaran (Hz), kestabilan kecepatan ketuk, tanda kelelahan, dan beda hasil kanan/kiri.',
  citations: [
    'Pullman SL (1998). Spiral analysis for quantifying tremor.',
    'Goetz CG, et al. (2008). MDS-UPDRS Finger Tapping evaluation.',
  ],
  limitations:
    'Ini perkiraan awal, bukan diagnosis. Untuk tes keseimbangan dengan sensor gerak ponsel, gunakan aplikasi Android BantuSehat.',
};
