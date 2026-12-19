import { describe, expect, it, vi } from 'vitest';
import {
  formatRateLimitMessage,
  parseRetryAfterSeconds,
  wrapFetchWithRateLimitFeedback,
} from '@/core/network/rate-limit-feedback';

describe('formatRateLimitMessage', () => {
  it('menyebut detik bila jeda kurang dari satu menit', () => {
    expect(formatRateLimitMessage(42)).toBe('Terlalu banyak permintaan. Coba lagi dalam 42 detik.');
  });

  it('membulatkan ke atas dalam menit bila jeda satu menit atau lebih', () => {
    expect(formatRateLimitMessage(150)).toBe('Terlalu banyak permintaan. Coba lagi dalam 3 menit.');
  });

  it('memberi pesan umum bila jeda tidak diketahui', () => {
    expect(formatRateLimitMessage(null)).toBe('Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.');
  });
});

describe('parseRetryAfterSeconds', () => {
  it('membaca detik yang valid', () => {
    expect(parseRetryAfterSeconds('60')).toBe(60);
    expect(parseRetryAfterSeconds(' 7 ')).toBe(7);
  });

  it('mengabaikan nilai kosong, tidak valid, atau nol', () => {
    expect(parseRetryAfterSeconds(null)).toBeNull();
    expect(parseRetryAfterSeconds('abc')).toBeNull();
    expect(parseRetryAfterSeconds('0')).toBeNull();
  });
});

describe('wrapFetchWithRateLimitFeedback', () => {
  it('memberi tahu saat 429 dengan jeda dari Retry-After, dan mengembalikan respons apa adanya', async () => {
    const notify = vi.fn();
    const original = vi.fn(async () => new Response('{}', { status: 429, headers: { 'retry-after': '25' } }));
    const wrapped = wrapFetchWithRateLimitFeedback(original as unknown as typeof fetch, notify);

    const response = await wrapped('/api/x');

    expect(response.status).toBe(429);
    expect(notify).toHaveBeenCalledWith({ retryAfterSeconds: 25 });
  });

  it('tidak memberi tahu untuk respons selain 429', async () => {
    const notify = vi.fn();
    const original = vi.fn(async () => new Response('ok', { status: 200 }));
    const wrapped = wrapFetchWithRateLimitFeedback(original as unknown as typeof fetch, notify);

    await wrapped('/api/x');

    expect(notify).not.toHaveBeenCalled();
  });
});
