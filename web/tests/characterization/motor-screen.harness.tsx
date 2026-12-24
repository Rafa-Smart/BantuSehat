// Harness characterization layar tes gerak & tremor (Task 9). Mengunci SSR, alur Ketuk Jari sampai hasil,
// alur Gambar Spiral (kanan, kiri, asimetri, terlalu cepat), simpan gagal lalu ulangi, riwayat (kosong, berisi,
// hapus, galat), Metodologi, hasil -> Chat AI / salin ringkasan, dan unmount saat tapping / saat simpan tertunda.
//
// Izin sensor (Review Focus 3): N/A. Layar ini TIDAK memakai API izin sensor sama sekali; pengukuran Romberg
// (sensor IMU) hanya berupa banner "tersedia di Android" dan riwayat dari server. Bukti grep di laporan task:
// `grep -rnE "requestPermission|DeviceMotion|DeviceOrientation|Accelerometer|Gyroscope" src` tidak menemukan apa pun
// di motor/, hanya `Notification.requestPermission` di data/notifications. Yang dipakai layar ini: kanvas 2D
// (getContext), pointer capture, getBoundingClientRect, Date.now, setInterval, dan clipboard. Semuanya dipasang
// sebagai fake perekam SETELAH `setup()`.
import { act, fireEvent } from '@testing-library/react';
import type { ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { vi } from 'vitest';
import type { MeasurementRecordDto } from '@/data/measurements/measurement-client';
import { freezeEnvironment } from './support/deterministic-env';
import { renderWithSteps, type StepRecorder } from './support/dom-steps';
import { sha1 } from './support/golden';
import { createRecordingFake, type RecordedCall } from './support/recording-fake';
import { ScreenDriver } from './support/screen-driver';

export const calls: RecordedCall[] = [];

function log(fn: string, ...args: unknown[]): void {
  calls.push({ fn, args: args.map((a) => (a === undefined ? null : JSON.parse(JSON.stringify(a)))) });
}

// ----- keadaan skenario (diisi `setup`, dibaca fake) -----

interface ScenarioState {
  lists: Record<string, MeasurementRecordDto[]>;
  /** Giliran list yang gagal: nilai penolakan, atau null bila tidak gagal. */
  listFailures: unknown[];
  saveFailures: unknown[];
  deleteFails: boolean;
  saveGate: Promise<void> | null;
  pointerCaptureThrows: boolean;
  clipboardFails: boolean;
}

function freshState(): ScenarioState {
  return {
    lists: {},
    listFailures: [],
    saveFailures: [],
    deleteFails: false,
    saveGate: null,
    pointerCaptureThrows: false,
    clipboardFails: false,
  };
}

let state = freshState();
let uuidCounter = 0;

function record(id: string, instrument: string, measuredAt: string, result: Record<string, unknown>): MeasurementRecordDto {
  return { id, instrument_id: instrument, source_type: 'x', measured_at: measuredAt, quality_status: 'indicative', result };
}

export const FILLED_LISTS: Record<string, MeasurementRecordDto[]> = {
  spiral_drawing: [
    record('sp-1', 'spiral_drawing', '2026-01-14T08:30:00.000Z', { hand_side: 'right', mean_radial_error_px: 7.4, dominant_tremor_hz: 5.2 }),
  ],
  finger_tapping: [
    record('ft-1', 'finger_tapping', '2026-01-13T07:15:00.000Z', { hand_side: 'left', total_taps: 41, frequency_hz: 4.1 }),
    record('ft-2', 'finger_tapping', '2026-01-12T07:15:00.000Z', {}),
  ],
  balance_romberg: [
    record('rb-1', 'balance_romberg', '2026-01-15T01:00:00.000Z', { romberg_ratio: 1.8, eyes_closed_area95: 3.2 }),
    record('xx-1', 'unknown_tool', '2026-01-11T01:00:00.000Z', { hand_side: 'left' }),
  ],
};

export const measurementFake = createRecordingFake(
  'measurements',
  {
    createUuidV4: (): string => {
      uuidCounter += 1;
      return `uuid-${uuidCounter}`;
    },
    listMeasurementRecords: async (instrument?: string, _limit?: number): Promise<MeasurementRecordDto[]> => {
      if (state.listFailures.length > 0) throw state.listFailures.shift();
      return [...(state.lists[instrument ?? ''] ?? [])];
    },
    saveMeasurementRecord: async (_payload: unknown): Promise<MeasurementRecordDto> => {
      if (state.saveGate) await state.saveGate;
      if (state.saveFailures.length > 0) throw state.saveFailures.shift();
      return record('saved', 'x', '2026-01-15T02:00:00.000Z', {});
    },
    deleteMeasurementRecord: async (_id: string): Promise<void> => {
      if (state.deleteFails) throw new Error('hapus ditolak');
    },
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

// ----- fake API browser (dipasang setelah `setup`) -----

const canvasOps: string[] = [];

function flushCanvas(): void {
  if (canvasOps.length === 0) return;
  log('canvas.draw', { ops: canvasOps.length, digest: sha1(canvasOps.join('|')) });
  canvasOps.length = 0;
}

const canvasContext = new Proxy({} as Record<string, unknown>, {
  get(_target, name: string) {
    return (...args: unknown[]) => {
      if (name === 'clearRect') {
        flushCanvas();
        log('canvas.clear');
      }
      canvasOps.push(`${name}(${args.join(',')})`);
    };
  },
  set(_target, name: string, value: unknown) {
    canvasOps.push(`${name}=${String(value)}`);
    return true;
  },
});

function installGlobals(): () => void {
  const canvasProto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  const originals = {
    getContext: canvasProto.getContext,
    getBoundingClientRect: canvasProto.getBoundingClientRect,
    setPointerCapture: canvasProto.setPointerCapture,
  };
  canvasOps.length = 0;
  canvasProto.getContext = () => canvasContext;
  canvasProto.getBoundingClientRect = () => ({ left: 0, top: 0, width: 264, height: 264, right: 264, bottom: 264, x: 0, y: 0 });
  canvasProto.setPointerCapture = (pointerId: number) => {
    log('canvas.setPointerCapture', pointerId);
    if (state.pointerCaptureThrows) throw new Error('pointer capture ditolak');
  };
  const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (value: string) => {
        log('clipboard.writeText', value);
        if (state.clipboardFails) throw new Error('clipboard ditolak');
      },
    },
  });
  return () => {
    for (const [key, value] of Object.entries(originals)) {
      if (value) canvasProto[key] = value;
      else delete canvasProto[key];
    }
    if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor);
    else delete (navigator as unknown as { clipboard?: unknown }).clipboard;
  };
}

