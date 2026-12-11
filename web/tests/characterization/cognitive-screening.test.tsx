// @vitest-environment happy-dom
import type { ComponentType } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SCENARIOS, runScenario } from './cognitive-screening.harness';
import { createGoldenStore, toPlain } from './support/golden';

// Target mock = modul data yang di-re-export `@/composition/measurements` (ada di BASE dan HEAD).
vi.mock('@/data/measurements/measurement-client', async () => (await import('./cognitive-screening.harness')).measurementFake.exports);
vi.mock('next/navigation', async (importOriginal) => {
  const harness = await import('./cognitive-screening.harness');
  return { ...(await importOriginal<object>()), useRouter: () => harness.routerFake.exports };
});

const golden = createGoldenStore('cognitive-screening');
let Screen: ComponentType;

beforeAll(async () => {
  Screen = (await import('@/presentation/cognitive/cognitive-screening-screen')).CognitiveScreeningScreen;
});

afterAll(() => golden.flush());

describe('characterization skrining kognitif', () => {
  it('golden memuat tepat skenario yang ada', () => {
    if (golden.recording) return;
    expect(golden.names().sort()).toEqual(SCENARIOS.map((s) => s.name).sort());
  });

  for (const scenario of SCENARIOS) {
    it(scenario.name, async () => {
      const result = await runScenario(Screen, scenario);
      if (golden.recording) golden.record(scenario.name, result);
      else expect(toPlain(result)).toEqual(golden.expected(scenario.name));
    });
  }
});
