import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { FROZEN_NOW, SCENARIOS, TEST_ENV, loadRoutes, runScenario } from './bff-auth.harness';
import { IMPORT_TIMEOUT_MS, SCENARIO_TIMEOUT_MS } from './support/deterministic-env';

vi.mock('next/headers', async () => {
  const harness = await import('./bff-auth.harness');
  return { cookies: async () => harness.currentJar() };
});

const GOLDEN = join(dirname(fileURLToPath(import.meta.url)), 'golden', 'bff-auth.json');
const RECORD = process.env.RECORD_GOLDEN === '1';

let routes: Awaited<ReturnType<typeof loadRoutes>>;
const recorded: Record<string, unknown> = {};

beforeAll(async () => {
  for (const [key, value] of Object.entries(TEST_ENV)) vi.stubEnv(key, value);
  // Hanya Date yang dibekukan; timer asli tetap jalan untuk AbortSignal.timeout.
  vi.useFakeTimers({ now: FROZEN_NOW, toFake: ['Date'] });
  routes = await loadRoutes();
}, IMPORT_TIMEOUT_MS);

afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  if (RECORD) {
    mkdirSync(dirname(GOLDEN), { recursive: true });
    writeFileSync(GOLDEN, `${JSON.stringify(recorded, null, 2)}\n`);
  }
});

describe('characterization BFF auth', () => {
  const golden: Record<string, unknown> = RECORD ? {} : JSON.parse(readFileSync(GOLDEN, 'utf8'));

  it('golden memuat tepat skenario yang ada', () => {
    if (RECORD) return;
    expect(Object.keys(golden).sort()).toEqual(SCENARIOS.map((s) => s.name).sort());
  });

  for (const scenario of SCENARIOS) {
    it(scenario.name, async () => {
      vi.setSystemTime(FROZEN_NOW);
      const result = await runScenario(routes, scenario);
      if (RECORD) recorded[scenario.name] = result;
      else expect(JSON.parse(JSON.stringify(result))).toEqual(golden[scenario.name]);
    }, SCENARIO_TIMEOUT_MS);
  }
});
