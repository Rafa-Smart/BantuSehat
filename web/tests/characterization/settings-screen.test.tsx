// @vitest-environment happy-dom
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { SCENARIOS, runScenario, type Components } from './settings-screen.harness';
import { IMPORT_TIMEOUT_MS, SCENARIO_TIMEOUT_MS, freezeEnvironment } from './support/deterministic-env';
import { createGoldenStore, toPlain } from './support/golden';

// Target mock = modul data yang di-re-export `@/composition/settings`, `/notifications` dan `/profile` (ada di BASE dan HEAD).
vi.mock('@/data/settings/telegram-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./settings-screen.harness')).telegramFake.exports,
}));
vi.mock('@/data/settings/patient-account-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./settings-screen.harness')).accountFake.exports,
}));
vi.mock('@/data/notifications/web-push-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./settings-screen.harness')).webPushFake.exports,
}));
vi.mock('@/data/profile/medical-profile-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./settings-screen.harness')).profileFake.exports,
}));

const golden = createGoldenStore('settings-screen');
let components: Components;

beforeAll(async () => {
  // Jam dibekukan sebelum import dinamis agar efek tingkat-modul memakai waktu yang sama dengan rekaman.
  const restore = freezeEnvironment();
  try {
    components = {
      SettingsScreen: (await import('@/presentation/settings/settings-screen')).SettingsScreen as unknown as Components['SettingsScreen'],
      TelegramReminderCard: (await import('@/presentation/settings/telegram-reminder-card')).TelegramReminderCard as unknown as Components['TelegramReminderCard'],
    };
  } finally {
    restore();
  }
}, IMPORT_TIMEOUT_MS);

afterAll(() => golden.flush());

describe('characterization layar pengaturan', () => {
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
