// Jam beku dan Math.random deterministik untuk tes characterization.
import { vi } from 'vitest';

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
  const random = vi.spyOn(Math, 'random').mockImplementation(seededRandom(42));
  const uuid = vi.spyOn(crypto, 'randomUUID').mockImplementation(seededUuid(seededRandom(7)));
  return () => {
    uuid.mockRestore();
    random.mockRestore();
    vi.useRealTimers();
    if (previousTz === undefined) delete process.env.TZ;
    else process.env.TZ = previousTz;
  };
}
