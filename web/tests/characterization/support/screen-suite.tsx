// Penjalan suite characterization generik (Task 12+): SSR, langkah berlabel, unmount sebagai langkah akhir terekam,
// panggilan sesudah unmount, dan jumlah timer. Fake modul tetap di berkas tes (`vi.mock`); harness memberi `reset`/`install`.
import { act, fireEvent } from '@testing-library/react';
import type { ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { IMPORT_TIMEOUT_MS, SCENARIO_TIMEOUT_MS, freezeEnvironment } from './deterministic-env';
import { renderWithSteps, type StepRecorder } from './dom-steps';
import { createGoldenStore, toPlain } from './golden';
import type { RecordedCall } from './recording-fake';
import { ScreenDriver } from './screen-driver';

export class SuiteDriver extends ScreenDriver {
  async fill(selector: string, value: string, label?: string): Promise<void> {
    await this.select(selector, value, label);
  }

  async clickSelector(selector: string, label?: string, index = 0): Promise<void> {
    const found = this.root.querySelectorAll(selector)[index];
    if (!found) throw new Error(`elemen "${selector}" #${index} tidak ditemukan`);
    await this.act(() => fireEvent.click(found), label);
  }

  async submit(selector: string, label?: string): Promise<void> {
    const found = this.root.querySelector(selector);
    if (!found) throw new Error(`form "${selector}" tidak ditemukan`);
    await this.act(() => fireEvent.submit(found), label);
  }
}

export interface SuiteScenario<P> {
  name: string;
  props: P;
  setup?: () => void;
  play?: (d: SuiteDriver) => Promise<void>;
  afterUnmount?: () => Promise<void>;
}

// Batas langkah per skenario: cukup untuk navigasi pasien penuh (≈12 tombol nav + aksi lain,
// mis. skenario journey aktif merekam 31 langkah). Di atas ini biasanya tanda render berulang.
export const MAX_STEPS = 40;

function dumpStorage(storage: Storage): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key !== null) out[key] = storage.getItem(key) ?? '';
  }
  return out;
}

export function defineScreenSuite<P extends object>(options: {
  area: string;
  title: string;
  loadScreen: () => Promise<ComponentType<P>>;
  scenarios: SuiteScenario<P>[];
  calls: RecordedCall[];
  /** Kosongkan keadaan fake sebelum setiap skenario. */
  reset: () => void;
  /** Pasang fake browser SETELAH `setup()`; kembalikan pemulih. */
  install?: () => () => void;
}): void {
  const golden = createGoldenStore(options.area);
  let Screen: ComponentType<P>;
  beforeAll(async () => {
    const restore = freezeEnvironment();
    try {
      Screen = await options.loadScreen();
    } finally {
      restore();
    }
  }, IMPORT_TIMEOUT_MS);
  afterAll(() => golden.flush());
  const log = (fn: string) => options.calls.push({ fn, args: [] });
  async function run(scenario: SuiteScenario<P>) {
    options.calls.length = 0;
    options.reset();
    window.localStorage.clear();
    window.sessionStorage.clear();
    const restore = freezeEnvironment();
    let restoreBrowser: (() => void) | undefined;
    let rec: StepRecorder | null = null;
    try {
      scenario.setup?.();
      restoreBrowser = options.install?.();
      const ssr = renderToString(<Screen {...scenario.props} />);
      rec = renderWithSteps(<Screen {...scenario.props} />);
      const d = new SuiteDriver(rec);
      await d.flushMount();
      await scenario.play?.(d);
      if (rec.steps.length > MAX_STEPS) throw new Error(`skenario "${scenario.name}" merekam ${rec.steps.length} langkah`);
      const mounted = rec;
      log('harness.unmount');
      await act(async () => {
        mounted.unmount();
      });
      const timerCountAtUnmount = vi.getTimerCount();
      await scenario.afterUnmount?.();
      return {
        ssr,
        steps: rec.steps,
        calls: [...options.calls],
        storage: { local: dumpStorage(window.localStorage), session: dumpStorage(window.sessionStorage) },
        post: { timerCountAtUnmount, timerCount: vi.getTimerCount() },
      };
    } finally {
      rec?.unmount();
      restoreBrowser?.();
      restore();
    }
  }
  describe(options.title, () => {
    it('golden memuat tepat skenario yang ada', () => {
      if (golden.recording) return;
      expect(golden.names().sort()).toEqual(options.scenarios.map((s) => s.name).sort());
    });
    for (const scenario of options.scenarios) {
      it(scenario.name, async () => {
        const result = await run(scenario);
        if (golden.recording) {
          golden.record(scenario.name, result);
          return;
        }
        const actual = toPlain(result) as typeof result;
        const expected = golden.expected(scenario.name) as typeof result;
        expect(actual.ssr, 'ssr').toEqual(expected.ssr);
        expect(actual.calls, 'calls').toEqual(expected.calls);
        actual.steps.forEach((step, i) => {
          expect(step.html, `langkah ${i} (${step.label})`).toBe(expected.steps[i]?.html);
        });
        expect(actual).toEqual(expected);
      }, SCENARIO_TIMEOUT_MS);
    }
  });
}
