// @vitest-environment happy-dom
import type { ComponentType } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SCENARIOS, runScenario } from './vision-suite.harness';
import { IMPORT_TIMEOUT_MS, SCENARIO_TIMEOUT_MS, freezeEnvironment } from './support/deterministic-env';
import { createGoldenStore, toPlain } from './support/golden';

// Target mock = modul data yang di-re-export `@/composition/measurements` (ada di BASE dan HEAD).
vi.mock('@/data/measurements/measurement-client', async () => (await import('./vision-suite.harness')).measurementFake.exports);
vi.mock('@/data/measurements/display-calibration-store', async () => ({
  ...(await import('./vision-suite.harness')).calibrationFake.exports,
  REFERENCE_CARD_WIDTH_MM: 85.6,
}));

vi.mock('next/navigation', async (importOriginal) => {
  const harness = await import('./vision-suite.harness');
  return { ...(await importOriginal<object>()), useRouter: () => harness.routerFake.exports };
});

const golden = createGoldenStore('vision-suite');
let Screen: ComponentType;

beforeAll(async () => {
  // Jam dibekukan sebelum import dinamis agar efek tingkat-modul memakai waktu yang sama dengan rekaman.
  const restore = freezeEnvironment();
  try {
    Screen = (await import('@/presentation/vision/vision-suite-screen')).VisionSuiteScreen;
  } finally {
    restore();
  }
}, IMPORT_TIMEOUT_MS);

afterAll(() => golden.flush());

describe('characterization suite penglihatan', () => {
  it('golden memuat tepat skenario yang ada', () => {
    if (golden.recording) return;
    expect(golden.names().sort()).toEqual(SCENARIOS.map((s) => s.name).sort());
  });

  for (const scenario of SCENARIOS) {
    it(scenario.name, async () => {
      const result = await runScenario(Screen, scenario);
      if (golden.recording) {
        golden.record(scenario.name, result);
        return;
      }
      const actual = toPlain(result) as typeof result;
      const expected = golden.expected(scenario.name) as typeof result;
      expect(actual.ssr, 'ssr').toEqual(expected.ssr);
      expect(actual.calls, 'calls').toEqual(expected.calls);
      expect(actual.storage, 'storage').toEqual(expected.storage);
      expect(actual.post, 'post').toEqual(expected.post);
      expect(actual.steps.length, 'jumlah langkah').toBe(expected.steps.length);
      actual.steps.forEach((step, i) => {
        const want = expected.steps[i]!;
        expect(step.label, `label langkah ${i}`).toBe(want.label);
        expect(step.html, `langkah ${i} (${want.label})`).toBe(want.html);
      });
      expect(actual).toEqual(expected);
    }, SCENARIO_TIMEOUT_MS);
  }
});