// ----- driver -----

function spiralPoint(i: number): { clientX: number; clientY: number; pointerId: number } {
  const theta = i * 0.4;
  const r = 8 + 6 * theta + (i % 3) * 4;
  return { clientX: 132 + r * Math.cos(theta), clientY: 132 + r * Math.sin(theta), pointerId: 1 };
}

class Driver extends ScreenDriver {
  canvas(): HTMLCanvasElement {
    const found = this.root.querySelector('canvas');
    if (!found) throw new Error('kanvas tidak ada');
    return found;
  }

  async stroke(points: number, stepMs: number, label?: string): Promise<void> {
    const canvas = this.canvas();
    await this.rec.run(() => fireEvent.pointerDown(canvas, spiralPoint(0)));
    for (let i = 1; i < points; i += 1) {
      await this.rec.run(async () => {
        await vi.advanceTimersByTimeAsync(stepMs);
        fireEvent.pointerMove(canvas, spiralPoint(i));
      });
    }
    await this.act(() => fireEvent.pointerUp(canvas, spiralPoint(points)), label);
  }

  /** Ketuk berselang-seling mulai dari KOTAK KIRI; `gaps` = jeda ms sebelum tiap ketukan. */
  async taps(gaps: number[], label?: string): Promise<void> {
    let pad = 0;
    for (const [index, gap] of gaps.entries()) {
      const isLast = index === gaps.length - 1;
      const run = async () => {
        await vi.advanceTimersByTimeAsync(gap);
        const button = [...this.root.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim() === (pad === 0 ? 'KOTAK KIRI' : 'KOTAK KANAN'));
        if (!button) throw new Error('pad tidak ada');
        fireEvent.click(button);
        pad = pad === 0 ? 1 : 0;
      };
      if (isLast && label) await this.rec.step(label, run);
      else await this.rec.run(run);
    }
  }

