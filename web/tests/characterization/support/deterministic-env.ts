// Jam beku dan Math.random deterministik untuk tes characterization.
import { beforeEach, vi } from 'vitest';

export const FROZEN_NOW = new Date('2026-01-15T09:00:00+07:00');

/** LCG 32-bit (konstanta Numerical Recipes); nilai di [0, 1). */
export function seededRandom(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

/** UUID v4 deterministik dari sumber acak berseed (format sama seperti crypto.randomUUID). */
export function seededUuid(next: () => number): () => string {
  return () => {
    const hex = Array.from({ length: 32 }, () => Math.floor(next() * 16).toString(16)).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
  };
}

// ----- penjaga skenario yatim -----
// Skenario yang melewati batas waktu ditandai gagal oleh Vitest, tetapi fungsinya TETAP berjalan. Tanpa penjaga,
// `finally`-nya (useRealTimers, pemulihan window.confirm, reset fake) berjalan di tengah skenario berikutnya dan
// memunculkan galat beruntun palsu ("timers APIs are not mocked", "tombol ... tidak ditemukan"). Penjaga ini:
// 1) menandai skenario aktif saat lingkungan dibekukan; 2) sebelum tes berikutnya, menaikkan `epoch` agar
// `renderWithSteps` milik skenario lama melempar di aksi berikutnya; 3) menunggu sampai pemulihnya selesai.
const realSetTimeout = globalThis.setTimeout;
const realClearTimeout = globalThis.clearTimeout;

// Batas waktu eksplisit untuk dua pekerjaan yang memang panjang (bukan menaikkan `testTimeout` global 15 dtk):
// - impor dinamis layar di `beforeAll`: transform Vite dingin seluruh pohon komponen; di mesin sibuk >10 dtk
//   (`hookTimeout` bawaan) walau tanpa logika tes apa pun.
// - satu skenario characterization: ratusan `act` + render + `innerHTML` berurutan (mis. "Digit Span benar
//   semua" ≈5 dtk CPU murni, ~50% render React mode dev; >60 dtk saat beban 4× jumlah core). Waktunya berskala
//   dengan CPU, bukan dengan race; setiap loop harness sudah dibatasi jumlah iterasi (penjaga hang deterministik).
// Nilai di bawah hanyalah penahan hang, bukan batas kecepatan.
export const IMPORT_TIMEOUT_MS = 120_000;
export const SCENARIO_TIMEOUT_MS = 300_000;
const ORPHAN_WAIT_MS = 60_000;
let epoch = 0;
let active: { settled: Promise<void>; settle: () => void } | null = null;

/** Nomor epoch saat ini; berubah bila skenario yang masih berjalan dibatalkan. */
export function scenarioEpoch(): number {
  return epoch;
}

beforeEach(async () => {
  const orphan = active;
  if (!orphan) return;
  epoch += 1;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const waited = await Promise.race([
    orphan.settled.then(() => true),
    new Promise<false>((resolve) => {
      timer = realSetTimeout(() => resolve(false), ORPHAN_WAIT_MS);
    }),
  ]);
  realClearTimeout(timer);
  if (!waited) throw new Error(`skenario sebelumnya (timeout) tidak berhenti dalam ${ORPHAN_WAIT_MS} ms`);
}, ORPHAN_WAIT_MS + 5_000);

/**
 * Membekukan jam di FROZEN_NOW (timer palsu), Math.random dengan LCG seed 42, dan
 * crypto.randomUUID dengan seed 7 agar id rekaman (mis. log pengingat) stabil antar-run.
 * Mengembalikan fungsi pemulih.
 */
export function freezeEnvironment(): () => void {
  // Zona waktu dikunci ke Asia/Jakarta (WIB, zona pengguna) agar teks jam dan tanggal di golden
  // sama di setiap mesin. Tanpa ini, golden bergantung pada TZ mesin perekam.
  const previousTz = process.env.TZ;
  process.env.TZ = 'Asia/Jakarta';
  vi.useFakeTimers({ now: FROZEN_NOW });
  // Animasi chat (langkah bertahap, teks per kata) dimatikan agar rekaman tetap deterministik.
  const reduceMotion = vi.fn((query: string) => ({ matches: query.includes('reduce'), media: query, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal('matchMedia', reduceMotion);
  const random = vi.spyOn(Math, 'random').mockImplementation(seededRandom(42));
  const uuid = vi.spyOn(crypto, 'randomUUID').mockImplementation(seededUuid(seededRandom(7)));
  let settle = () => undefined as void;
  const mine = { settled: new Promise<void>((resolve) => (settle = resolve)), settle: () => settle() };
  active = mine;
  return () => {
    if (active === mine) active = null;
    mine.settle();
    vi.unstubAllGlobals();
    uuid.mockRestore();
    random.mockRestore();
    vi.useRealTimers();
    if (previousTz === undefined) delete process.env.TZ;
    else process.env.TZ = previousTz;
  };
}
