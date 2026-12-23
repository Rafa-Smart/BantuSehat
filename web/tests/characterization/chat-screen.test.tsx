// @vitest-environment happy-dom
import type { ComponentType } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ChatConversationHistory } from '@/domain/entities/chat';
import type { IChatRepository } from '@/domain/repositories/chat-repository';
import { SCENARIOS, runScenario } from './chat-screen.harness';
import { IMPORT_TIMEOUT_MS, SCENARIO_TIMEOUT_MS, freezeEnvironment } from './support/deterministic-env';
import { createGoldenStore, toPlain } from './support/golden';

// Target mock = modul data yang di-re-export `@/composition/*` (ada di BASE dan HEAD).
vi.mock('@/data/journey/journey-storage', async (importOriginal) => {
  const harness = await import('./chat-screen.harness');
  return { ...(await importOriginal<object>()), ...harness.journeyFake.exports, ...harness.journeySnapshots };
});
vi.mock('@/data/reminders/local-reminder-store', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  scheduleLocalReminder: (await import('./chat-screen.harness')).reminderFake.exports.scheduleLocalReminder,
}));
vi.mock('@/data/reminders/reminder-cloud-sync', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  syncRemindersWithCloud: (await import('./chat-screen.harness')).reminderFake.exports.syncRemindersWithCloud,
}));
vi.mock('@/data/scanner/scan-chat-handoff', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./chat-screen.harness')).handoffFake.exports,
}));
vi.mock('@/data/sos/sos-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...(await import('./chat-screen.harness')).sosFake.exports,
}));
// Konteks SOAP memuat grup saat layar dibuka. Di tes ini dibuat deterministik (tanpa jaringan).
vi.mock('@/composition/soap', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  SoapGroupRepositoryImpl: class {
    async listGroups() {
      return { groups: [], ungrouped: [] };
    }
  },
}));
vi.mock('@/data/radar/radar-repository-impl', async () => ({
  RadarRepositoryImpl: (await import('./chat-screen.harness')).FakeRadarRepository,
}));
vi.mock('next/navigation', async (importOriginal) => {
  const harness = await import('./chat-screen.harness');
  return {
    ...(await importOriginal<object>()),
    useRouter: () => harness.routerFake.exports,
    useSearchParams: () => harness.searchParamsFake(),
  };
});

const golden = createGoldenStore('chat-screen');
let Screen: ComponentType<{ repository?: IChatRepository; initialHistory?: ChatConversationHistory | null }>;

beforeAll(async () => {
  // Jam dibekukan sebelum import dinamis agar efek tingkat-modul memakai waktu yang sama dengan rekaman.
  const restore = freezeEnvironment();
  try {
    Screen = (await import('@/presentation/chat/chat-screen')).ChatScreen;
  } finally {
    restore();
  }
}, IMPORT_TIMEOUT_MS);

afterAll(() => golden.flush());

describe('characterization layar chat', () => {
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
