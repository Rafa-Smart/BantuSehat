// @vitest-environment happy-dom
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SCENARIOS, runScenario, type Components } from './sos-screen.harness';
import { IMPORT_TIMEOUT_MS, SCENARIO_TIMEOUT_MS, freezeEnvironment } from './support/deterministic-env';
import { createGoldenStore, toPlain } from './support/golden';

// Target mock = modul data yang di-re-export `@/composition/sos` (ada di BASE dan HEAD).
vi.mock('@/data/sos/sos-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./sos-screen.harness')).sosFake.exports,
}));
vi.mock('@/data/sos/ice-profile-store', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./sos-screen.harness')).iceFake.exports,
}));

const golden = createGoldenStore('sos-screen');
let components: Components;

beforeAll(async () => {
  // Jam dibekukan sebelum import dinamis agar efek tingkat-modul memakai waktu yang sama dengan rekaman.
  const restore = freezeEnvironment();
  try {
    components = {
      Screen: (await import('@/presentation/sos/emergency-sos-screen')).EmergencySosScreen as unknown as Components['Screen'],
      Manager: (await import('@/presentation/sos/emergency-contacts-manager')).EmergencyContactsManager as unknown as Components['Manager'],
      Modal: (await import('@/presentation/sos/sos-countdown-modal')).SosCountdownModal as unknown as Components['Modal'],
    };
  } finally {
    restore();
  }
}, IMPORT_TIMEOUT_MS);

afterAll(() => golden.flush());

describe('characterization layar SOS', () => {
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
