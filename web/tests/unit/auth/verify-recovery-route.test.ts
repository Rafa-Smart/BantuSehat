import { afterEach, describe, expect, it } from 'vitest';

function buildRequest(body: unknown, csrf = true): Request {
  const headers = new Headers({ host: 'app.test', accept: 'application/json', 'content-type': 'application/json' });
  if (csrf) {
    headers.set('x-healty-csrf', '1');
    headers.set('origin', 'https://app.test');
  }
  return new Request('https://app.test/api/auth/verify-recovery', {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
}

describe('POST /api/auth/verify-recovery', () => {
  const realFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it('menolak tanpa header CSRF', async () => {
    const { POST } = await import('@/app/api/auth/verify-recovery/route');
    const response = await POST(buildRequest({ tokenHash: 'abc' }, false));
    expect(response.status).toBe(403);
  });

  it('menukar token_hash lewat POST /auth/v1/verify dan mengembalikan accessToken', async () => {
    let capturedUrl = '';
    let capturedBody = '';
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      capturedUrl = String(input);
      capturedBody = String(init?.body ?? '');
      return new Response(
        JSON.stringify({ access_token: 'session-token', refresh_token: 'rt', expires_in: 3600 }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }) as typeof fetch;

    const { POST } = await import('@/app/api/auth/verify-recovery/route');
    const response = await POST(buildRequest({ tokenHash: 'abc123' }));
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({ accessToken: 'session-token' });
    expect(capturedUrl).toContain('/auth/v1/verify');
    expect(JSON.parse(capturedBody)).toEqual({ type: 'recovery', token_hash: 'abc123' });
  });

  it('token_hash kosong ditolak tanpa memanggil Supabase', async () => {
    let called = false;
    globalThis.fetch = (async () => { called = true; return new Response(null, { status: 200 }); }) as typeof fetch;

    const { POST } = await import('@/app/api/auth/verify-recovery/route');
    const response = await POST(buildRequest({}));
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.detail).toBe('Tautan pemulihan tidak valid. Minta tautan baru.');
    expect(called).toBe(false);
  });

  it('token_hash kedaluwarsa/dipakai pemindai email => Supabase menolak, respons 400 dengan pesan jelas', async () => {
    globalThis.fetch = (async () => new Response(JSON.stringify({ error_code: 'otp_expired' }), {
      status: 403,
      headers: { 'content-type': 'application/json' },
    })) as typeof fetch;

    const { POST } = await import('@/app/api/auth/verify-recovery/route');
    const response = await POST(buildRequest({ tokenHash: 'sudah-dipakai' }));
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.detail).toContain('tidak valid atau sudah kedaluwarsa');
  });
});
