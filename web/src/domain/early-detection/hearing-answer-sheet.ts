import type { HughsonWestlakeResponse, HughsonWestlakeSummary } from '@/domain/services/hearing-screening';
import { toneCell } from './answer-tone';
import { ANSWER_COLUMNS, buildAnswerSheet, type AnswerSheet } from './answer-sheet';

const EAR_LABEL = { right: 'Telinga kanan', left: 'Telinga kiri' } as const;

function thresholdText(db: number | null | undefined): string {
  return db === null || db === undefined ? 'Tidak terdengar sampai level tertinggi' : `${db} dB relatif`;
}

function thresholdRows(ear: 'right' | 'left', thresholds: Record<number, number | null>): string[][] {
  return Object.entries(thresholds).map(([hz, db]) => [`${EAR_LABEL[ear]} · ${hz} Hz`, db === null ? 'Ambang pendengaran' : toneCell(Number(hz), ear, db), thresholdText(db), db === null ? 'Tidak terdengar' : 'Terdengar']);
}

function responseRow(r: HughsonWestlakeResponse, index: number): string[] {
  const where = `${EAR_LABEL[r.ear]} · ${r.frequencyHz} Hz`;
  if (r.isCatchTrial) return [`Nada ${index + 1} · ${where}`, 'Tanpa suara (kontrol)', r.heard ? 'Mengaku mendengar' : 'Tidak mendengar', r.heard ? 'Salah' : 'Benar'];
  return [`Nada ${index + 1} · ${where}`, toneCell(r.frequencyHz, r.ear, r.relativeDb), r.heard ? 'Mendengar' : 'Tidak mendengar', r.heard ? 'Terdengar' : 'Tidak terdengar'];
}

/** Ambang per frekuensi dan telinga, lalu seluruh respons pasien berurutan (termasuk nada kosong sebagai kontrol). */
export function buildHearingAnswerSheet(summary: HughsonWestlakeSummary, responses: readonly HughsonWestlakeResponse[]): AnswerSheet {
  return buildAnswerSheet([
    { title: 'Ambang per frekuensi', columns: ANSWER_COLUMNS, rows: [...thresholdRows('right', summary.rightThresholdRelDb), ...thresholdRows('left', summary.leftThresholdRelDb)] },
    { title: 'Seluruh respons (berurutan)', columns: ANSWER_COLUMNS, rows: responses.map(responseRow) },
  ]);
}
