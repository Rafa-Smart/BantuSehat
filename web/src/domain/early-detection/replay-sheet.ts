import type { AnswerSheetSection } from './answer-sheet';

/**
 * Putar ulang tes: bagian lembar jawaban bertajuk REPLAY_TITLE yang dimainkan dokter sebagai urutan layar.
 * Tiap baris satu langkah: yang tampil, warna tinta, jawaban pasien, waktu reaksi (ms), hasil.
 * Sama dengan mobile `replay_sheet.dart` dan backend `soap_answer_sheet.py`.
 */
export const REPLAY_TITLE = 'Putar ulang tes';
export const REPLAY_COLUMNS = ['Layar yang tampil', 'Warna tinta', 'Jawaban pasien', 'Waktu reaksi (ms)', 'Hasil'] as const;

export interface ReplayStep {
  readonly stim: string;
  readonly ink?: string;
  readonly resp?: string;
  readonly rtMs?: number;
  readonly ok?: boolean;
}

/** Jeda tampilan saat langkah tidak punya waktu reaksi tercatat, dan jeda antar langkah. */
export const REPLAY_DEFAULT_RESPONSE_MS = 1200;
export const REPLAY_GAP_MS = 500;

export function replaySections(steps: readonly ReplayStep[]): AnswerSheetSection[] {
  if (steps.length === 0) return [];
  return [{
    title: REPLAY_TITLE,
    columns: REPLAY_COLUMNS,
    rows: steps.map((s) => [s.stim, s.ink ?? '', s.resp ?? '', s.rtMs === undefined ? '' : String(Math.round(s.rtMs)), s.ok === undefined ? '' : s.ok ? 'Benar' : 'Salah']),
  }];
}

export const isReplaySection = (section: { readonly title: string }): boolean => section.title === REPLAY_TITLE;

const INK = /^#[0-9a-f]{3,8}$/i;

export function parseReplaySteps(rows: readonly (readonly string[])[]): ReplayStep[] {
  return rows.map((r) => ({
    stim: r[0] ?? '',
    ...(r[1] && INK.test(r[1]) ? { ink: r[1] } : {}),
    ...(r[2] ? { resp: r[2] } : {}),
    ...(r[3] && Number.isFinite(Number(r[3])) ? { rtMs: Number(r[3]) } : {}),
    ...(r[4] === 'Benar' ? { ok: true } : r[4] === 'Salah' ? { ok: false } : {}),
  }));
}

export interface ReplayMoment {
  readonly stimAtMs: number;
  readonly respAtMs: number;
}

/** Waktu tampil stimulus dan jawabannya per langkah; memakai waktu reaksi nyata bila ada. */
export function replayTimeline(steps: readonly ReplayStep[]): ReplayMoment[] {
  let clock = 0;
  return steps.map((s) => {
    const stimAtMs = clock;
    const respAtMs = stimAtMs + (s.rtMs ?? REPLAY_DEFAULT_RESPONSE_MS);
    clock = respAtMs + REPLAY_GAP_MS;
    return { stimAtMs, respAtMs };
  });
}
