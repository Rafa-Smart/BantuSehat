/**
 * Sel nada pada lembar jawaban pendengaran: `tone:<Hz>:<right|left>:<dB relatif>`.
 * Nada tidak disimpan sebagai audio; tampilan dokter membangkitkannya lagi dari tiga angka ini
 * (nada sinus 0,8 dtk, dengan koreksi frekuensi yang sama seperti saat tes).
 */
export interface AnswerTone {
  readonly hz: number;
  readonly ear: 'right' | 'left';
  readonly db: number;
}

export function toneCell(hz: number, ear: 'right' | 'left', db: number): string {
  return `tone:${hz}:${ear}:${db}`;
}

export function parseToneCell(cell: string): AnswerTone | null {
  const m = /^tone:(\d{2,5}):(right|left):(-?\d{1,3}(?:\.\d+)?)$/.exec(cell);
  return m ? { hz: Number(m[1]), ear: m[2] as 'right' | 'left', db: Number(m[3]) } : null;
}

export function toneLabel(tone: AnswerTone): string {
  return `${tone.hz} Hz · telinga ${tone.ear === 'right' ? 'kanan' : 'kiri'} · ${tone.db} dB relatif`;
}
