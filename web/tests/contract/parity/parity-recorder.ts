import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PARITY_ROOT = join(__dirname, '..', '..', '..', '..', 'contracts', 'parity');

export interface RecordableCase {
  description: string;
  input: unknown;
}

/** Tulis ulang kontrak `contracts/parity/<feature>` dari fungsi web (sumber kebenaran). */
export function recordParityCases(feature: string, cases: readonly RecordableCase[], fn: (input: unknown) => unknown): void {
  const dir = join(PARITY_ROOT, feature);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  cases.forEach((c, i) => {
    const slug = c.description.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '').toLowerCase().slice(0, 60);
    const file = `${String(i + 1).padStart(2, '0')}_${slug}.json`;
    const body = { description: c.description, input: c.input, expected: fn(c.input) };
    writeFileSync(join(dir, file), `${JSON.stringify(body, null, 2)}\n`);
  });
}
