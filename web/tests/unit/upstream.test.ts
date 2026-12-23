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
    expect(resolveUpstreamUrl(BASE, ['ready'])?.toString()).toBe('https://hf.example/api/v1/ready');
    expect(resolveUpstreamUrl(BASE, ['auth', 'me'])?.toString()).toBe('https://hf.example/api/v1/auth/me');
    expect(resolveUpstreamUrl(BASE, ['measurements'])?.toString()).toBe('https://hf.example/api/v1/measurements');
    expect(resolveUpstreamUrl(BASE, ['measurements', 'rec-1'])?.toString()).toBe(
      'https://hf.example/api/v1/measurements/rec-1',
    );
    expect(resolveUpstreamUrl(BASE, ['telegram', 'phone'])?.toString()).toBe(
      'https://hf.example/api/v1/telegram/phone',
    );
    expect(resolveUpstreamUrl(BASE, ['triage', 'chat', 'history'])?.toString()).toBe(
      'https://hf.example/api/v1/triage/chat/history',
    );
    expect(resolveUpstreamUrl(BASE, ['soap', 'history'])?.toString()).toBe('https://hf.example/api/v1/soap/history');
  });

  it('seluruh endpoint mobile lolos allow-list', () => {
    for (const path of Object.values(ApiEndpoints)) {
      const segments = path.split('/').filter(Boolean);
      expect(resolveUpstreamUrl(BASE, segments), path).not.toBeNull();
    }
  });

  it('gerbang sesi /me/bootstrap diteruskan, tetapi hanya path persisnya', () => {
    expect(resolveUpstreamUrl(BASE, ['me', 'bootstrap'])?.toString()).toBe('https://hf.example/api/v1/me/bootstrap');
    expect(resolveUpstreamUrl(BASE, ['me'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['me', 'lainnya'])).toBeNull();
  });

  it('menolak path di luar allow-list', () => {
    expect(resolveUpstreamUrl(BASE, [])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['admin'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['auth', 'login'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['triage'])).toBeNull();
    expect(resolveUpstreamUrl(BASE, ['chat', 'history'])).toBeNull();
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
