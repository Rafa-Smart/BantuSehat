import { OBSERVATION_COLUMNS, buildAnswerSheet, type AnswerSheet } from './answer-sheet';

const PREF_LABEL: Record<string, string> = { red: 'Merah lebih jelas', green: 'Hijau lebih jelas', equal: 'Sama jelas' };

function eyeRows(trials: readonly string[], image: string): string[][] {
  const picture = image ? [['Tampilan tes (susunan ditukar tiap percobaan)', image]] : [];
  return [...picture, ...trials.map((pref, i) => [`Percobaan ${i + 1}`, PREF_LABEL[pref] ?? pref])];
}

export function buildDuochromeAnswerSheet(right: readonly string[], left: readonly string[], image = ''): AnswerSheet {
  return buildAnswerSheet([
    { title: 'Mata kanan', columns: OBSERVATION_COLUMNS, rows: eyeRows(right, image) },
    { title: 'Mata kiri', columns: OBSERVATION_COLUMNS, rows: eyeRows(left, image) },
  ]);
}
