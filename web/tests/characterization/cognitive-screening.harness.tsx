// Harness characterization skrining kognitif (Task 5). Mengunci SSR, langkah DOM, panggilan ke
// `@/data/measurements/measurement-client` dan router, serta isi storage untuk setiap skenario.
// Layar dimuat dinamis oleh berkas tes SETELAH `vi.mock` terpasang (factory mock mengimpor modul ini).
import { fireEvent } from '@testing-library/react';
import type { ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { vi } from 'vitest';
import type { MeasurementPayload, MeasurementRecordDto } from '@/data/measurements/measurement-client';
import {
  RECALL_WORD_SETS,
  SDMT_SYMBOLS_9,
  STROOP_COLORS,
  TMT_A_SEQ_15,
  TMT_B_SEQ_16,
} from '@/domain/services/cognitive-screening';
import { freezeEnvironment } from './support/deterministic-env';
import { renderWithSteps, type StepRecorder } from './support/dom-steps';
import { createRecordingFake, type RecordedCall } from './support/recording-fake';

export const calls: RecordedCall[] = [];
let uuidCounter = 0;

function record(id: string, task: string, result: Record<string, unknown>, day: number): MeasurementRecordDto {
  return {
    id,
    instrument_id: 'cognitive_screening',
    source_type: 'cognitive_task_response',
    measured_at: `2026-01-${String(day).padStart(2, '0')}T08:30:00.000Z`,
    quality_status: 'indicative',
    result: { task, ...result },
  };
}

const HISTORY_A: MeasurementRecordDto[] = [
  record('h-1', 'reaction', { median_ms: 312 }, 14),
  record('h-2', 'trail', { completion_ms: 41250, errors: 1 }, 13),
  record('h-3', 'tmt_b', { completion_ms: 98100, errors: 3 }, 12),
  record('h-4', 'recall', { words_recalled: 4, words_total: 5 }, 11),
  record('h-5', 'stroop', { interference_ms: 145, accuracy_pct: 92 }, 10),
  record('h-6', 'digit_span', { max_forward: 6, max_backward: 4 }, 9),
];

const HISTORY_B: MeasurementRecordDto[] = [
  record('h-7', 'digit_span', { max_forward: 7 }, 8),
  record('h-8', 'sdmt', { correct_count: 41, accuracy_pct: 95 }, 7),
  record('h-9', 'clock_drawing', { rubric_score: 4 }, 6),
  record('h-10', 'tmt_a', {}, 5),
  record('h-11', 'mystery', {}, 4),
];

export const measurementFake = createRecordingFake(
  'measurement-client',
  {
    createUuidV4: (): string => {
      uuidCounter += 1;
      return `uuid-${uuidCounter}`;
    },
    listMeasurementRecords: async (..._args: unknown[]): Promise<MeasurementRecordDto[]> => HISTORY_A,
    saveMeasurementRecord: async (payload: MeasurementPayload): Promise<MeasurementRecordDto> =>
      ({ ...payload, id: payload.id ?? 'tanpa-id' }) as MeasurementRecordDto,
    deleteMeasurementRecord: async (_id: string): Promise<boolean> => true,
  },
  calls,
);

export const routerFake = createRecordingFake(
  'router',
  {
    push: (_href: string) => undefined,
    replace: (_href: string) => undefined,
    refresh: () => undefined,
    back: () => undefined,
    forward: () => undefined,
    prefetch: (_href: string) => undefined,
  },
  calls,
);

// ----- driver DOM -----

function buttons(root: HTMLElement, text: string): HTMLButtonElement[] {
  return [...root.querySelectorAll('button')].filter((b) => (b.textContent ?? '').trim() === text);
}

function button(root: HTMLElement, text: string, index = 0): HTMLButtonElement {
  const found = buttons(root, text)[index];
  if (!found) throw new Error(`tombol "${text}" #${index} tidak ditemukan`);
  return found;
}

function query<T extends Element>(root: HTMLElement, selector: string): T | null {
  return root.querySelector<T>(selector);
}

class Driver {
  constructor(readonly rec: StepRecorder) {}

  get root(): HTMLElement {
    return this.rec.container;
  }

  has(text: string): boolean {
    return buttons(this.root, text).length > 0;
  }

  /** Klik tombol berteks tepat; rekam langkah bila label diberikan. */
  async click(text: string, label?: string, index = 0): Promise<void> {
    const action = () => fireEvent.click(button(this.root, text, index));
    if (label) await this.rec.step(label, action);
    else await this.rec.run(action);
  }

  async clickEl(el: Element, label?: string): Promise<void> {
    const action = () => fireEvent.click(el);
    if (label) await this.rec.step(label, action);
    else await this.rec.run(action);
  }

  async advance(ms: number, label?: string): Promise<void> {
    const action = () => vi.advanceTimersByTimeAsync(ms);
    if (label) await this.rec.step(label, action);
    else await this.rec.run(action);
  }

  async confirmAge(): Promise<void> {
    const box = query<HTMLInputElement>(this.root, 'label input[type="checkbox"]');
    if (!box) throw new Error('checkbox usia tidak ada');
    await this.rec.step('centang usia ≥18', () => fireEvent.click(box));
  }

  async selectTask(text: string): Promise<void> {
    await this.click(text, `pilih tugas ${text}`);
  }

  async flushMount(): Promise<void> {
    await this.rec.step('riwayat mount selesai');
  }
}

// ----- alur per tugas -----

function pvtTarget(root: HTMLElement): HTMLButtonElement {
  const el = query<HTMLButtonElement>(root, 'button.h-40');
  if (!el) throw new Error('target PVT tidak ada');
  return el;
}

/** Maju 50 ms per langkah sampai target berubah hijau (ISI acak 1,5–4,5 dtk). */
async function waitForStimulus(d: Driver): Promise<void> {
  for (let i = 0; i < 100; i += 1) {
    if ((pvtTarget(d.root).textContent ?? '') === 'KLIK SEKARANG!') return;
    await d.advance(50);
  }
  throw new Error('stimulus PVT tidak muncul');
}

async function pvtTrial(d: Driver, label: string, reactMs: number): Promise<void> {
  await waitForStimulus(d);
  await d.rec.step(`${label} · stimulus`);
  await d.advance(reactMs);
  await d.clickEl(pvtTarget(d.root), `${label} · ketuk`);
}

async function playPvtCorrect(d: Driver): Promise<void> {
  await d.flushMount();
  await d.confirmAge();
  await d.click('Mulai Tes Reaksi', 'mulai PVT');
  for (let i = 1; i <= 2; i += 1) await pvtTrial(d, `latihan ${i}`, 180 + i * 7);
  for (let i = 1; i <= 10; i += 1) await pvtTrial(d, `percobaan ${i}`, 200 + i * 13);
}

async function playPvtWrong(d: Driver): Promise<void> {
  await d.flushMount();
  await d.confirmAge();
  await d.click('Mulai Tes Reaksi', 'mulai PVT');
  await d.clickEl(pvtTarget(d.root), 'latihan · terlalu cepat');
  await d.click('Lewati Latihan', 'lewati latihan');
  for (let i = 1; i <= 3; i += 1) {
    await d.advance(400);
    await d.clickEl(pvtTarget(d.root), `false start ${i}`);
  }
  for (let i = 1; i <= 10; i += 1) {
    await d.advance(4500);
    await d.advance(900 + i * 31);
    await d.clickEl(pvtTarget(d.root), i === 1 || i >= 9 ? `percobaan lambat ${i}` : undefined);
  }
}

function currentRecallSet(root: HTMLElement) {
  const words = [...root.querySelectorAll('span.rounded-xl.bg-sky-100')].map((s) => s.textContent);
  const set = RECALL_WORD_SETS.find((s) => s.targets.every((w, i) => w === words[i]));
  if (!set) throw new Error('set kata tidak dikenali');
  return set;
}

async function playRecall(d: Driver, correct: boolean): Promise<void> {
  await d.click('Mulai Tes Ingat 5 Kata', 'mulai memori');
  const set = currentRecallSet(d.root);
  await d.click('Sudah Hafal, Lanjut ke Soal Pengalih', 'lanjut pengalih');
  for (const [i, q] of set.mathDistractors.entries()) {
    const choice = correct ? q.answer : q.choices.find((c) => c !== q.answer)!;
    await d.click(String(choice), `pengalih ${i + 1}`);
  }
  const input = query<HTMLInputElement>(d.root, 'input[type="text"]')!;
  const typed = correct ? `${set.targets.join(', ')}; lain` : 'tidak ingat';
  await d.rec.step('ketik ingatan bebas', () => fireEvent.change(input, { target: { value: typed } }));
  const picks = correct ? set.targets : set.distractors;
  for (const w of picks) await d.click(w);
  if (correct) {
    await d.click(set.distractors[0]!, 'pilih pengecoh');
    await d.click(set.distractors[0]!, 'batal pengecoh');
  }
  await d.rec.step('rekognisi dipilih');
  await d.click('Simpan Jawaban Memori', 'simpan memori');
}

async function tapTrail(d: Driver, seq: readonly string[], gapMs: number, wrongFirst: boolean, tag: string) {
  for (const [i, label] of seq.entries()) {
    await d.advance(gapMs);
    if (wrongFirst) {
      const wrong = seq[(i + 2) % seq.length]!;
      await d.click(wrong, i < 2 ? `${tag} salah ${i + 1}` : undefined);
    }
    const last = i === seq.length - 1;
    await d.click(label, i < 2 || last ? `${tag} titik ${label}` : undefined);
  }
}

async function playTrailCorrect(d: Driver): Promise<void> {
  await d.flushMount();
  await d.confirmAge();
  await d.selectTask('Sambung Titik A');
  await d.click('Latihan 4 Titik', 'mulai latihan TMT-A');
  await tapTrail(d, ['1', '2', '3', '4'], 600, false, 'latihan A');
  await tapTrail(d, TMT_A_SEQ_15, 800, false, 'TMT-A');
  await d.selectTask('Sambung Titik B');
  await d.click('Mulai Sambung Titik B (16 Titik)', 'mulai TMT-B');
  await tapTrail(d, TMT_B_SEQ_16, 1100, false, 'TMT-B');
}

async function playTrailWrong(d: Driver): Promise<void> {
  await d.flushMount();
  await d.confirmAge();
  await d.selectTask('Sambung Titik B');
  await d.click('Latihan 4 Titik', 'mulai latihan TMT-B');
  await d.click('A', 'latihan salah ketuk');
  await d.click('Lewati Latihan', 'lewati latihan TMT-B');
  await tapTrail(d, TMT_B_SEQ_16, 12000, true, 'TMT-B');
}

function stroopInk(root: HTMLElement): number {
  const word = query<HTMLSpanElement>(root, 'span.text-4xl');
  if (!word) throw new Error('kata Stroop tidak ada');
  const probe = document.createElement('span');
  const idx = STROOP_COLORS.findIndex((c) => {
    probe.style.color = c.css;
    return probe.style.color === word.style.color;
  });
  if (idx < 0) throw new Error(`warna Stroop tidak dikenali: ${word.style.color}`);
  return idx;
}

async function playStroop(d: Driver, correct: boolean): Promise<void> {
  await d.flushMount();
  await d.confirmAge();
  await d.selectTask('Warna & Kata');
  await d.click('Mulai Tes Warna & Kata (Latihan + 24 Kali)', 'mulai Stroop');
  for (let i = 0; i < 27; i += 1) {
    await d.advance(650 + (i % 5) * 90);
    const ink = stroopInk(d.root);
    const pick = correct ? ink : (ink + 1) % STROOP_COLORS.length;
    const label = i < 4 || i === 26 ? `Stroop jawaban ${i + 1}` : undefined;
    await d.click(STROOP_COLORS[pick]!.label, label);
  }
}

async function readDigitSequence(d: Driver, record: boolean): Promise<string> {
  let seq = '';
  for (let guard = 0; guard < 12; guard += 1) {
    const box = query<HTMLDivElement>(d.root, 'div.h-28');
    if (!box) return seq;
    seq += box.textContent ?? '';
    await d.advance(950, record ? `digit tampil ${guard + 1}` : undefined);
  }
  throw new Error('urutan digit tidak selesai');
}

async function typeDigits(d: Driver, digits: string, label?: string): Promise<void> {
  for (const ch of digits) await d.click(ch);
  await d.click('Kirim', label);
}

async function playDigitSpan(d: Driver, correct: boolean): Promise<void> {
  await d.flushMount();
  await d.confirmAge();
  await d.selectTask('Ingat Angka');
  await d.click('Mulai Tes Ingat Angka', 'mulai Digit Span');
  for (let trial = 1; trial <= 40; trial += 1) {
    if (!d.has('Kirim') && !query(d.root, 'div.h-28')) {
      await d.rec.step('Digit Span selesai');
      return;
    }
    const backward = (d.root.textContent ?? '').includes('URUTAN MUNDUR');
    const seq = await readDigitSequence(d, trial === 1);
    const answer = backward ? [...seq].reverse().join('') : seq;
    const typed = correct ? answer : `${answer}1`;
    if (trial === 1) {
      await d.click(typed[0]!, 'digit ketik 1');
      await d.click('Hapus', 'digit hapus');
    }
    await typeDigits(d, typed, trial <= 2 || trial % 7 === 0 ? `digit kirim ${trial}` : undefined);
  }
  throw new Error('Digit Span tidak selesai');
}

function sdmtSymbolIndex(root: HTMLElement): number {
  const box = query<HTMLDivElement>(root, 'div.text-5xl');
  const idx = SDMT_SYMBOLS_9.findIndex((s) => s === box?.textContent);
  if (idx < 0) throw new Error('simbol SDMT tidak dikenali');
  return idx;
}

async function playSdmt(d: Driver, correct: boolean): Promise<void> {
  await d.flushMount();
  await d.confirmAge();
  await d.selectTask('Cocokkan Simbol');
  await d.click('Latihan (6 Item)', 'mulai latihan SDMT');
  for (let i = 1; i <= 6; i += 1) await d.click(String(i), i <= 2 || i === 6 ? `latihan SDMT ${i}` : undefined);
  for (let i = 1; i <= 80 && d.has('9'); i += 1) {
    const idx = sdmtSymbolIndex(d.root);
    const answer = correct ? idx + 1 : ((idx + 1) % 9) + 1;
    await d.click(String(answer), i <= 2 || i % 20 === 0 ? `SDMT jawaban ${i}` : undefined);
    await d.advance(correct ? 1700 : 2300);
  }
  await d.rec.step('SDMT waktu habis');
}

async function playSdmtTimeout(d: Driver): Promise<void> {
  await d.flushMount();
  await d.confirmAge();
  await d.selectTask('Cocokkan Simbol');
  await d.click('Mulai Tes Simbol (90 Detik)', 'mulai SDMT tanpa latihan');
  await d.advance(1000, 'tik 1 detik');
  await d.advance(59000, 'sisa 30 detik');
  await d.advance(29000, 'sisa 1 detik');
  await d.advance(1000, 'waktu habis');
  await d.advance(5000, 'sesudah waktu habis');
}

function canvas(root: HTMLElement): HTMLCanvasElement {
  const el = query<HTMLCanvasElement>(root, 'canvas');
  if (!el) throw new Error('kanvas jam tidak ada');
  return el;
}

async function stroke(d: Driver, points: Array<[number, number]>, label?: string): Promise<void> {
  const action = async () => {
    const [first, ...rest] = points;
    fireEvent.pointerDown(canvas(d.root), { clientX: first![0], clientY: first![1] });
    for (const [x, y] of rest) {
      await vi.advanceTimersByTimeAsync(40);
      fireEvent.pointerMove(canvas(d.root), { clientX: x, clientY: y });
    }
    fireEvent.pointerUp(canvas(d.root));
  };
  if (label) await d.rec.step(label, action);
  else await d.rec.run(action);
  await d.advance(300);
}

function arc(fromDeg: number, toDeg: number, steps: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = ((fromDeg + ((toDeg - fromDeg) * i) / steps) * Math.PI) / 180;
    out.push([Math.round(135 + 100 * Math.cos(a)), Math.round(135 + 100 * Math.sin(a))]);
  }
  return out;
}

