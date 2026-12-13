import { expect } from 'vitest';

type Module = Record<string, unknown>;
export type ReexportSource = readonly [Module, readonly string[]];

/**
 * Setiap nama harus ada sebagai kunci di modul sumber (penting untuk konstanta primitif/null,
 * yang `toBe`-nya saja tidak membuktikan asal) dan identik (`toBe`) dengan ekspor sumber.
 */
export function expectSameExports(target: Module, sources: readonly ReexportSource[]): void {
  for (const [source, names] of sources) {
    for (const name of names) {
      expect(Object.keys(source), name).toContain(name);
      expect(Object.keys(target), name).toContain(name);
      expect(target[name], name).toBe(source[name]);
    }
  }
}

/** Modul target tidak boleh mengekspor nama di luar daftar sumber. */
export function expectOnlyExports(target: Module, sources: readonly ReexportSource[]): void {
  expect(Object.keys(target).sort()).toEqual(sources.flatMap(([, names]) => [...names]).sort());
}
