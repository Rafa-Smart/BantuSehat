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
export const REPLAY_NOTE_MS = 3000;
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

/**
 * Layar tiap langkah ditulis `jenis:isi` di kolom pertama, mis. `stroop:MERAH`, `math:24 − 7 = ?|17,15,19`.
 * Jenis lain/lama tanpa awalan dimainkan sebagai teks biasa.
 */
export type ReplayKind = 'pvt' | 'stroop' | 'layout' | 'trail' | 'words' | 'math' | 'free' | 'pick' | 'digits' | 'sdmt' | 'text';
const KINDS: readonly string[] = ['pvt', 'stroop', 'layout', 'trail', 'words', 'math', 'free', 'pick', 'digits', 'sdmt'];

export const stimOf = (kind: Exclude<ReplayKind, 'text'>, payload = ''): string => `${kind}:${payload}`;

export function splitStim(stim: string): { kind: ReplayKind; payload: string } {
  const at = stim.indexOf(':');
  const head = at > 0 ? stim.slice(0, at) : '';
  return KINDS.includes(head) ? { kind: head as ReplayKind, payload: stim.slice(at + 1) } : { kind: 'text', payload: stim };
}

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

const DIGIT_SHOW_MS = 1000;

/** Lama sebuah langkah bila waktu reaksi tidak tercatat: cukup untuk membaca/mengetik, bukan waktu pasien yang sebenarnya. */
export function defaultStepMs(step: ReplayStep): number {
  const { kind, payload } = splitStim(step.stim);
  if (kind === 'words') return REPLAY_NOTE_MS + 1500;
  if (kind === 'digits') return (payload.split('|')[1] ?? '').split(' ').filter(Boolean).length * DIGIT_SHOW_MS + 2500;
  if (kind === 'math' || kind === 'free' || kind === 'pick') return REPLAY_NOTE_MS;
  return REPLAY_DEFAULT_RESPONSE_MS;
}

/** Waktu tampil stimulus dan jawabannya per langkah; memakai waktu reaksi nyata bila ada. */
export function replayTimeline(steps: readonly ReplayStep[]): ReplayMoment[] {
  let clock = 0;
  return steps.map((s) => {
    const stimAtMs = clock;
    const respAtMs = stimAtMs + (s.rtMs ?? defaultStepMs(s));
    clock = respAtMs + REPLAY_GAP_MS;
    return { stimAtMs, respAtMs };
  });
}

export interface ReplayFrame {
  /** Langkah yang sedang tampil (-1 sebelum mulai). */
  readonly index: number;
  /** Jawaban pasien pada langkah itu sudah muncul. */
  readonly answered: boolean;
  /** Jeda antar langkah: layar menunggu stimulus berikutnya. */
  readonly inGap: boolean;
  /** Milidetik sejak stimulus langkah ini tampil. */
  readonly sinceStimMs: number;
}

export function frameAt(timeline: readonly ReplayMoment[], clock: number): ReplayFrame {
  let index = -1;
  timeline.forEach((m, i) => { if (m.stimAtMs <= clock) index = i; });
  const m = timeline[index];
  if (!m) return { index, answered: false, inGap: false, sinceStimMs: 0 };
  return { index, answered: clock >= m.respAtMs, inGap: clock >= m.respAtMs + 120 && index < timeline.length - 1, sinceStimMs: clock - m.stimAtMs };
}

export interface TrailPoint { readonly label: string; readonly nx: number; readonly ny: number }

/** Pisahkan baris `layout:` (letak lingkaran) dari langkah yang benar-benar dimainkan. */
export function splitReplay(steps: readonly ReplayStep[]): { steps: ReplayStep[]; nodes: TrailPoint[] } {
  const nodes: TrailPoint[] = [];
  const play: ReplayStep[] = [];
  for (const s of steps) {
    const { kind, payload } = splitStim(s.stim);
    if (kind !== 'layout') { play.push(s); continue; }
    for (const part of payload.split(';')) {
      const m = /^(.+)@(\d+),(\d+)$/.exec(part);
      if (m) nodes.push({ label: m[1]!, nx: Number(m[2]) / 100, ny: Number(m[3]) / 100 });
    }
  }
  return { steps: play, nodes };
}