async function playClock(d: Driver): Promise<void> {
  const rectSpy = vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 0, top: 0, right: 270, bottom: 270, width: 270, height: 270, x: 0, y: 0, toJSON: () => ({}),
  } as DOMRect);
  try {
    await d.flushMount();
    await d.confirmAge();
    await d.selectTask('Menggambar Jam');
    await d.rec.step('titik saja', () => {
      fireEvent.pointerDown(canvas(d.root), { clientX: 40, clientY: 40 });
      fireEvent.pointerUp(canvas(d.root));
    });
    await d.click('Analisis & Simpan Gambar Jam', 'simpan titik saja (galat tersembunyi)');
    await d.click('Bersihkan', 'bersihkan');
    await stroke(d, arc(0, 360, 24), 'goresan lingkaran');
    await stroke(d, [[135, 135], [120, 95], [110, 70]], 'goresan jarum jam');
    await stroke(d, [[200, 40], [220, 60]], 'goresan salah');
    await d.click('Batalkan Goresan', 'undo goresan');
    await stroke(d, [[135, 135], [170, 110], [200, 90]]);
    for (const [i, [x, y]] of [[135, 45], [225, 135], [135, 225], [45, 135]].entries()) {
      await stroke(d, [[x!, y!], [x! + 4, y! + 6]], i === 3 ? 'angka kuadran' : undefined);
    }
    const boxes = [...d.root.querySelectorAll<HTMLInputElement>('.border-t input[type="checkbox"]')];
    for (const [i, box] of boxes.entries()) await d.rec.step(`rubrik ${i + 1}`, () => fireEvent.click(box));
    await d.rec.step('rubrik 2 dilepas', () => fireEvent.click(boxes[1]!));
    await d.rec.step('rubrik 2 lagi', () => fireEvent.click(boxes[1]!));
    await d.click('Analisis & Simpan Gambar Jam', 'simpan gambar jam');
    await d.click('Ulangi Tes', 'ulangi tes gambar jam');
  } finally {
    rectSpy.mockRestore();
  }
}

