// Baca/tulis golden characterization di `tests/characterization/golden/<area>.json`.
// `RECORD_GOLDEN=1` menulis ulang golden (hanya dari kode BASE di worktree sementara).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RECORD_GOLDEN = process.env.RECORD_GOLDEN === '1';

const GOLDEN_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'golden');

export interface GoldenStore {
  readonly recording: boolean;
  /** Nama skenario yang tersimpan di golden (kosong saat merekam). */
  names(): string[];
  expected(name: string): unknown;
  record(name: string, value: unknown): void;
  /** Tulis berkas golden bila sedang merekam; panggil di `afterAll`. */
  flush(): void;
}

/** Normalisasi ke nilai JSON murni (undefined hilang, NaN jadi null) sebelum `toEqual`. */
export function toPlain<T>(value: T): unknown {
  return JSON.parse(JSON.stringify(value));
}

export function createGoldenStore(area: string): GoldenStore {
  const file = join(GOLDEN_DIR, `${area}.json`);
  const golden: Record<string, unknown> = RECORD_GOLDEN ? {} : JSON.parse(readFileSync(file, 'utf8'));
  const recorded: Record<string, unknown> = {};
  return {
    recording: RECORD_GOLDEN,
    names: () => Object.keys(golden),
    expected: (name) => golden[name],
    record(name, value) {
      recorded[name] = toPlain(value);
    },
    flush() {
      if (!RECORD_GOLDEN) return;
      mkdirSync(GOLDEN_DIR, { recursive: true });
      writeFileSync(file, `${JSON.stringify(recorded, null, 2)}\n`);
    },
  };
}
