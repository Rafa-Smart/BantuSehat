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

/** Membekukan jam di FROZEN_NOW (timer palsu) dan memasang LCG seed 42. Mengembalikan fungsi pemulih. */
export function freezeEnvironment(): () => void {
  vi.useFakeTimers({ now: FROZEN_NOW });
  const random = vi.spyOn(Math, 'random').mockImplementation(seededRandom(42));
  return () => {
    random.mockRestore();
    vi.useRealTimers();
  };
}
