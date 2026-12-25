// Harness characterization suite penglihatan (Task 7). Mengunci SSR, langkah DOM tiap tes (kontras, Amsler,
// Jaeger, duokrom, lapang pandang), panggilan ke `@/data/measurements/measurement-client` dan
// `@/data/measurements/display-calibration-store`, serta isi storage.
// Layar dimuat dinamis oleh berkas tes SETELAH `vi.mock` terpasang (factory mock mengimpor modul ini).
// Layar ini tidak memakai kamera / getUserMedia, jadi tidak ada skenario izin kamera (N/A).
import { act, fireEvent } from '@testing-library/react';
import type { ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { vi } from 'vitest';
import type { MeasurementPayload, MeasurementRecordDto } from '@/data/measurements/measurement-client';
import { JAEGER_LEVELS, JAEGER_PASSAGES } from '@/domain/services/vision-suite';
import { freezeEnvironment } from './support/deterministic-env';
import { renderWithSteps, type StepRecorder } from './support/dom-steps';
import { createRecordingFake, type RecordedCall } from './support/recording-fake';

export const calls: RecordedCall[] = [];
let uuidCounter = 0;

function log(fn: string, ...args: unknown[]): void {
  calls.push({ fn, args: args.map((a) => (a === undefined ? null : JSON.parse(JSON.stringify(a)))) });
}

// ----- fake data -----

function amslerRow(): MeasurementRecordDto {
  return {
    id: 'a-1',
    instrument_id: 'amsler_grid',
    source_type: 'x',
    measured_at: '2026-01-10T08:30:00.000Z',
    quality_status: 'indicative',
    result: { right_distorted_cells: ['R1C1', 'R2C2', 3], left_distorted_cells: ['R5C5'] },
  };
}

export const measurementFake = createRecordingFake(
  'measurement-client',
  {
    createUuidV4: (): string => {
      uuidCounter += 1;
      return `uuid-${uuidCounter}`;
    },
    listMeasurementRecords: async (_instrument: string, _limit?: number): Promise<MeasurementRecordDto[]> => [amslerRow()],
    saveMeasurementRecord: async (payload: MeasurementPayload): Promise<MeasurementRecordDto> =>
      ({ ...payload, id: payload.id ?? 'tanpa-id' }) as MeasurementRecordDto,
    deleteMeasurementRecord: async (_id: string): Promise<boolean> => true,
  },
  calls,
);

export const calibrationFake = createRecordingFake(
  'display-calibration',
  {
    readDisplayCalibration: (): { pixelsPerMm: number; calibratedAt: string } | null => null,
    saveDisplayCalibration: (pixelsPerMm: number) => ({ pixelsPerMm, calibratedAt: '2026-01-15T02:00:00.000Z' }),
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

const CALIBRATED = { pixelsPerMm: 4.2, calibratedAt: '2026-01-14T02:00:00.000Z' };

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

  hasStarting(prefix: string): boolean {
    return [...this.root.querySelectorAll('button')].some((b) => (b.textContent ?? '').trim().startsWith(prefix));
  }

  private async act(action: () => unknown, label?: string): Promise<void> {
    if (label) await this.rec.step(label, action);
    else await this.rec.run(action);
  }

  async click(text: string, label?: string, index = 0): Promise<void> {
    await this.act(() => fireEvent.click(button(this.root, text, index)), label);
  }

  async clickStarting(prefix: string, label?: string): Promise<void> {
    await this.act(() => fireEvent.click(buttonStartingWith(this.root, prefix)), label);
  }

  async cell(key: string, label?: string): Promise<void> {
    const cell = this.root.querySelector(`[aria-label="Sel ${key}"]`);
    if (!cell) throw new Error(`sel ${key} tidak ada`);
    await this.act(() => fireEvent.click(cell), label);
  }

  async checkbox(index: number, label?: string): Promise<void> {
    const box = this.root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[index];
    if (!box) throw new Error(`checkbox #${index} tidak ada`);
    await this.act(() => fireEvent.click(box), label);
  }

  async slide(value: string, label?: string): Promise<void> {
    const slider = this.root.querySelector<HTMLInputElement>('input[type="range"]');
    if (!slider) throw new Error('slider tidak ada');
    await this.act(() => fireEvent.change(slider, { target: { value } }), label);
  }

  async advance(ms: number, label?: string): Promise<void> {
    await this.act(() => vi.advanceTimersByTimeAsync(ms), label);
  }

  async flushMount(): Promise<void> {
    await this.rec.step('mount selesai');
  }

  /** Huruf stimulus kontras yang sedang tampil. */
  contrastLetter(): string {
    const span = this.root.querySelector('span[style*="76px"]');
    if (!span) throw new Error('huruf kontras tidak ada');
    return (span.textContent ?? '').trim();
  }
}

// ----- alur kontras -----

async function answerContrast(d: Driver, correct: boolean): Promise<void> {
  const letter = d.contrastLetter();
  if (correct) {
    await d.click(letter);
    return;
  }
  const wrong = [...d.root.querySelectorAll('button')]
    .map((b) => (b.textContent ?? '').trim())
    .find((t) => t.length === 1 && t !== letter && /[A-Z]/.test(t));
  if (!wrong) throw new Error('pilihan salah tidak ada');
  await d.click(wrong);
}

/** Satu mata: `correctTriplets` triplet benar, lalu (bila belum habis) satu triplet salah. */
async function playContrastEye(d: Driver, correctTriplets: number): Promise<void> {
  for (let t = 0; t < correctTriplets; t += 1) {
    for (let i = 0; i < 3; i += 1) await answerContrast(d, true);
  }
  if (correctTriplets < 14) {
    for (let i = 0; i < 3; i += 1) await answerContrast(d, false);
  }
}

// ----- alur Amsler -----

async function saveAmsler(d: Driver, label: string): Promise<void> {
  await d.click('Simpan & Lihat Hasil', label);
}

// ----- alur Jaeger -----

/** Satu mata Jaeger: `correct` jawaban benar berurutan, lalu menyerah bila belum selesai semua level. */
async function playJaegerEye(d: Driver, correct: number): Promise<void> {
  for (let i = 0; i < correct; i += 1) {
    const level = JAEGER_LEVELS[i]!;
    await d.click(JAEGER_PASSAGES[level]!.keyword);
  }
  if (correct < JAEGER_LEVELS.length) await d.click('Teks terlalu kecil / tidak terbaca');
}

async function wrongJaegerOption(d: Driver, level: number): Promise<void> {
  const keyword = JAEGER_PASSAGES[level]!.keyword;
  const wrong = JAEGER_PASSAGES[level]!.options.find((o) => o !== keyword)!;
  await d.click(wrong);
}

// ----- alur lapang pandang -----

type VfStrategy = 'all' | 'none' | 'wild';

/** Jalankan satu mata sampai tombol "Kilat Terlihat!" hilang (jam palsu maju 100 ms per putaran). */
async function playVfEye(d: Driver, strategy: VfStrategy): Promise<void> {
  for (let tick = 0; tick < 1500 && d.hasStarting('Kilat Terlihat!'); tick += 1) {
    await d.advance(100);
    if (!d.hasStarting('Kilat Terlihat!')) break;
    const stimulus = d.root.querySelector('span.h-4.w-4.rounded-full');
    const fixFlash = d.root.querySelector('span.text-cyan-300');
    if (strategy === 'all') {
      if (stimulus) await d.clickStarting('Kilat Terlihat!');
      else if (fixFlash) await d.clickStarting('Tanda + Biru');
    } else if (strategy === 'wild') {
      await d.clickStarting('Kilat Terlihat!');
    }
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

const failSave = (message: unknown) => ({ saveMeasurementRecord: async () => Promise.reject(message) });

export const SCENARIOS: Scenario[] = [
  {
    name: 'SSR awal, tab, dan galat riwayat Amsler diabaikan',
    setup: () => measurementFake.use({ listMeasurementRecords: async () => Promise.reject(new Error('offline')) }),
    play: async (d) => {
      await d.flushMount();
      await d.click('Garis Kisi (Amsler)', 'tab Amsler');
      await d.click('Baca Dekat (Jaeger)', 'tab Jaeger');
      await d.click('Merah–Hijau (Duokrom)', 'tab duokrom');
      await d.click('Luas Pandangan', 'tab lapang pandang');
      await d.click('Kontras Huruf', 'kembali ke kontras');
    },
  },
  {
    name: 'kontras: semua benar, simpan gagal, coba lagi, dan ulang',
    play: async (d) => {
      await d.flushMount();
      await d.rec.step('huruf pertama benar', () => answerContrast(d, true));
      await d.rec.step('huruf kedua salah', () => answerContrast(d, false));
      await d.rec.step('huruf ketiga benar', () => answerContrast(d, true));
      for (let i = 0; i < 3 * 13; i += 1) await answerContrast(d, true);
      await d.rec.step('mata kiri mulai');
      for (let i = 0; i < 3 * 13; i += 1) await answerContrast(d, true);
      measurementFake.use(failSave(new Error('server mati')));
      await d.rec.step('mata kiri level terakhir', async () => {
        for (let i = 0; i < 3; i += 1) await answerContrast(d, true);
      });
      await d.rec.step('hasil dengan galat simpan');
      measurementFake.use(failSave('bukan error'));
      await d.click('Simpan Ulang', 'simpan ulang galat non-Error');
      measurementFake.reset();
      await d.click('Simpan Ulang', 'simpan ulang sukses');
      await d.click('Ulangi Tes', 'ulangi kontras');
    },
  },
  {
    name: 'kontras: pemantauan dan tidak terlihat',
    play: async (d) => {
      await d.flushMount();
      await playContrastEye(d, 9);
      await d.rec.step('mata kiri mulai');
      await d.click('Tidak Terlihat (Akhiri Mata Ini)', 'tidak terlihat mata kiri');
      await d.rec.step('hasil kontras kiri rendah');
    },
  },
  {
    name: 'kontras: pemantauan dengan mata kanan lebih rendah dari kiri',
    play: async (d) => {
      await d.flushMount();
      await playContrastEye(d, 9);
      await playContrastEye(d, 10);
      await d.rec.step('hasil kontras kanan lebih rendah');
    },
  },
  {
    name: 'kontras: pemantauan dengan mata kiri lebih rendah dari kanan',
    play: async (d) => {
      await d.flushMount();
      await playContrastEye(d, 10);
      await playContrastEye(d, 9);
      await d.rec.step('hasil kontras kiri lebih rendah');
    },
  },
  {
    name: 'Amsler: tandai sel, ghost overlay, simpan, ulang',
    play: async (d) => {
      await d.flushMount();
      await d.click('Garis Kisi (Amsler)', 'tab Amsler');
      await d.cell('R3C4', 'tandai bergelombang');
      await d.click('Ada Bagian Hilang', 'kuas bercak');
      await d.cell('R3C5', 'tandai bercak');
      await d.click('Buram/Mengecil', 'kuas buram');
      await d.cell('R3C6', 'tandai buram');
      await d.cell('R3C6', 'hapus tanda buram');
      await d.click('Mode Latar Gelap', 'mode gelap');
      await d.click('Mode Putih', 'mode putih');
      await d.checkbox(0, 'kacamata dipakai');
      await d.checkbox(1, 'ghost dimatikan');
      await d.click('Mata Kiri', 'mata kiri');
      await d.cell('R10C10', 'tandai kiri');
      await d.click('Bersihkan', 'bersihkan kiri');
      await d.click('Mata Kanan', 'mata kanan');
      await saveAmsler(d, 'hasil Amsler');
      await d.click('Ulangi Tes', 'ulangi Amsler');
    },
  },
  {
    name: 'Amsler: tanpa tanda dan simpan gagal',
    setup: () => measurementFake.use({ listMeasurementRecords: async () => [] }),
    play: async (d) => {
      await d.flushMount();
      await d.click('Garis Kisi (Amsler)', 'tab Amsler tanpa ghost');
      measurementFake.use({ listMeasurementRecords: async () => [], ...failSave(new Error('gagal simpan Amsler')) });
      await saveAmsler(d, 'hasil Amsler normal dengan galat');
      measurementFake.reset();
      await d.click('Simpan Ulang', 'simpan ulang Amsler');
      await d.click('Ulangi Tes', 'ulangi');
      await d.click('Bersihkan', 'bersihkan kanan kosong');
    },
  },
  {
    name: 'Amsler: riwayat tanpa sel di sisi tertentu',
    setup: () =>
      measurementFake.use({
        listMeasurementRecords: async () => [
          { ...amslerRow(), result: { right_distorted_cells: 'bukan array' } },
        ],
      }),
    play: async (d) => {
      await d.flushMount();
      await d.click('Garis Kisi (Amsler)', 'tab Amsler');
      await d.click('Mata Kiri', 'mata kiri');
    },
  },
  {
    name: 'Jaeger: belum terkalibrasi, semua benar, dan ulang',
    play: async (d) => {
      await d.flushMount();
      await d.click('Baca Dekat (Jaeger)', 'tab Jaeger');
      await d.slide('400', 'slider kalibrasi');
      await playJaegerEye(d, 6);
      await d.rec.step('mata kiri mulai');
      await playJaegerEye(d, 7);
      await d.rec.step('hasil Jaeger');
      await d.click('Ulangi Tes', 'ulangi Jaeger');
    },
  },
  {
    name: 'Jaeger: terkalibrasi, pemantauan, dan opsi salah',
    setup: () => calibrationFake.use({ readDisplayCalibration: () => CALIBRATED }),
    play: async (d) => {
      await d.flushMount();
      await d.click('Baca Dekat (Jaeger)', 'tab Jaeger terkalibrasi');
      for (let i = 0; i < 4; i += 1) await d.click(JAEGER_PASSAGES[JAEGER_LEVELS[i]!]!.keyword);
      await d.rec.step('mata kanan salah di J3', () => wrongJaegerOption(d, 3));
      await d.rec.step('mata kiri mulai');
      await playJaegerEye(d, 4);
      await d.rec.step('hasil Jaeger pemantauan');
    },
  },
  {
    name: 'Jaeger: konsultasi dan simpan gagal',
    play: async (d) => {
      await d.flushMount();
      await d.click('Baca Dekat (Jaeger)', 'tab Jaeger');
      await playJaegerEye(d, 2);
      measurementFake.use(failSave(new Error('jaringan putus')));
      await d.click('Teks terlalu kecil / tidak terbaca', 'kiri langsung menyerah');
      await d.rec.step('hasil Jaeger konsultasi dengan galat');
      measurementFake.reset();
      await d.click('Simpan Ulang', 'simpan ulang Jaeger');
    },
  },
  {
    name: 'duokrom: konsisten sama jelas sampai hasil dan ulang',
    play: async (d) => {
      await d.flushMount();
      await d.click('Merah–Hijau (Duokrom)', 'tab duokrom');
      await d.click('Sama Jelas', 'kanan sama jelas 1', 0);
      await d.click('Sama Jelas', 'kiri sama jelas 1', 1);
      await d.click('Sama Jelas', undefined, 0);
      await d.click('Sama Jelas', undefined, 1);
      await d.click('Simpan & Lihat Hasil', 'hasil duokrom konsisten');
      await d.click('Ulangi Tes', 'ulangi duokrom');
    },
  },
  {
    name: 'duokrom: campuran, melewati 3 percobaan, dan simpan gagal',
    play: async (d) => {
      await d.flushMount();
      await d.click('Merah–Hijau (Duokrom)', 'tab duokrom');
      await d.click('Merah Lebih Jelas', 'kanan merah', 0);
      await d.click('Hijau Lebih Jelas', 'kanan hijau', 0);
      await d.click('Merah Lebih Jelas', 'kanan merah lagi', 0);
      await d.click('Hijau Lebih Jelas', 'percobaan ke-4 menimpa', 0);
      await d.click('Merah Lebih Jelas', 'kiri merah', 1);
      measurementFake.use(failSave(new Error('gagal simpan duokrom')));
      await d.click('Simpan & Lihat Hasil', 'hasil duokrom dengan galat');
      measurementFake.reset();
      await d.click('Simpan Ulang', 'simpan ulang duokrom');
    },
  },
  {
    name: 'duokrom: satu percobaan per mata dan tanpa percobaan',
    play: async (d) => {
      await d.flushMount();
      await d.click('Merah–Hijau (Duokrom)', 'tab duokrom');
      await d.click('Simpan & Lihat Hasil', 'simpan tanpa percobaan');
      await d.click('Ulangi Tes', 'ulangi');
      await d.click('Hijau Lebih Jelas', 'kanan hijau', 0);
      await d.click('Merah Lebih Jelas', 'kiri merah', 1);
      await d.click('Simpan & Lihat Hasil', 'hasil satu percobaan');
    },
  },
  {
    name: 'lapang pandang: semua terlihat sampai hasil dan ulang',
    play: async (d) => {
      await d.flushMount();
      await d.click('Luas Pandangan', 'tab lapang pandang');
      await d.click('Mulai Mata Kanan (20 Kali)', 'mulai mata kanan');
      await d.advance(1500, 'trial pertama berjalan');
      await playVfEye(d, 'all');
      await d.rec.step('kanan selesai');
      await d.clickStarting('Lanjut Mata Kiri', 'mulai mata kiri');
      await playVfEye(d, 'all');
      await d.rec.step('hasil lapang pandang');
      await d.click('Ulangi Tes', 'ulangi lapang pandang');
      await d.advance(1000, 'ulang berjalan');
    },
  },
  {
    name: 'lapang pandang: tidak ada respons dan simpan gagal',
    play: async (d) => {
      await d.flushMount();
      await d.click('Luas Pandangan', 'tab lapang pandang');
      await d.click('Mulai Mata Kanan (20 Kali)');
      await playVfEye(d, 'none');
      await d.rec.step('kanan selesai tanpa respons');
      measurementFake.use(failSave(new Error('gagal simpan lapang pandang')));
      await d.clickStarting('Lanjut Mata Kiri');
      await playVfEye(d, 'none');
      await d.rec.step('hasil lapang pandang dengan galat');
      measurementFake.reset();
      await d.click('Simpan Ulang', 'simpan ulang lapang pandang');
    },
  },
  {
    name: 'lapang pandang: tap berlebihan (false positive) dan tombol fiksasi',
    play: async (d) => {
      await d.flushMount();
      await d.click('Luas Pandangan', 'tab lapang pandang');
      await d.click('Mulai Mata Kanan (20 Kali)');
      await playVfEye(d, 'wild');
      await d.rec.step('kanan selesai tap berlebihan');
      await d.clickStarting('Lanjut Mata Kiri');
      await playVfEye(d, 'all');
      await d.rec.step('hasil campuran');
    },
  },
  {
    name: 'lapang pandang: pindah tab saat berjalan lalu unmount',
    play: async (d) => {
      await d.flushMount();
      await d.click('Luas Pandangan', 'tab lapang pandang');
      await d.click('Mulai Mata Kanan (20 Kali)', 'mulai');
      await d.advance(2500, 'berjalan 2,5 detik');
      await d.click('Kontras Huruf', 'pindah ke kontras');
      await d.advance(4000, 'timer tetap jalan');
      await d.click('Luas Pandangan', 'kembali ke lapang pandang');
      await d.advance(1000, 'unmount saat berjalan');
    },
  },
  {
    name: 'lapang pandang: unmount saat mata kiri berjalan lalu jadwal dihabiskan',
    play: async (d) => {
      await d.flushMount();
      await d.click('Luas Pandangan', 'tab lapang pandang');
      await d.click('Mulai Mata Kanan (20 Kali)');
      await playVfEye(d, 'all');
      await d.clickStarting('Lanjut Mata Kiri', 'mulai mata kiri');
      await d.advance(5000, 'mata kiri berjalan 5 detik');
    },
    // Tanpa pembersihan timer, jadwal kiri selesai sendiri: createUuidV4 dan saveMeasurementRecord muncul di `calls`.
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(120_000);
    },
  },
];

export interface ScenarioOutput {
  ssr: string;
  steps: StepRecorder['steps'];
  calls: RecordedCall[];
  storage: { local: Record<string, string>; session: Record<string, string> };
  /** Keadaan setelah unmount (dan `afterUnmount`): timer palsu yang masih tertunda. */
  post: { timerCount: number };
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
  measurementFake.reset();
  calibrationFake.reset();
  routerFake.reset();
  window.localStorage.clear();
  window.sessionStorage.clear();
  const restore = freezeEnvironment();
  let rec: StepRecorder | null = null;
  try {
    // `setup` lebih dulu: fake yang bergantung padanya dipasang sebelum layar dirender.
    scenario.setup?.();
    const ssr = renderToString(<Screen />);
    rec = renderWithSteps(<Screen />);
    await scenario.play(new Driver(rec));
    if (rec.steps.length > MAX_STEPS) throw new Error(`skenario "${scenario.name}" merekam ${rec.steps.length} langkah (maks ${MAX_STEPS})`);
    // Unmount adalah langkah akhir yang direkam: pembersihan masuk ke `calls`.
    const mounted = rec;
    log('harness.unmount');
    await act(async () => {
      mounted.unmount();
    });
    await scenario.afterUnmount?.();
    return {
      ssr,
      steps: rec.steps,
      calls: [...calls],
      storage: { local: dumpStorage(window.localStorage), session: dumpStorage(window.sessionStorage) },
      post: { timerCount: vi.getTimerCount() },
    };
  } finally {
    rec?.unmount();
    restore();
  }
}
