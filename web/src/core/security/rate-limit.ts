import { createHash } from 'node:crypto';

// Batas permintaan per kunci untuk rute BFF autentikasi (login, daftar, pulihkan sandi).
// Berlaku per instance server. Pada deployment multi-instance, batas efektif dikali jumlah instance.

export interface RateLimitPolicy {
  limit: number;
  windowSeconds: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

const DEFAULT_MAX_KEYS = 20_000;

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(private readonly maxKeys: number = DEFAULT_MAX_KEYS) {}

  check(key: string, policy: RateLimitPolicy, now: number = Date.now()): RateLimitDecision {
    const windowMs = policy.windowSeconds * 1000;
    const timestamps = (this.hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (timestamps.length >= policy.limit) {
      this.hits.set(key, timestamps);
      const oldest = timestamps[0] ?? now;
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
    }
    timestamps.push(now);
    this.evictIfFull(key);
    this.hits.set(key, timestamps);
    return { allowed: true, retryAfterSeconds: 0 };
  }

  private evictIfFull(key: string): void {
    if (this.hits.has(key) || this.hits.size < this.maxKeys) return;
    const drop = Math.max(1, Math.floor(this.maxKeys / 10));
    let removed = 0;
    for (const existing of this.hits.keys()) {
      this.hits.delete(existing);
      if (++removed >= drop) break;
    }
  }
}

export const authRateLimiter = new SlidingWindowRateLimiter();

/** IP klien dari entri paling kanan X-Forwarded-For (hop terdekat yang dipercaya), bukan entri yang bisa dipalsukan. */
export function clientIpFromHeaders(headers: { get(name: string): string | null }): string {
  const forwarded = headers.get('x-forwarded-for') ?? '';
  const hops = forwarded.split(',').map((part) => part.trim()).filter(Boolean);
  return hops[hops.length - 1] ?? 'unknown';
}

/** Kunci per akun. Email di-hash agar tidak tersimpan dalam bentuk teks di memori. */
export function accountRateLimitKey(scope: string, email: string): string {
  const digest = createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
  return `${scope}:account:${digest}`;
}
