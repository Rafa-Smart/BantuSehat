import { describe, expect, it } from 'vitest';
import { ApiEndpoints } from '@/core/network/api-endpoints';
import { limitBodyStream, resolveUpstreamUrl } from '@/core/network/upstream';

const BASE = 'https://hf.example/api/v1';

describe('resolveUpstreamUrl', () => {
  it('meneruskan path yang diizinkan beserta query', () => {
    expect(resolveUpstreamUrl(BASE, ['triage', 'chat'])?.toString()).toBe('https://hf.example/api/v1/triage/chat');
    expect(resolveUpstreamUrl(BASE, ['radar', 'nearby'], '?lat=1&lng=2')?.toString()).toBe(
      'https://hf.example/api/v1/radar/nearby?lat=1&lng=2',
    );
    expect(resolveUpstreamUrl(`${BASE}/`, ['health'])?.toString()).toBe('https://hf.example/api/v1/health');
    expect(resolveUpstreamUrl(BASE, ['auth', 'me'])?.toString()).toBe('https://hf.example/api/v1/auth/me');
  });

  it('seluruh endpoint mobile lolos allow-list', () => {
    for (const path of Object.values(ApiEndpoints)) {
      const segments = path.split('/').filter(Boolean);
      expect(resolveUpstreamUrl(BASE, segments), path).not.toBeNull();
    }
  });

  it('menolak path di luar allow-list', () => {
    expect(resolveUpstreamUrl(BASE, [])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['admin'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['auth', 'login'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage'])).toBeNull();
  });

  it('menolak path traversal dan karakter berbahaya', () => {
    expect(resolveUpstreamUrl(BASE, ['..', 'secret'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage', '..', 'x'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage', 'a/b'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage', 'a\\b'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage', 'a?x=1'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage', 'a#b'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage', ''])).toBeNull();
  });
});

describe('limitBodyStream', () => {
  const streamOf = (...chunks: string[]) =>
    new ReadableStream<Uint8Array>({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
        controller.close();
      },
    });

  it('meneruskan body di bawah batas', async () => {
    const text = await new Response(limitBodyStream(streamOf('abc', 'def'), 10)).text();
    expect(text).toBe('abcdef');
  });

  it('menggagalkan stream yang melewati batas', async () => {
    await expect(new Response(limitBodyStream(streamOf('abc', 'def'), 5)).text()).rejects.toThrow();
  });
});
