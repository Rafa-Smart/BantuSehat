// Baca/tulis golden characterization di `tests/characterization/golden/<area>.json`.
//
// Format berkas (beralamat konten, supaya HTML yang sama tidak disimpan berulang):
//   { html: { <sha1>: string },
//     scenarios: { <nama>: { ssr: <sha1>, steps: [{ label, html: <sha1> }], calls, storage } } }
//
// `RECORD_GOLDEN=1` menulis golden dan menolak menimpa berkas yang sudah ada, kecuali
// `RECORD_GOLDEN_FORCE=1` juga diset. Rekam hanya dari kode BASE di worktree sementara.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RECORD_GOLDEN = process.env.RECORD_GOLDEN === '1';
const RECORD_GOLDEN_FORCE = process.env.RECORD_GOLDEN_FORCE === '1';

const GOLDEN_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'golden');

export interface GoldenFile {
  html: Record<string, string>;
  scenarios: Record<string, Record<string, unknown>>;
}

export interface GoldenStore {
  readonly recording: boolean;
  /** Nama skenario yang tersimpan di golden (kosong saat merekam). */
  names(): string[];
  /** Skenario dengan `ssr` dan `steps[].html` sudah diekspansi kembali ke HTML. */
  expected(name: string): unknown;
  record(name: string, value: unknown): void;
  /** Tulis berkas golden bila sedang merekam; panggil di `afterAll`. */
  flush(): void;
}

/** Normalisasi ke nilai JSON murni (undefined hilang, NaN jadi null) sebelum `toEqual`. */
export function toPlain<T>(value: T): unknown {
  return JSON.parse(JSON.stringify(value));
}

export function sha1(text: string): string {
  return createHash('sha1').update(text).digest('hex');
}

/** Ganti `ssr` dan `steps[].html` dengan sha1-nya; teks aslinya masuk ke `html`. */
export function compactScenario(value: unknown, html: Record<string, string>): Record<string, unknown> {
  const plain = toPlain(value) as Record<string, unknown>;
  const intern = (text: string): string => {
    const key = sha1(text);
    html[key] = text;
    return key;
  };
  const out: Record<string, unknown> = { ...plain };
  if (typeof plain.ssr === 'string') out.ssr = intern(plain.ssr);
  if (Array.isArray(plain.steps)) {
    out.steps = (plain.steps as Array<{ label: string; html: string }>).map((s) => ({ ...s, html: intern(s.html) }));
  }
  return out;
}

/** Kebalikan `compactScenario`. */
export function expandScenario(scenario: Record<string, unknown>, html: Record<string, string>): Record<string, unknown> {
  const lookup = (key: string): string => {
    const text = html[key];
    if (text === undefined) throw new Error(`golden rusak: html ${key} tidak ada`);
    return text;
  };
  const out: Record<string, unknown> = { ...scenario };
  if (typeof scenario.ssr === 'string') out.ssr = lookup(scenario.ssr);
  if (Array.isArray(scenario.steps)) {
    out.steps = (scenario.steps as Array<{ label: string; html: string }>).map((s) => ({ ...s, html: lookup(s.html) }));
  }
  return out;
}

export function createGoldenStore(area: string): GoldenStore {
  const file = join(GOLDEN_DIR, `${area}.json`);
  if (RECORD_GOLDEN && existsSync(file) && !RECORD_GOLDEN_FORCE) {
    throw new Error(`golden ${area}.json sudah ada; set RECORD_GOLDEN_FORCE=1 bila memang harus ditimpa`);
  }
  const golden: GoldenFile = RECORD_GOLDEN ? { html: {}, scenarios: {} } : JSON.parse(readFileSync(file, 'utf8'));
  const recorded: GoldenFile = { html: {}, scenarios: {} };
  return {
    recording: RECORD_GOLDEN,
    names: () => Object.keys(golden.scenarios),
    expected(name) {
      const scenario = golden.scenarios[name];
      if (!scenario) throw new Error(`skenario ${name} tidak ada di golden`);
      return expandScenario(scenario, golden.html);
    },
    record(name, value) {
      recorded.scenarios[name] = compactScenario(value, recorded.html);
    },
    flush() {
      if (!RECORD_GOLDEN) return;
      mkdirSync(GOLDEN_DIR, { recursive: true });
      writeFileSync(file, `${JSON.stringify(recorded, null, 2)}\n`);
    },
  };
}
