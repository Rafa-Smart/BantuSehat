import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface ParityCase {
  file: string;
  description: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  input: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  expected: any;
}

const PARITY_ROOT = join(__dirname, '..', '..', '..', '..', 'contracts', 'parity');

export function loadParityCases(feature: string): ParityCase[] {
  const dir = join(PARITY_ROOT, feature);
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((file) => {
      const raw = JSON.parse(readFileSync(join(dir, file), 'utf8')) as Omit<ParityCase, 'file'>;
      return { file, ...raw };
    });
}
