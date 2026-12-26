/**
 * Pembatas klik/percobaan bertingkat: terlalu banyak percobaan → terkunci 30 dtk; masih diklik terus
 * selama terkunci → kunci naik 60 dtk, 90 dtk, dst. (maks. 10 menit). Murni: waktu dan penyimpanan dari luar.
 */
export interface CooldownPolicy {
  /** Percobaan yang diizinkan dalam satu jendela sebelum terkunci. */
  maxAttempts: number;
  windowMs: number;
  /** Lama kunci tingkat 1; tiap tingkat berikutnya + stepMs. */
  baseLockMs: number;
  stepMs: number;
  maxLockMs: number;
  /** Berapa kali klik saat terkunci yang menaikkan tingkat. */
  escalateEveryBlocked: number;
  /** Tanpa pelanggaran selama ini, tingkat kembali ke 0. */
  strikeDecayMs: number;
}

export const AUTH_COOLDOWN: CooldownPolicy = {
  maxAttempts: 5, windowMs: 30_000, baseLockMs: 30_000, stepMs: 30_000,
  maxLockMs: 600_000, escalateEveryBlocked: 3, strikeDecayMs: 600_000,
};

/** Aksi sosial (kirim pesan, komentar, pesan janji): lebih longgar agar percakapan wajar tidak terganggu. */
export const ACTION_COOLDOWN: CooldownPolicy = { ...AUTH_COOLDOWN, maxAttempts: 12, windowMs: 30_000 };

export interface CooldownState {
  attempts: number[];
  lockedUntil: number;
  level: number;
  blocked: number;
  lastStrikeAt: number;
}

export interface CooldownResult {
  allowed: boolean;
  /** Sisa kunci (ms); 0 bila diizinkan. */
  remainingMs: number;
  state: CooldownState;
}

export const emptyCooldown = (): CooldownState => ({ attempts: [], lockedUntil: 0, level: 0, blocked: 0, lastStrikeAt: 0 });

export function lockDurationMs(level: number, policy: CooldownPolicy): number {
  return Math.min(policy.baseLockMs + Math.max(level - 1, 0) * policy.stepMs, policy.maxLockMs);
}

export function registerAttempt(previous: CooldownState, now: number, policy: CooldownPolicy = AUTH_COOLDOWN): CooldownResult {
  let state: CooldownState = { ...previous, attempts: [...previous.attempts] };
  if (state.level > 0 && now - state.lastStrikeAt > policy.strikeDecayMs && state.lockedUntil <= now) {
    state = emptyCooldown();
  }
  if (state.lockedUntil > now) {
    state.blocked += 1;
    if (state.blocked % policy.escalateEveryBlocked === 0) {
      state.level += 1;
      state.lockedUntil = now + lockDurationMs(state.level, policy);
      state.lastStrikeAt = now;
    }
    return { allowed: false, remainingMs: state.lockedUntil - now, state };
  }
  state.attempts = state.attempts.filter((at) => now - at < policy.windowMs);
  if (state.attempts.length >= policy.maxAttempts) {
    state.level += 1;
    state.lockedUntil = now + lockDurationMs(state.level, policy);
    state.lastStrikeAt = now;
    state.attempts = [];
    state.blocked = 0;
    return { allowed: false, remainingMs: state.lockedUntil - now, state };
  }
  state.attempts.push(now);
  return { allowed: true, remainingMs: 0, state };
}

export const remainingLockMs = (state: CooldownState, now: number): number => Math.max(state.lockedUntil - now, 0);

/** "30 detik", "1 menit 30 detik". */
export function formatWait(ms: number): string {
  const seconds = Math.max(Math.ceil(ms / 1000), 1);
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return `${seconds} detik`;
  return rest === 0 ? `${minutes} menit` : `${minutes} menit ${rest} detik`;
}
