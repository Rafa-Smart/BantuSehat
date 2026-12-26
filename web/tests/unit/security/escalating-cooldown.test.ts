import { describe, expect, it } from 'vitest';
import {
  AUTH_COOLDOWN, emptyCooldown, formatWait, lockDurationMs, registerAttempt, type CooldownState,
} from '@/domain/security/escalating-cooldown';

function hit(state: CooldownState, now: number) {
  return registerAttempt(state, now, AUTH_COOLDOWN);
}

describe('pembatas bertingkat', () => {
  it('mengizinkan percobaan wajar dan mengunci 30 detik saat spam', () => {
    let state = emptyCooldown();
    for (let i = 0; i < 5; i += 1) {
      const result = hit(state, 1_000 + i * 100);
      expect(result.allowed).toBe(true);
      state = result.state;
    }
    const locked = hit(state, 2_000);
    expect(locked.allowed).toBe(false);
    expect(locked.remainingMs).toBe(30_000);
  });

  it('klik saat terkunci menaikkan kunci ke 60 detik, lalu 90 detik', () => {
    let state = emptyCooldown();
    for (let i = 0; i < 5; i += 1) state = hit(state, 1_000).state;
    let result = hit(state, 2_000);
    state = result.state;
    for (let i = 0; i < 3; i += 1) { result = hit(state, 3_000); state = result.state; }
    expect(result.remainingMs).toBe(60_000);
    for (let i = 0; i < 3; i += 1) { result = hit(state, 4_000); state = result.state; }
    expect(result.remainingMs).toBe(90_000);
  });

  it('terbuka lagi setelah kunci habis dan tingkat pulih setelah lama tanpa pelanggaran', () => {
    let state = emptyCooldown();
    for (let i = 0; i < 6; i += 1) state = hit(state, 1_000).state;
    expect(hit(state, 31_001).allowed).toBe(true);
    const later = hit(state, 1_000 + AUTH_COOLDOWN.strikeDecayMs + 60_000);
    expect(later.allowed).toBe(true);
    expect(later.state.level).toBe(0);
  });

  it('kunci dibatasi maksimum dan diformat dalam bahasa Indonesia', () => {
    expect(lockDurationMs(1, AUTH_COOLDOWN)).toBe(30_000);
    expect(lockDurationMs(99, AUTH_COOLDOWN)).toBe(AUTH_COOLDOWN.maxLockMs);
    expect(formatWait(30_000)).toBe('30 detik');
    expect(formatWait(90_000)).toBe('1 menit 30 detik');
    expect(formatWait(120_000)).toBe('2 menit');
  });
});