  async flushCanvasLog(): Promise<void> {
    await this.rec.run(() => flushCanvas());
  }
}

// ----- skenario -----

export interface Scenario {
  name: string;
  setup?: () => void;
  play: (d: Driver) => Promise<void>;
  /** Berjalan SETELAH unmount (jam palsu tetap aktif); apa pun yang terjadi dicatat di `calls` dan `post`. */
  afterUnmount?: () => Promise<void>;
}

const FAST_TAPS = [300, 280, 310, 290, 300, 280, 320, 290, 300, 280, 310, 290];
const SLOW_TAPS = [800, 900, 850, 1200];

export const SCENARIOS: Scenario[] = [
  {
    name: 'SSR, metodologi, tab, tangan, dan riwayat kosong',
    play: async (d) => {
      await d.flushMount();
      await d.click('Cara Kerja & Sumber', 'buka metodologi');
      await d.click('Tutup Penjelasan', 'tutup metodologi');
      await d.click('Tangan Kiri', 'pilih tangan kiri spiral');
      await d.click('Ketuk Jari (10 Detik)', 'tab finger tapping');
      await d.click('Tangan Kiri', 'pilih tangan kiri tapping');
      await d.click('Gambar Spiral', 'kembali ke tab spiral');
      await d.click('Muat riwayat', 'muat ulang riwayat kosong');
    },
  },
  {
    name: 'riwayat berisi, hapus berhasil, dan hapus gagal',
    setup: () => {
      state.lists = FILLED_LISTS;
    },
    play: async (d) => {
      await d.flushMount();
      await d.click('Hapus', 'hapus riwayat pertama berhasil', 0);
      await d.emit('hapus yang sama diulang gagal', () => {
        state.deleteFails = true;
      });
      await d.click('Hapus', 'hapus riwayat berikutnya gagal', 0);
      await d.click('Muat riwayat', 'muat ulang riwayat');
    },
  },
  {
    name: 'riwayat gagal dimuat (Error dan non-Error) lalu berhasil',
    setup: () => {
      state.lists = FILLED_LISTS;
      state.listFailures = [new Error('Riwayat pengukuran belum dapat dimuat.')];
    },
    play: async (d) => {
      await d.flushMount();
      await d.emit('siapkan galat non-Error', () => {
        state.listFailures = ['gagal mentah'];
      });
      await d.click('Muat riwayat', 'muat ulang gagal non-Error');
      await d.click('Muat riwayat', 'muat ulang berhasil');
    },
  },
  {
    name: 'finger tapping tangan kanan: ketukan, hasil, simpan, salin, konsultasi AI, dan ulangi',
    setup: () => {
      state.lists = FILLED_LISTS;
    },
    play: async (d) => {
      await d.flushMount();
      await d.click('Ketuk Jari (10 Detik)', 'tab finger tapping');
      await d.click('Mulai Ketuk Jari 10 Detik (Kanan)', 'mulai tapping');
      await d.click('KOTAK KANAN', 'pad salah diabaikan');
      await d.taps(FAST_TAPS, 'dua belas ketukan bergantian');
      await d.advance(1000, 'detik berjalan');
      await d.advance(9000, 'waktu habis, hasil tersimpan');
      await d.click('Salin Ringkasan', 'salin ringkasan');
      await d.advance(2000, 'label salin kembali');
      await d.click('Konsultasikan Hasil Ini ke Chat AI →', 'konsultasi ke Chat AI');
      await d.click('Ulangi Tes', 'ulangi tes');
      await d.click('Gambar Spiral', 'ganti tab saat tapping berjalan');
      await d.click('Ketuk Jari (10 Detik)', 'kembali ke tab tapping');
    },
  },
  {
    name: 'finger tapping dua tangan: asimetri dan hasil sedikit ketukan',
    play: async (d) => {
      await d.flushMount();
      await d.click('Ketuk Jari (10 Detik)', 'tab finger tapping');
      await d.click('Mulai Ketuk Jari 10 Detik (Kanan)', 'mulai kanan');
      await d.taps(FAST_TAPS);
      await d.advance(10_000, 'hasil kanan');
      await d.click('Tangan Kiri', 'pilih tangan kiri');
      await d.click('Mulai Ketuk Jari 10 Detik (Kiri)', 'mulai kiri');
      await d.taps(SLOW_TAPS);
      await d.advance(10_000, 'hasil kiri dengan asimetri');
      await d.click('Kanan ✓', 'pilih kembali kanan yang sudah selesai');
    },
  },
  {
    name: 'finger tapping tanpa ketukan: hasil kosong tersimpan',
    play: async (d) => {
      await d.flushMount();
      await d.click('Ketuk Jari (10 Detik)', 'tab finger tapping');
      await d.click('Mulai Ketuk Jari 10 Detik (Kanan)', 'mulai tapping');
      await d.advance(10_000, 'waktu habis tanpa ketukan');
    },
  },
  {
    name: 'spiral kanan lalu kiri: hasil, ulangi gambar, dan asimetri',
    setup: () => {
      state.lists = FILLED_LISTS;
    },
    play: async (d) => {
      await d.flushMount();
      await d.stroke(14, 60, 'gambar spiral kanan');
      await d.flushCanvasLog();
      await d.click('Ulangi Gambar', 'ulangi gambar');
      await d.stroke(45, 40, 'gambar ulang 45 titik');
      await d.click('Analisis & Simpan', 'analisis dan simpan kanan');
      await d.click('Konsultasikan Hasil Ini ke Chat AI →', 'konsultasi ke Chat AI');
      await d.click('Tangan Kiri', 'ganti ke tangan kiri');
      await d.stroke(14, 60, 'gambar spiral kiri');
      await d.click('Analisis & Simpan', 'analisis dan simpan kiri (asimetri)');
      await d.click('Ulangi Tes', 'ulangi dari hasil');
      await d.flushCanvasLog();
    },
  },
  {
    name: 'spiral terlalu cepat atau terlalu sedikit titik: tidak disimpan',
    setup: () => {
      state.pointerCaptureThrows = true;
    },
    play: async (d) => {
      await d.flushMount();
      await d.stroke(5, 10, 'lima titik saja');
      await d.click('Ulangi Gambar', 'ulangi gambar');
      await d.stroke(12, 10, 'dua belas titik terlalu cepat');
      await d.click('Analisis & Simpan', 'ditolak terlalu cepat');
      await d.flushCanvasLog();
    },
  },
  {
    name: 'simpan gagal (Error dan non-Error) lalu simpan ulang berhasil',
    setup: () => {
      state.saveFailures = [new Error('Server menolak'), 'gagal mentah'];
    },
    play: async (d) => {
      await d.flushMount();
      await d.click('Ketuk Jari (10 Detik)', 'tab finger tapping');
      await d.click('Mulai Ketuk Jari 10 Detik (Kanan)', 'mulai tapping');
      await d.taps(FAST_TAPS);
      await d.advance(10_000, 'simpan gagal');
      await d.click('Simpan Ulang', 'simpan ulang gagal non-Error');
      await d.click('Simpan Ulang', 'simpan ulang berhasil');
    },
  },
  {
    name: 'salin ringkasan ditolak clipboard',
    setup: () => {
      state.clipboardFails = true;
    },
    play: async (d) => {
      await d.flushMount();
      await d.click('Ketuk Jari (10 Detik)', 'tab finger tapping');
      await d.click('Mulai Ketuk Jari 10 Detik (Kanan)', 'mulai tapping');
      await d.taps(FAST_TAPS);
      await d.advance(10_000, 'hasil tersimpan');
      await d.click('Salin Ringkasan', 'salin ditolak');
    },
  },
  {
    name: 'unmount saat tapping berjalan: timer dihentikan',
    play: async (d) => {
      await d.flushMount();
      await d.click('Ketuk Jari (10 Detik)', 'tab finger tapping');
      await d.click('Mulai Ketuk Jari 10 Detik (Kanan)', 'mulai tapping');
      await d.taps([300, 300, 300], 'tiga ketukan');
      await d.advance(3000, 'tiga detik berlalu');
    },
    // Pembersihan efek harus menghentikan interval; tanpa itu 10 detik berikutnya menyimpan hasil sesudah unmount.
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    },
  },
  {
    name: 'unmount saat simpan tertunda lalu dituntaskan',
    setup: () => {
      let release: () => void = () => undefined;
      state.saveGate = new Promise<void>((resolve) => {
        release = resolve;
      });
      releaseSave = release;
    },
    play: async (d) => {
      await d.flushMount();
      await d.click('Ketuk Jari (10 Detik)', 'tab finger tapping');
      await d.click('Mulai Ketuk Jari 10 Detik (Kanan)', 'mulai tapping');
      await d.taps(FAST_TAPS);
      await d.advance(10_000, 'menyimpan hasil (tertunda)');
    },
    // Layar tidak memberi pelindung "sudah unmount": simpan selesai lalu `loadHistory` tetap dipanggil.
    afterUnmount: async () => {
      releaseSave();
      await vi.advanceTimersByTimeAsync(10);
    },
  },
];

