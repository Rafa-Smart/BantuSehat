/**
 * Lembar jawaban deteksi dini: butir tes, jawaban pasien, dan hasilnya, agar dokter di SOAP
 * tahu asal angka. Kontrak sama dengan backend (`result.answer_sheet`) dan Flutter.
 */
export interface AnswerSheetSection {
  readonly title: string;
  readonly columns: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

export interface AnswerSheet {
  readonly v: 1;
  readonly sections: readonly AnswerSheetSection[];
}

export const ANSWER_COLUMNS = ['Butir', 'Ditampilkan', 'Jawaban pasien', 'Hasil'] as const;

export function buildAnswerSheet(sections: readonly AnswerSheetSection[]): AnswerSheet {
  return { v: 1, sections: sections.filter((s) => s.rows.length > 0) };
}

/** 'Benar' / 'Salah' untuk butir yang punya kunci jawaban. */
export function verdict(isCorrect: boolean): string {
  return isCorrect ? 'Benar' : 'Salah';
}

/** Jawaban kosong (dilewati / tidak terlihat) ditulis jelas, bukan sel kosong. */
export function answerText(value: string | number | null | undefined, empty = 'Tidak terlihat'): string {
  return value === null || value === undefined || value === '' ? empty : String(value);
}

const DIRECTION_LABEL: Record<string, string> = { up: 'Atas', right: 'Kanan', down: 'Bawah', left: 'Kiri' };

/** Nama arah berbahasa Indonesia untuk jawaban tes berbasis arah. */
export function directionText(direction: string | null | undefined, empty = 'Tidak yakin / buram'): string {
  return direction ? (DIRECTION_LABEL[direction] ?? direction) : empty;
}

export const OBSERVATION_COLUMNS = ['Pertanyaan', 'Jawaban pasien'] as const;

export function yesNo(value: boolean): string {
  return value ? 'Ya' : 'Tidak';
}