// ----- skenario -----

export interface Scenario {
  name: string;
  setup?: () => void;
  play(d: Driver): Promise<void>;
}

export const SCENARIOS: Scenario[] = [
  {
    name: 'SSR awal, mount, demografi, dan riwayat',
    play: async (d) => {
      await d.flushMount();
      await d.click('Usia 60+', 'pilih usia 60+');
      await d.click('Pend. Dasar', 'pilih pendidikan dasar');
      await d.confirmAge();
      await d.rec.step('lepas centang usia', () => fireEvent.click(query(d.root, 'label input[type="checkbox"]')!));
      await d.click('Hapus', 'hapus riwayat sukses');
      measurementFake.use({ deleteMeasurementRecord: async () => Promise.reject(new Error('jaringan')) });
      await d.click('Hapus', 'hapus riwayat gagal');
      measurementFake.use({ listMeasurementRecords: async () => Promise.reject(new Error('Riwayat pengukuran belum dapat dimuat.')) });
      await d.click('Muat riwayat', 'muat riwayat galat Error');
      measurementFake.use({ listMeasurementRecords: async () => Promise.reject('bukan error') });
      await d.click('Muat riwayat', 'muat riwayat galat non-Error');
      measurementFake.use({ listMeasurementRecords: async () => HISTORY_B });
      await d.click('Muat riwayat', 'muat riwayat sukses');
      measurementFake.use({ listMeasurementRecords: async () => [] });
      await d.click('Muat riwayat', 'muat riwayat kosong');
    },
  },
  {
    name: 'riwayat gagal saat mount',
    setup: () => measurementFake.use({ listMeasurementRecords: async () => Promise.reject(new Error('offline')) }),
    play: async (d) => {
      await d.flushMount();
    },
  },
  { name: 'PVT benar semua sampai hasil', play: playPvtCorrect },
  { name: 'PVT salah semua (false start dan lambat)', play: playPvtWrong },
  {
    name: 'memori 5 kata benar semua lalu chat AI dan ulangi',
    play: async (d) => {
      await d.flushMount();
      await d.click('Usia 45-59', 'pilih usia 45-59');
      await d.click('Pend. Menengah', 'pilih pendidikan menengah');
      await d.confirmAge();
      await d.selectTask('Ingat 5 Kata');
      await playRecall(d, true);
      await d.click('Konsultasikan Hasil Ini ke Chat AI →', 'konsultasi chat AI');
      await d.click('Ulangi Tes', 'ulangi tes');
    },
  },
  {
    name: 'memori 5 kata salah semua (simpan tertunda)',
    play: async (d) => {
      const pending: { release?: () => void } = {};
      measurementFake.use({
        saveMeasurementRecord: (payload: MeasurementPayload) =>
          new Promise<MeasurementRecordDto>((resolve) => {
            pending.release = () => resolve({ ...payload, id: payload.id ?? 'tanpa-id' } as MeasurementRecordDto);
          }),
      });
      await d.flushMount();
      await d.confirmAge();
      await d.selectTask('Ingat 5 Kata');
      await playRecall(d, false);
      await d.rec.step('simpan selesai', () => pending.release?.());
    },
  },
  { name: 'TMT-A lalu TMT-B benar semua (rasio B/A)', play: playTrailCorrect },
  { name: 'TMT-B salah ketuk setiap titik', play: playTrailWrong },
  { name: 'Stroop benar semua', play: (d) => playStroop(d, true) },
  { name: 'Stroop salah semua', play: (d) => playStroop(d, false) },
  { name: 'Digit Span benar semua', play: (d) => playDigitSpan(d, true) },
  { name: 'Digit Span salah semua', play: (d) => playDigitSpan(d, false) },
  { name: 'SDMT latihan lalu benar semua sampai waktu habis', play: (d) => playSdmt(d, true) },
  { name: 'SDMT latihan lalu salah semua sampai waktu habis', play: (d) => playSdmt(d, false) },
  { name: 'SDMT timeout tanpa jawaban', play: playSdmtTimeout },
  { name: 'gambar jam: titik, goresan, undo, rubrik, simpan, ulangi', play: playClock },
  {
    name: 'keluar di tengah sesi (ganti tugas dan unmount)',
    play: async (d) => {
      await d.flushMount();
      await d.confirmAge();
      await d.click('Mulai Tes Reaksi', 'mulai PVT');
      await d.advance(4500, 'PVT stimulus');
      await d.selectTask('Ingat 5 Kata');
      await d.advance(5000, 'timer PVT tidak berjalan lagi');
      await d.click('Mulai Tes Ingat 5 Kata', 'mulai memori');
      await d.selectTask('Ingat Angka');
      await d.click('Mulai Tes Ingat Angka', 'mulai Digit Span');
      await d.advance(950, 'digit kedua');
      await d.selectTask('Cocokkan Simbol');
      await d.advance(5000, 'timer digit berhenti');
      await d.click('Mulai Tes Simbol (90 Detik)', 'mulai SDMT');
      await d.advance(3000, 'SDMT 3 detik');
      await d.selectTask('Warna & Kata');
      await d.advance(95000, 'timer SDMT berhenti');
      await d.click('Mulai Tes Warna & Kata (Latihan + 24 Kali)', 'mulai Stroop');
      await d.selectTask('Sambung Titik A');
      await d.click('Mulai Sambung Titik A (15 Titik)', 'mulai TMT-A');
      await d.selectTask('Sambung Titik B');
      await d.selectTask('Cocokkan Simbol');
      await d.click('Mulai Tes Simbol (90 Detik)', 'mulai SDMT lagi');
      await d.advance(2000);
      await d.rec.step('unmount di tengah SDMT', () => d.rec.unmount());
      await d.advance(95000, 'timer sesudah unmount');
    },
  },
  {
    name: 'galat simpan hasil lalu simpan ulang',
    setup: () =>
      measurementFake.use({
        saveMeasurementRecord: async () =>
          Promise.reject(new Error('Hasil belum tersimpan. Pastikan Anda masuk dan koneksi tersedia.')),
      }),
    play: async (d) => {
      await playDigitSpan(d, false);
      measurementFake.use({ saveMeasurementRecord: async () => Promise.reject('timeout') });
      await d.click('Simpan Ulang', 'simpan ulang galat non-Error');
      measurementFake.reset();
      await d.click('Simpan Ulang', 'simpan ulang sukses');
      await d.click('Ulangi Tes', 'ulangi tes');
    },
  },
];

export interface ScenarioOutput {
  ssr: string;
  steps: StepRecorder['steps'];
  calls: RecordedCall[];
  storage: { local: Record<string, string>; session: Record<string, string> };
}

function dumpStorage(storage: Storage): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key !== null) out[key] = storage.getItem(key) ?? '';
  }
  return out;
}

export async function runScenario(Screen: ComponentType, scenario: Scenario): Promise<ScenarioOutput> {
  calls.length = 0;
  uuidCounter = 0;
  measurementFake.reset();
  routerFake.reset();
  window.localStorage.clear();
  window.sessionStorage.clear();
  const restore = freezeEnvironment();
  let rec: StepRecorder | null = null;
  try {
    scenario.setup?.();
    const ssr = renderToString(<Screen />);
    rec = renderWithSteps(<Screen />);
    await scenario.play(new Driver(rec));
    return {
      ssr,
      steps: rec.steps,
      calls: [...calls],
      storage: { local: dumpStorage(window.localStorage), session: dumpStorage(window.sessionStorage) },
    };
  } finally {
    rec?.unmount();
    restore();
  }
}
