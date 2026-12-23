// @vitest-environment happy-dom
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SCENARIOS, runScenario, type ScreeningComponents } from './screening-flow.harness';
import { IMPORT_TIMEOUT_MS, SCENARIO_TIMEOUT_MS, freezeEnvironment } from './support/deterministic-env';
import { createGoldenStore, toPlain } from './support/golden';

// Target mock = modul data yang di-re-export `@/composition/screening` (ada di BASE dan HEAD).
// Journey, draf, dan handoff memakai penyimpanan asli (jejaknya ada di `storage`).
vi.mock('@/data/screening/screening-repository-impl', async () => ({
  ScreeningRepositoryImpl: (await import('./screening-flow.harness')).FakeScreeningRepositoryImpl,
}));
vi.mock('next/navigation', async (importOriginal) => {
  const harness = await import('./screening-flow.harness');
  return { ...(await importOriginal<object>()), useRouter: () => harness.routerFake.exports };
});

const golden = createGoldenStore('screening-flow');
let components: ScreeningComponents;

beforeAll(async () => {
  // Jam dibekukan sebelum import dinamis agar efek tingkat-modul memakai waktu yang sama dengan rekaman.
  const restore = freezeEnvironment();
  try {
    const screen = await import('@/presentation/screening/screening-screen');
    const result = await import('@/presentation/screening/components/screening-result-view');
    const interview = await import('@/presentation/screening/components/screening-interview-view');
    const history = await import('@/presentation/screening/components/screening-history-tab');
    const shell = await import('@/presentation/components/screening-flow-shell');
    components = {
      Screen: screen.ScreeningScreen,
      ResultView: result.ScreeningResultView as unknown as ScreeningComponents['ResultView'],
      InterviewView: interview.ScreeningInterviewView as unknown as ScreeningComponents['InterviewView'],
      HistoryTab: history.ScreeningHistoryTab as unknown as ScreeningComponents['HistoryTab'],
      RecordNotFoundCard: screen.ScreeningRecordNotFoundCard as unknown as ScreeningComponents['RecordNotFoundCard'],
      StageStepper: shell.ScreeningStageStepper as unknown as ScreeningComponents['StageStepper'],
      ResultCard: shell.ScreeningResultCard as unknown as ScreeningComponents['ResultCard'],
    };
  } finally {
    restore();
  }
}, IMPORT_TIMEOUT_MS);

afterAll(() => golden.flush());

describe('characterization alur skrining terpandu', () => {
  it('golden memuat tepat skenario yang ada', () => {
    if (golden.recording) return;
    expect(golden.names().sort()).toEqual(SCENARIOS.map((s) => s.name).sort());
  });

  for (const scenario of SCENARIOS) {
    it(scenario.name, async () => {
      const result = await runScenario(components, scenario);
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
