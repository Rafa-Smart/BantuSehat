import { describe, expect, it } from 'vitest';
import {
  SlidingWindowRateLimiter,
  accountRateLimitKey,
  clientIpFromHeaders,
} from '@/core/security/rate-limit';

describe('SlidingWindowRateLimiter', () => {
  it('mengizinkan sampai batas lalu menolak dengan Retry-After', () => {
    const limiter = new SlidingWindowRateLimiter();
    const policy = { limit: 2, windowSeconds: 60 };
    expect(limiter.check('k', policy, 0).allowed).toBe(true);
    expect(limiter.check('k', policy, 1000).allowed).toBe(true);
    const denied = limiter.check('k', policy, 2000);
    expect(denied.allowed).toBe(false);
    expect(denied.retryAfterSeconds).toBe(58);
  });

  it('jendela geser membebaskan kapasitas setelah waktu berlalu', () => {
    const limiter = new SlidingWindowRateLimiter();
    const policy = { limit: 1, windowSeconds: 60 };
    expect(limiter.check('k', policy, 0).allowed).toBe(true);
    expect(limiter.check('k', policy, 30_000).allowed).toBe(false);
    expect(limiter.check('k', policy, 60_001).allowed).toBe(true);
  });

  it('kunci berbeda tidak saling memengaruhi', () => {
    const limiter = new SlidingWindowRateLimiter();
    const policy = { limit: 1, windowSeconds: 60 };
    expect(limiter.check('a', policy, 0).allowed).toBe(true);
    expect(limiter.check('a', policy, 1).allowed).toBe(false);
    expect(limiter.check('b', policy, 1).allowed).toBe(true);
  });

  it('memori dibatasi oleh jumlah kunci maksimum', () => {
    const limiter = new SlidingWindowRateLimiter(50);
    const policy = { limit: 5, windowSeconds: 60 };
    for (let i = 0; i < 500; i += 1) limiter.check(`ip-${i}`, policy, i);
    // private field dipakai hanya untuk memverifikasi batas memori
    const size = (limiter as unknown as { hits: Map<string, number[]> }).hits.size;
    expect(size).toBeLessThanOrEqual(50);
  });
});

describe('clientIpFromHeaders', () => {
  const headers = (value: string | null) => ({ get: (name: string) => (name === 'x-forwarded-for' ? value : null) });

  it('memakai entri paling kanan, bukan entri yang bisa dipalsukan', () => {
    expect(clientIpFromHeaders(headers('6.6.6.6, 203.0.113.7'))).toBe('203.0.113.7');
  });

  it('mengembalikan unknown bila header tidak ada', () => {
    expect(clientIpFromHeaders(headers(null))).toBe('unknown');
  });
});

describe('accountRateLimitKey', () => {
  it('tidak memakai email mentah dan tidak peka huruf besar', () => {
    const key = accountRateLimitKey('login', '  Pasien@Example.com ');
    expect(key).not.toContain('pasien');
    expect(key).toBe(accountRateLimitKey('login', 'pasien@example.com'));
    expect(key.startsWith('login:account:')).toBe(true);
  });
});