let releaseSave: () => void = () => undefined;

export interface ScenarioOutput {
  ssr: string;
  steps: StepRecorder['steps'];
  calls: RecordedCall[];
  storage: { local: Record<string, string>; session: Record<string, string> };
  /** Keadaan setelah unmount: timer palsu tertunda sebelum dan sesudah `afterUnmount`. */
  post: { timerCountAtUnmount: number; timerCount: number };
}

function dumpStorage(storage: Storage): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key !== null) out[key] = storage.getItem(key) ?? '';
  }
  return out;
}

const MAX_STEPS = 30;

export async function runScenario(Screen: ComponentType, scenario: Scenario): Promise<ScenarioOutput> {
  calls.length = 0;
  uuidCounter = 0;
  releaseSave = () => undefined;
  state = freshState();
  measurementFake.reset();
  routerFake.reset();
  window.localStorage.clear();
  window.sessionStorage.clear();
  const restore = freezeEnvironment();
  let restoreGlobals: (() => void) | null = null;
  let rec: StepRecorder | null = null;
  try {
    // `setup` lebih dulu: fake dan global yang bergantung padanya dipasang sebelum layar dirender.
    scenario.setup?.();
    restoreGlobals = installGlobals();
    const ssr = renderToString(<Screen />);
    rec = renderWithSteps(<Screen />);
    await scenario.play(new Driver(rec));
    if (rec.steps.length > MAX_STEPS) throw new Error(`skenario "${scenario.name}" merekam ${rec.steps.length} langkah (maks ${MAX_STEPS})`);
    // Unmount adalah langkah akhir yang direkam: pembersihan masuk ke `calls`.
    const mounted = rec;
    flushCanvas();
    log('harness.unmount');
    await act(async () => {
      mounted.unmount();
    });
    const timerCountAtUnmount = vi.getTimerCount();
    await scenario.afterUnmount?.();
    return {
      ssr,
      steps: rec.steps,
      calls: [...calls],
      storage: { local: dumpStorage(window.localStorage), session: dumpStorage(window.sessionStorage) },
      post: { timerCountAtUnmount, timerCount: vi.getTimerCount() },
    };
  } finally {
    rec?.unmount();
    restoreGlobals?.();
    restore();
  }
}
