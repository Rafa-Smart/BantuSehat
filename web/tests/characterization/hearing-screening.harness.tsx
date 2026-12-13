// Harness characterization tes pendengaran (Task 6). Mengunci SSR, langkah DOM, panggilan ke
// `@/data/measurements/measurement-client`, rekaman Web Audio / speechSynthesis, dan isi storage.
// Layar dimuat dinamis oleh berkas tes SETELAH `vi.mock` terpasang (factory mock mengimpor modul ini).
import { act, fireEvent } from '@testing-library/react';
import type { ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { vi } from 'vitest';
import type { MeasurementPayload, MeasurementRecordDto } from '@/data/measurements/measurement-client';
import { DigitsInNoiseSession } from '@/domain/services/digits-in-noise';
import { freezeEnvironment } from './support/deterministic-env';
import { renderWithSteps, type StepRecorder } from './support/dom-steps';
import { createRecordingFake, type RecordedCall } from './support/recording-fake';

export const calls: RecordedCall[] = [];
let uuidCounter = 0;

function log(fn: string, ...args: unknown[]): void {
  calls.push({ fn, args: args.map((a) => (a === undefined ? null : JSON.parse(JSON.stringify(a)))) });
}

// ----- Web Audio palsu: setiap node mencatat parameter ke log bersama -----

class FakeParam {
  constructor(private readonly name: string) {}
  value = 0;
  setValueAtTime(v: number, t: number): void {
    log(`audio.${this.name}.setValueAtTime`, round(v), round(t));
  }
  exponentialRampToValueAtTime(v: number, t: number): void {
    log(`audio.${this.name}.exponentialRamp`, round(v), round(t));
  }
}

function round(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

class FakeNode {
  connect(target: unknown): unknown {
    log('audio.connect', (this as { kind?: string }).kind ?? 'node', (target as { kind?: string }).kind ?? 'node');
    return target;
  }
}

class FakeOscillator extends FakeNode {
  kind = 'oscillator';
  type = '';
  frequency = new FakeParam('osc.frequency');
  onended: (() => void) | null = null;
  start(t: number): void {
    log('audio.osc.start', round(t), this.type);
  }
  stop(t: number): void {
    log('audio.osc.stop', round(t));
    setTimeout(() => this.onended?.(), t * 1000);
  }
}

class FakeGain extends FakeNode {
  kind = 'gain';
  gain = new FakeParam('gain');
}

class FakePanner extends FakeNode {
  kind = 'panner';
  pan = new FakeParam('pan');
}

class FakeFilter extends FakeNode {
  kind = 'filter';
  type = '';
  frequency = { value: 0 };
  Q = { value: 0 };
}

class FakeBufferSource extends FakeNode {
  kind = 'buffer-source';
  buffer: { length: number } | null = null;
  onended: (() => void) | null = null;
  start(): void {
    log('audio.noise.start', this.buffer?.length ?? 0);
  }
  stop(): void {
    log('audio.noise.stop');
  }
}

export interface AudioFlags {
  panner: boolean;
  suspended: boolean;
}
export const audioFlags: AudioFlags = { panner: true, suspended: false };

class FakeAudioContext {
  currentTime = 0;
  sampleRate = 4000;
  state = audioFlags.suspended ? 'suspended' : 'running';
  destination = { kind: 'destination' };
  constructor() {
    log('audio.ctor');
  }
  resume(): Promise<void> {
    log('audio.resume');
    return Promise.resolve();
  }
  close(): Promise<void> {
    log('audio.close');
    return Promise.resolve();
  }
  createOscillator(): FakeOscillator {
    return new FakeOscillator();
  }
  createGain(): FakeGain {
    return new FakeGain();
  }
  createBiquadFilter(): FakeFilter {
    return new FakeFilter();
  }
  createBuffer(channels: number, length: number, rate: number): unknown {
    log('audio.createBuffer', channels, length, rate);
    const data = new Float32Array(length);
    return {
      length,
      getChannelData: () => data,
      get checksum() {
        return data.reduce((a, b) => a + b, 0);
      },
    };
  }
  createBufferSource(): FakeBufferSource {
    return new FakeBufferSource();
  }
}

let lastNoiseBuffer: { length: number } | null = null;
const originalCreateBuffer = FakeAudioContext.prototype.createBuffer;
FakeAudioContext.prototype.createBuffer = function (this: FakeAudioContext, c: number, l: number, r: number) {
  const buf = originalCreateBuffer.call(this, c, l, r) as { length: number; checksum: number };
  lastNoiseBuffer = buf;
  return buf;
};
const originalStart = FakeBufferSource.prototype.start;
FakeBufferSource.prototype.start = function (this: FakeBufferSource) {
  originalStart.call(this);
  const sum = (lastNoiseBuffer as unknown as { checksum?: number } | null)?.checksum ?? 0;
  log('audio.noise.checksum', round(sum));
};

function installAudio(withContext: boolean): () => void {
  const w = window as unknown as Record<string, unknown>;
  const saved = { audio: w.AudioContext, webkit: w.webkitAudioContext, speech: w.speechSynthesis, utter: w.SpeechSynthesisUtterance };
  if (withContext) {
    const Ctor = class extends FakeAudioContext {
      createStereoPanner(): FakePanner {
        return new FakePanner();
      }
    };
    if (!audioFlags.panner) delete (Ctor.prototype as unknown as Record<string, unknown>).createStereoPanner;
    w.AudioContext = Ctor;
  } else {
    delete w.AudioContext;
    delete w.webkitAudioContext;
  }
  w.speechSynthesis = {
    cancel: () => log('speech.cancel'),
    speak: (u: { text: string; lang: string; rate: number }) => log('speech.speak', u.text, u.lang, u.rate),
  };
  w.SpeechSynthesisUtterance = class {
    onend: (() => void) | null = null;
    lang = '';
    rate = 1;
    constructor(readonly text: string) {}
  };
  return () => {
    w.AudioContext = saved.audio;
    w.webkitAudioContext = saved.webkit;
    w.speechSynthesis = saved.speech;
    w.SpeechSynthesisUtterance = saved.utter;
  };
}

// ----- fake data/measurement -----

function record(id: string, instrument: string, result: Record<string, unknown>, day: number): MeasurementRecordDto {
  return {
    id,
    instrument_id: instrument,
    source_type: 'x',
    measured_at: `2026-01-${String(day).padStart(2, '0')}T08:30:00.000Z`,
    quality_status: 'indicative',
    result,
  };
}

const PURE_ROWS = [
  record('p-1', 'hearing_screening', { right_heard_hz: [250, 500, 1000], left_heard_hz: [250] }, 14),
  record('p-2', 'hearing_screening', {}, 13),
];
const DIN_ROWS = [record('d-1', 'digits_in_noise', { indicative_score_0_100: 72, srt_rel_db: -3.5 }, 12), record('d-2', 'digits_in_noise', {}, 11)];
const TIN_ROWS = [
  record('t-1', 'tinnitus_screening', { has_tinnitus: true, matched_hz: 4000, thi_score: 36 }, 10),
  record('t-2', 'tinnitus_screening', { has_tinnitus: true }, 9),
  record('t-3', 'tinnitus_screening', { has_tinnitus: false }, 8),
];

async function listByInstrument(instrument: string): Promise<MeasurementRecordDto[]> {
  if (instrument === 'hearing_screening') return PURE_ROWS;
  if (instrument === 'digits_in_noise') return DIN_ROWS;
  return TIN_ROWS;
}

export const measurementFake = createRecordingFake(
  'measurement-client',
  {
    createUuidV4: (): string => {
      uuidCounter += 1;
      return `uuid-${uuidCounter}`;
    },
    listMeasurementRecords: async (instrument: string): Promise<MeasurementRecordDto[]> => listByInstrument(instrument),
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

function buttonStartingWith(root: HTMLElement, prefix: string): HTMLButtonElement {
  const found = [...root.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim().startsWith(prefix));
  if (!found) throw new Error(`tombol berawalan "${prefix}" tidak ditemukan`);
  return found;
}

class Driver {
  constructor(readonly rec: StepRecorder) {}

  get root(): HTMLElement {
    return this.rec.container;
  }

  has(text: string): boolean {
    return buttons(this.root, text).length > 0;
  }

  async click(text: string, label?: string, index = 0): Promise<void> {
    const action = () => fireEvent.click(button(this.root, text, index));
    if (label) await this.rec.step(label, action);
    else await this.rec.run(action);
  }

  async clickStarting(prefix: string, label?: string): Promise<void> {
    const action = () => fireEvent.click(buttonStartingWith(this.root, prefix));
    if (label) await this.rec.step(label, action);
    else await this.rec.run(action);
  }

  async checkbox(index: number, label?: string): Promise<void> {
    const box = this.root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[index];
    if (!box) throw new Error(`checkbox #${index} tidak ada`);
    const action = () => fireEvent.click(box);
    if (label) await this.rec.step(label, action);
    else await this.rec.run(action);
  }

  async advance(ms: number, label?: string): Promise<void> {
    const action = () => vi.advanceTimersByTimeAsync(ms);
    if (label) await this.rec.step(label, action);
    else await this.rec.run(action);
  }

  async flushMount(): Promise<void> {
    await this.rec.step('riwayat mount selesai');
  }
}

// ----- alur -----

async function preparePureTone(d: Driver): Promise<void> {
  await d.flushMount();
  await d.click('Uji Stereo Telinga Kanan (1000 Hz)', 'uji stereo');
  await d.advance(800, 'nada stereo selesai');
  await d.click('Terdengar di Kanan', 'stereo kanan ok');
  await d.checkbox(0);
  await d.checkbox(1, 'kedua checkbox dicentang');
  await d.click('Mulai Skrining Telinga Kanan', 'mulai tes nada murni');
}

/** Jawab terus sampai tombol respons hilang. `answer(i)` menentukan jawaban ke-i. */
async function runPureToneResponses(d: Driver, answer: (i: number) => boolean, playEvery: number): Promise<void> {
  for (let i = 0; i < 200 && d.has('Terdengar'); i += 1) {
    if (i % playEvery === 0) {
      await d.clickStarting('Putar Nada');
      // Rekam di 755 ms (setelah catch trial 750 ms, sebelum nada 800 ms selesai) untuk 6 putaran pertama.
      if (i < 6 * playEvery) await d.advance(755, `putar ${i} · 755 ms`);
      else await d.advance(755);
      await d.advance(145);
    }
    await d.click(answer(i) ? 'Terdengar' : 'Tidak Terdengar');
  }
}

async function answerDin(d: Driver, shadow: DigitsInNoiseSession, correct: boolean, label: string): Promise<void> {
  await d.click('Putar Derau + 3 Angka');
  await d.advance(3200);
  const triplet = shadow.currentTriplet;
  const entered = correct ? triplet : triplet.split('').map((c) => String((Number(c) + 5) % 10)).join('');
  for (const digit of entered) await d.click(digit);
  shadow.submitResponse(entered);
  await d.click('Kirim');
  if (label) await d.rec.step(label);
}

async function playDin(d: Driver, correct: boolean): Promise<void> {
  await d.flushMount();
  await d.click('Digits-in-Noise', 'tab DIN');
  await d.click('Mulai Tes Digits-in-Noise (12 Triplet)', 'mulai DIN');
  const shadow = new DigitsInNoiseSession(Date.now() % 10000);
  await answerDin(d, shadow, correct, 'triplet 1 dijawab');
  await d.click('0', 'angka 0 tanpa input dibatasi');
  await d.click('Hapus', 'hapus angka');
  await d.click('Hapus');
  while (d.has('Kirim')) await answerDin(d, shadow, correct, '');
  await d.rec.step('hasil DIN');
}

async function answerAllThi(d: Driver, choice: string): Promise<void> {
  for (let page = 0; page < 5; page += 1) {
    const rows = [...d.root.querySelectorAll('button')].filter((b) => (b.textContent ?? '').trim() === choice);
    for (const row of rows) await d.rec.run(() => fireEvent.click(row));
    if (page < 4) await d.click('Berikutnya');
  }
}

// ----- skenario -----

export interface Scenario {
  name: string;
  /** Pasang Web Audio palsu? Bawaan ya. */
  audio?: boolean;
  setup?: () => void;
  play: (d: Driver) => Promise<void>;
}

export const SCENARIOS: Scenario[] = [
  {
    name: 'SSR awal, persiapan, stereo, dan pindah tab',
    play: async (d) => {
      await d.flushMount();
      await d.click('Uji Stereo Telinga Kanan (1000 Hz)', 'uji stereo');
      await d.advance(800, 'nada stereo selesai');
      await d.click('Di Kiri (Terbalik)', 'stereo terbalik');
      await d.click('Kedua Telinga (Mono)', 'stereo mono');
      await d.click('Terdengar di Kanan', 'stereo kanan ok');
      await d.checkbox(0, 'headphone dicentang');
      await d.checkbox(1, 'ruangan dicentang');
      await d.checkbox(0, 'headphone dilepas');
      await d.click('Digits-in-Noise', 'tab DIN');
      await d.click('Tinnitus & THI-25', 'tab tinnitus');
      await d.click('Nada Murni (HW)', 'kembali ke nada murni');
    },
  },
  {
    name: 'AudioContext tidak tersedia',
    audio: false,
    play: async (d) => {
      await d.flushMount();
      await d.click('Uji Stereo Telinga Kanan (1000 Hz)', 'uji stereo tanpa AudioContext');
      await d.checkbox(0);
      await d.checkbox(1);
      await d.click('Mulai Skrining Telinga Kanan', 'mulai tanpa AudioContext');
      await d.clickStarting('Putar Nada', 'putar nada tanpa AudioContext');
      await d.click('Digits-in-Noise', 'tab DIN');
      await d.click('Mulai Tes Digits-in-Noise (12 Triplet)', 'mulai DIN');
      await d.click('Putar Derau + 3 Angka', 'putar DIN tanpa AudioContext');
      await d.advance(3200, 'timer DIN selesai');
      await d.click('Tinnitus & THI-25', 'tab tinnitus');
      await d.checkbox(0, 'tinnitus dicentang');
      await d.clickStarting('Putar 1×', 'putar tinnitus tanpa AudioContext');
    },
  },
  {
    name: 'AudioContext suspended tanpa stereo panner',
    setup: () => {
      audioFlags.panner = false;
      audioFlags.suspended = true;
    },
    play: async (d) => {
      await d.flushMount();
      await d.click('Uji Stereo Telinga Kanan (1000 Hz)', 'uji stereo tanpa panner');
      await d.advance(800, 'nada selesai');
    },
  },
  {
    name: 'nada murni: semua terdengar sampai hasil, simpan, dan ulang',
    play: async (d) => {
      await preparePureTone(d);
      await runPureToneResponses(d, () => true, 1);
      await d.rec.step('hasil nada murni');
      await d.click('Ulangi Tes', 'ulangi tes');
    },
  },
  {
    name: 'nada murni: tidak terdengar dan catch trial',
    play: async (d) => {
      await preparePureTone(d);
      await runPureToneResponses(d, () => false, 3);
      await d.rec.step('hasil tidak terdengar');
    },
  },
  {
    name: 'nada murni: jawaban campuran tanpa stereo terverifikasi',
    play: async (d) => {
      await d.flushMount();
      await d.checkbox(0);
      await d.checkbox(1);
      await d.click('Mulai Skrining Telinga Kanan', 'mulai tanpa cek stereo');
      await runPureToneResponses(d, (i) => i % 3 !== 0, 2);
      await d.rec.step('hasil campuran');
    },
  },
  {
    name: 'nada murni: simpan gagal lalu coba lagi',
    play: async (d) => {
      await preparePureTone(d);
      measurementFake.use({ saveMeasurementRecord: async () => Promise.reject(new Error('server mati')) });
      await runPureToneResponses(d, () => true, 100);
      await d.rec.step('hasil dengan galat simpan');
      measurementFake.use({ saveMeasurementRecord: async () => Promise.reject('bukan error') });
      await d.click('Simpan Ulang', 'simpan ulang galat non-Error');
      measurementFake.reset();
      await d.click('Simpan Ulang', 'simpan ulang sukses');
    },
  },
  {
    name: 'DIN: semua benar sampai hasil',
    play: async (d) => playDin(d, true),
  },
  {
    name: 'DIN: semua salah sampai hasil dan simpan gagal',
    play: async (d) => {
      measurementFake.use({ saveMeasurementRecord: async () => Promise.reject(new Error('gagal simpan DIN')) });
      await playDin(d, false);
      measurementFake.reset();
      await d.click('Simpan Ulang', 'simpan ulang DIN');
      await d.click('Ulangi Tes', 'ulangi DIN');
    },
  },
  {
    name: 'tinnitus: tanpa keluhan, simpan, dan ulang',
    play: async (d) => {
      await d.flushMount();
      await d.click('Tinnitus & THI-25', 'tab tinnitus');
      await d.click('Simpan & Lihat Hasil Tinnitus', 'simpan tanpa tinnitus');
      await d.rec.step('hasil tanpa tinnitus');
      await d.click('Ulangi Tes', 'ulangi');
    },
  },
  {
    name: 'tinnitus: pitch, sisi telinga, THI-25 lengkap, hasil',
    play: async (d) => {
      await d.flushMount();
      await d.click('Tinnitus & THI-25', 'tab tinnitus');
      await d.checkbox(0, 'ada tinnitus');
      const slider = d.root.querySelector<HTMLInputElement>('input[type="range"]')!;
      await d.rec.step('geser pitch', () => fireEvent.change(slider, { target: { value: '10' } }));
      await d.click('1000 Hz', 'preset 1000 Hz');
      await d.click('Kiri', 'sisi kiri');
      await d.click('Kanan', 'sisi kanan');
      await d.click('Keduanya', 'sisi keduanya');
      await d.clickStarting('Cek 0.5×', 'cek 0.5×');
      await d.clickStarting('Putar 1×', 'putar 1×');
      await d.clickStarting('Cek 2×', 'cek 2×');
      await d.click('Sebelumnya');
      await d.click('Berikutnya', 'halaman 2');
      await d.click('Sebelumnya', 'halaman 1');
      await d.rec.step('belum lengkap, simpan dinonaktifkan');
      await answerAllThi(d, 'Kadang (2)');
      await d.rec.step('semua terjawab');
      await d.click('Simpan & Lihat Hasil Tinnitus', 'simpan tinnitus');
      await d.rec.step('hasil tinnitus');
      await d.click('Ulangi Tes', 'ulangi');
    },
  },
  {
    name: 'tinnitus: THI berat dan simpan gagal',
    play: async (d) => {
      await d.flushMount();
      await d.click('Tinnitus & THI-25', 'tab tinnitus');
      await d.checkbox(0, 'ada tinnitus');
      await answerAllThi(d, 'Ya (4)');
      measurementFake.use({ saveMeasurementRecord: async () => Promise.reject(new Error('jaringan putus')) });
      await d.click('Simpan & Lihat Hasil Tinnitus', 'simpan gagal');
      await d.rec.step('hasil dengan galat');
      measurementFake.reset();
      await d.click('Simpan Ulang', 'simpan ulang');
    },
  },
  {
    name: 'tinnitus: THI ringan',
    play: async (d) => {
      await d.flushMount();
      await d.click('Tinnitus & THI-25', 'tab tinnitus');
      await d.checkbox(0);
      await answerAllThi(d, 'Tidak (0)');
      await d.click('Simpan & Lihat Hasil Tinnitus', 'simpan ringan');
      await d.rec.step('hasil ringan');
    },
  },
  {
    name: 'riwayat: hapus dan muat ulang',
    play: async (d) => {
      await d.flushMount();
      await d.click('Hapus', 'hapus riwayat nada murni', 0);
      measurementFake.use({ deleteMeasurementRecord: async () => Promise.reject(new Error('x')) });
      await d.click('Hapus', 'hapus riwayat gagal');
      measurementFake.use({ listMeasurementRecords: async () => Promise.reject(new Error('riwayat gagal dimuat')) });
      await d.click('Muat ulang', 'muat ulang galat Error');
      measurementFake.use({ listMeasurementRecords: async () => Promise.reject('bukan error') });
      await d.click('Muat ulang', 'muat ulang galat non-Error');
      measurementFake.use({ listMeasurementRecords: async () => [] });
      await d.click('Muat ulang', 'muat ulang kosong');
    },
  },
  {
    name: 'riwayat: galat saat mount diabaikan',
    setup: () => measurementFake.use({ listMeasurementRecords: async () => Promise.reject(new Error('offline')) }),
    play: async (d) => {
      await d.flushMount();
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
  audioFlags.panner = true;
  audioFlags.suspended = false;
  window.localStorage.clear();
  window.sessionStorage.clear();
  const restore = freezeEnvironment();
  // `setup` lebih dulu: `installAudio` membaca `audioFlags` (mis. tanpa stereo panner) saat dipasang.
  let restoreAudio: (() => void) | null = null;
  let rec: StepRecorder | null = null;
  try {
    scenario.setup?.();
    restoreAudio = installAudio(scenario.audio !== false);
    const ssr = renderToString(<Screen />);
    rec = renderWithSteps(<Screen />);
    await scenario.play(new Driver(rec));
    // Unmount adalah langkah akhir yang direkam: pembersihan (audio.close, speech.cancel) masuk ke `calls`.
    const mounted = rec;
    log('harness.unmount');
    await act(async () => {
      mounted.unmount();
    });
    return {
      ssr,
      steps: rec.steps,
      calls: [...calls],
      storage: { local: dumpStorage(window.localStorage), session: dumpStorage(window.sessionStorage) },
    };
  } finally {
    rec?.unmount();
    restoreAudio?.();
    restore();
  }
}
