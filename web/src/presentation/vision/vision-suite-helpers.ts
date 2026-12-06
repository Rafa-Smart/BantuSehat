import { SLOAN_CONTRAST_LETTERS } from '@/domain/services/vision-suite';
import type { MethodologyReference } from '@/presentation/components/screening-flow-shell';

export type VisionTab = 'contrast' | 'amsler' | 'jaeger' | 'duochrome' | 'visual_field';

export const VISION_METHODOLOGY: MethodologyReference = {
  title: 'Pemeriksaan Mandiri Penglihatan Tambahan (5 Modul)',
  protocolSummary:
    'Tugas interaktif buatan BantuSehat untuk kontras, distorsi pusat (grid Amsler), baca dekat, duokrom, dan deteksi stimulus sederhana.',
  metricNotes:
    'Skor menunjukkan jawaban pada tugas ini saja. Tidak ada ambang diagnosis tervalidasi untuk versi digital BantuSehat.',
  validationStatus:
    'Protokol dan tampilan digital suite ini belum divalidasi terhadap pemeriksaan klinis. Skor, kontrol fiksasi, dan koreksi gamma tidak sama dengan akurasi klinis.',
  citations: [
    'Pelli DG, Robson JG. Clin Vision Sci. 1988.',
    'Amsler M. Br J Ophthalmol. 1953.',
  ],
  limitations:
    'Bukan pemeriksaan mata atau perimetri klinis. Layar tidak dikalibrasi fotometer; tugas ini tidak dapat menyingkirkan glaukoma, gangguan makula, atau kelainan refraksi.',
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
