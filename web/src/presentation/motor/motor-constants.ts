import type { MethodologyReference } from '@/presentation/components/screening-flow-shell';

export type MotorTab = 'spiral' | 'tapping';

export const CANVAS_SIZE = 264;

export const METHODOLOGY: MethodologyReference = {
  title: 'Suite Skrining Motorik (Spiral FFT · Dual-Pad Finger Tapping)',
  protocolSummary:
    'Spiral Archimedes memakai proyeksi putaran terdekat + resampling 40 Hz Hann-windowed DFT (3–12 Hz) ' +
    'untuk mendeteksi tremor kinetik per tangan dengan kode warna simpangan lokal. ' +
    'Finger Tapping memakai dua pad bergantian selama 10 detik untuk mengukur laju, kurva kelelahan 5-bin, dan hesitasi.',
  metricNotes:
    'Mean/RMS radial error, puncak Hz tremor, CV kecepatan, kemiringan kelelahan 5-bin, dan persentase asimetri kanan/kiri.',
  citations: [
    'Pullman SL (1998). Spiral analysis for quantifying tremor.',
    'Goetz CG, et al. (2008). MDS-UPDRS Finger Tapping evaluation.',
  ],
  limitations:
    'Bersifat indikatif non-diagnostik. Untuk Posturografi 2D Modified Romberg berbasis sensor IMU, gunakan aplikasi Android BantuSehat.',
};
