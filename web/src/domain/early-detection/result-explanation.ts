import type { ScanExplanation, ScanExplanationItem } from '@/domain/scanner/scan-explanation';

export type ExplanationStatus = 'normal' | 'monitor' | 'consult';
export type ExplanationReliability = 'high' | 'medium' | 'low';

export interface ScreeningExplanationInput {
  title: string;
  status: ExplanationStatus;
  reliability: ExplanationReliability;
  metrics: readonly { label: string; value: string; sublabel?: string }[];
  /** Untuk apa tes ini (dari panduan tes); opsional. */
  purpose?: string;
}

const STATUS_MEANING: Record<ExplanationStatus, string> = {
  normal: 'Hasil tes ini baik. Tidak ada tanda yang perlu dikhawatirkan saat ini. Ingat, ini hanya gambaran saat Anda mengerjakan tes, bukan jaminan sehat.',
  monitor: 'Hasil Anda ada di batas. Belum tentu ada masalah, tetapi sebaiknya tes diulang beberapa hari lagi untuk memastikan.',
  consult: 'Hasil Anda di luar batas yang biasa. Sebaiknya diperiksakan langsung ke tenaga kesehatan. Ini belum berarti Anda sakit, hanya dokter yang bisa memastikan.',
};

const RELIABILITY_REASON: Record<ExplanationReliability, string> = {
  high: 'Jawaban Anda konsisten, jadi hasilnya cukup bisa dipercaya.',
  medium: 'Ada jawaban Anda yang kurang konsisten, jadi hasilnya bisa berubah kalau tes diulang. Penyebab yang sering: cahaya, jarak, volume, atau kurang fokus.',
  low: 'Banyak jawaban Anda yang tidak konsisten, jadi hasilnya kurang bisa dipercaya. Ulangi tes dengan persiapan yang benar (cahaya, jarak, ruangan tenang) sebelum menyimpulkan apa pun.',
};

const NEXT_STEPS: Record<ExplanationStatus, readonly string[]> = {
  normal: ['Tidak perlu melakukan apa-apa. Ulangi tes tiap 6–12 bulan, atau lebih cepat bila ada keluhan.', 'Simpan hasil ini sebagai pembanding bila nanti ada perubahan.'],
  monitor: ['Ulangi tes dalam beberapa hari dengan kondisi yang sama (waktu, cahaya, jarak).', 'Bila hasilnya tetap sama atau muncul keluhan, periksakan ke tenaga kesehatan.'],
  consult: ['Periksakan diri ke Puskesmas, dokter, atau klinik yang sesuai dalam waktu dekat.', 'Bawa ringkasan hasil ini, dan tanyakan ke Chat AI bila ada yang ingin Anda pahami dulu.'],
};

const item = (text: string, source: ScanExplanationItem['source']): ScanExplanationItem => ({ text, source });

/** Penjelasan hasil tes Deteksi Dini berbasis aturan (tanpa mengarang angka); bentuknya sama dengan penjelasan Pindai. */
export function buildScreeningExplanation(input: ScreeningExplanationInput): ScanExplanation {
  const values = input.metrics.map((m) => `${m.label}: ${m.value}${m.sublabel ? ` (${m.sublabel})` : ''}`).join('; ');
  const why: ScanExplanationItem[] = [item(STATUS_MEANING[input.status], 'aturan'), item(RELIABILITY_REASON[input.reliability], 'aturan')];
  if (input.purpose) why.unshift(item(`Tes ini bertujuan: ${input.purpose}`, 'aturan'));
  return {
    notice: 'Penjelasan ini disusun otomatis dari aturan penilaian tes, bukan diagnosis dokter. Tanyakan ke Chat AI atau dokter untuk penjelasan lebih lanjut.',
    sections: [
      { id: 'ringkasan', title: 'Ringkasan hasil', items: [item(`Tes "${input.title}"${values ? ` — ${values}` : ''}.`, 'pasien')] },
      { id: 'alasan', title: 'Kenapa hasilnya begitu', items: why },
      { id: 'langkah', title: 'Yang sebaiknya dilakukan', items: NEXT_STEPS[input.status].map((t) => item(t, 'aturan')) },
    ],
  };
}
