import { SLOAN_CONTRAST_LETTERS } from '@/domain/services/vision-suite';
import type { MethodologyReference } from '@/presentation/components/screening-flow-shell';

export type VisionTab = 'contrast' | 'amsler' | 'jaeger' | 'duochrome' | 'visual_field';

export const VISION_METHODOLOGY: MethodologyReference = {
  title: 'Lima Tes Penglihatan Tambahan (Tes Mandiri)',
  protocolSummary:
    'Tes interaktif buatan BantuSehat untuk kontras huruf, garis bengkok di pusat penglihatan (kisi Amsler), baca dekat, merah–hijau (duokrom), dan titik di tepi pandangan.',
  metricNotes:
    'Skor hanya menggambarkan jawaban Anda pada tes ini. Belum ada batas diagnosis yang teruji untuk versi digital BantuSehat.',
  validationStatus:
    'Cara tes dan tampilan digital ini belum dibandingkan dengan pemeriksaan di klinik. Skor, cek pandangan ke tengah, dan penyesuaian kecerahan layar tidak sama dengan ketepatan medis.',
  citations: [
    'Pelli DG, Robson JG. Clin Vision Sci. 1988.',
    'Amsler M. Br J Ophthalmol. 1953.',
  ],
  limitations:
    'Bukan pemeriksaan mata resmi atau tes luas pandangan klinis (perimetri). Kecerahan layar tidak diukur dengan alat, jadi tes ini tidak bisa menyingkirkan glaukoma, gangguan pusat penglihatan (makula), atau kebutuhan kacamata.',
};

export function nowMs(): number {
  return Date.now();
}

export function pickRandomSloan(): string {
  const idx = Math.floor(Math.random() * SLOAN_CONTRAST_LETTERS.length);
  return SLOAN_CONTRAST_LETTERS[idx] ?? 'C';
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 100000);
}
