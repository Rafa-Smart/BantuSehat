// @vitest-environment happy-dom
import type { ComponentType } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SCENARIOS, runScenario } from './reminder-screen.harness';
import { IMPORT_TIMEOUT_MS, SCENARIO_TIMEOUT_MS, freezeEnvironment } from './support/deterministic-env';
import { createGoldenStore, toPlain } from './support/golden';

// Target mock = modul data yang di-re-export `@/composition/reminders` dan `@/composition/notifications` (ada di BASE dan HEAD).
vi.mock('@/data/reminders/local-reminder-store', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./reminder-screen.harness')).reminderStoreFake.exports,
}));
vi.mock('@/data/reminders/reminder-cloud-sync', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./reminder-screen.harness')).cloudFake.exports,
}));
vi.mock('@/data/notifications/web-push-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./reminder-screen.harness')).webPushFake.exports,
}));

const golden = createGoldenStore('reminder-screen');
let Screen: ComponentType;

beforeAll(async () => {
  // Jam dibekukan sebelum import dinamis agar efek tingkat-modul memakai waktu yang sama dengan rekaman.
  const restore = freezeEnvironment();
  try {
    Screen = (await import('@/presentation/reminders/reminder-screen')).ReminderScreen;
  } finally {
    restore();
  }
}, IMPORT_TIMEOUT_MS);

afterAll(() => golden.flush());

describe('characterization layar pengingat', () => {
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
