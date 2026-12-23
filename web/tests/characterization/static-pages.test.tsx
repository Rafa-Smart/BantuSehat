// Characterization halaman statis (Task 12/14): landing, panduan (Server Component), privasi.
// Hanya SSR: halaman ini tanpa state; efek klien (LandingMotion) tidak berjalan di renderToString.
import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterAll, describe, expect, it } from 'vitest';
import { SCENARIO_TIMEOUT_MS, freezeEnvironment } from './support/deterministic-env';
import { createGoldenStore, toPlain } from './support/golden';

const PAGES: Array<{ name: string; load: () => Promise<() => ReactElement> }> = [
  { name: 'landing', load: async () => { const m = await import('@/presentation/landing/landing-page'); return () => <m.LandingPage />; } },
  { name: 'panduan', load: async () => { const m = await import('@/app/panduan/page'); return () => <m.default />; } },
  { name: 'privasi', load: async () => { const m = await import('@/app/privasi/page'); return () => <m.default />; } },
];

const golden = createGoldenStore('static-pages');
afterAll(() => golden.flush());

describe('characterization halaman statis', () => {
  it('golden memuat tepat skenario yang ada', () => {
    if (golden.recording) return;
    expect(golden.names().sort()).toEqual(PAGES.map((p) => p.name).sort());
  });
  for (const page of PAGES) {
    it(page.name, async () => {
      const restore = freezeEnvironment();
      try {
        const render = await page.load();
        const result = { ssr: renderToString(render()) };
        if (golden.recording) {
          golden.record(page.name, result);
          return;
        }
        expect(toPlain(result)).toEqual(golden.expected(page.name));
      } finally {
        restore();
      }
    }, SCENARIO_TIMEOUT_MS);
  }
});
