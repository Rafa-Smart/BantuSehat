/** Count-to-10 fetal movement rules (Buku KIA Kemenkes / ACOG): 10 movements within 2 hours. */

export const FETAL_TARGET_KICKS = 10;
export const FETAL_WINDOW_SECONDS = 2 * 60 * 60;

export type FetalSessionStatus = 'in_progress' | 'reached' | 'window_elapsed' | 'stopped_early';

export interface FetalSessionInput {
  kickCount: number;
  elapsedSeconds: number;
  /** True once the user pressed "Selesaikan Sesi". */
  stoppedByUser: boolean;
}

export interface FetalSessionEvaluation {
  status: FetalSessionStatus;
  finished: boolean;
  /** UI severity: normal / monitor / consult. */
  severity: 'normal' | 'monitor' | 'consult';
  title: string;
  interpretation: string;
}

const CONSULT_ADVICE =
  'Segera hubungi bidan, Puskesmas, atau IGD kebidanan. Jangan menunggu sampai besok.';

export function evaluateFetalSession(input: FetalSessionInput): FetalSessionEvaluation {
  const { kickCount, elapsedSeconds, stoppedByUser } = input;
  const minutes = Math.max(1, Math.round(elapsedSeconds / 60));
  if (kickCount >= FETAL_TARGET_KICKS) {
    return {
      status: 'reached',
      finished: true,
      severity: 'normal',
      title: 'Target 10 Gerakan Tercapai',
      interpretation: `Bayi bergerak 10 kali dalam ±${minutes} menit, masih di bawah batas 2 jam. Tetap pantau gerakan bayi Anda setiap hari.`,
    };
  }
  if (elapsedSeconds >= FETAL_WINDOW_SECONDS) {
    return {
      status: 'window_elapsed',
      finished: true,
      severity: 'consult',
      title: 'Gerakan Kurang dari 10 dalam 2 Jam',
      interpretation: `Hanya ${kickCount} gerakan dalam 2 jam, kurang dari target 10 gerakan. ${CONSULT_ADVICE}`,
    };
  }
  if (stoppedByUser) {
    return {
      status: 'stopped_early',
      finished: true,
      severity: 'monitor',
      title: 'Sesi Dihentikan Sebelum Target',
      interpretation: `Penghitungan dihentikan pada menit ke-${minutes} dengan ${kickCount} gerakan. Hasil ini belum bisa disimpulkan karena waktunya belum 2 jam. Ulangi dan hitung sampai 10 gerakan atau 2 jam. Bila bayi terasa jauh lebih jarang bergerak dari biasanya, ${CONSULT_ADVICE.toLowerCase()}`,
    };
  }
  return {
    status: 'in_progress',
    finished: false,
    severity: 'monitor',
    title: 'Sedang Menghitung',
    interpretation: '',
  };
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
