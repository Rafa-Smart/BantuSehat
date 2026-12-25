/** Batas awal jadwal baru: minimal 5 menit dari sekarang (sama dengan server). */
export const SLOT_MIN_LEAD_MS = 5 * 60 * 1000;

export interface BookableStarts {
  valid: Date[];
  /** Awal jadwal yang terlalu dekat atau sudah lewat; dibuang agar server tidak menolak seluruh kiriman. */
  skipped: number;
}

export function splitBookableStarts(starts: Date[], nowMs: number): BookableStarts {
  const valid = starts.filter((start) => start.getTime() >= nowMs + SLOT_MIN_LEAD_MS);
  return { valid, skipped: starts.length - valid.length };
}
