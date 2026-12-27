import { ANSWER_COLUMNS, OBSERVATION_COLUMNS, buildAnswerSheet, type AnswerSheet } from './answer-sheet';

export interface VisualFieldTrace {
  readonly trials: readonly { readonly quadrant: string; readonly seen: boolean; readonly rtMs: number | null }[];
  readonly falsePositives: number;
  readonly fixationLosses: number;
}

const QUADRANT_LABEL: Record<string, string> = {
  upper_left: 'Kiri atas',
  upper_right: 'Kanan atas',
  lower_left: 'Kiri bawah',
  lower_right: 'Kanan bawah',
};

function eyeRows(trace: VisualFieldTrace, image: string): string[][] {
  const picture = image ? [['Peta pandangan (hijau terlihat, merah terlewat)', 'Titik tengah = tempat menatap', image]] : [];
  return [...picture, ...trace.trials.map((t, i) => [
    `Kilat ${i + 1}`,
    `Kuadran ${QUADRANT_LABEL[t.quadrant] ?? t.quadrant}`,
    t.seen ? `Menekan${t.rtMs === null ? '' : ` (${Math.round(t.rtMs)} ms)`}` : 'Tidak menekan',
    t.seen ? 'Terlihat' : 'Terlewat',
  ])];
}

function controlRows(trace: VisualFieldTrace): string[][] {
  return [
    ['Menekan saat tidak ada kilat', `${trace.falsePositives} kali`],
    ['Tidak menatap titik tengah (fiksasi hilang)', `${trace.fixationLosses} kali`],
  ];
}

/** Tiap kilat (kuadran, ditekan atau tidak, waktu reaksi) serta kontrol keandalan, per mata. */
export function buildVisualFieldAnswerSheet(right: VisualFieldTrace, left: VisualFieldTrace, images: { readonly right: string; readonly left: string } = { right: '', left: '' }): AnswerSheet {
  return buildAnswerSheet([
    { title: 'Mata kanan', columns: ANSWER_COLUMNS, rows: eyeRows(right, images.right) },
    { title: 'Mata kanan · kontrol keandalan', columns: OBSERVATION_COLUMNS, rows: controlRows(right) },
    { title: 'Mata kiri', columns: ANSWER_COLUMNS, rows: eyeRows(left, images.left) },
    { title: 'Mata kiri · kontrol keandalan', columns: OBSERVATION_COLUMNS, rows: controlRows(left) },
  ]);
}
