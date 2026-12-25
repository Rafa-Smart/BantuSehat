import { describe, expect, it, vi } from 'vitest';
import { ApiException, GENERIC_ERROR, NETWORK_ERROR, TIMEOUT_ERROR } from '@/core/network/errors';
import { HttpClient } from '@/core/network/http-client';
import { CSRF_HEADER } from '@/core/security/csrf';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function clientWith(impl: (url: string, init: RequestInit) => Promise<Response>) {
  const fetchImpl = vi.fn(impl) as unknown as typeof fetch;
  return { client: new HttpClient({ baseUrl: '/api/healty', fetchImpl }), fetchImpl: fetchImpl as unknown as ReturnType<typeof vi.fn> };
}

describe('HttpClient', () => {
  it('GET mengembalikan JSON, memakai query dan header CSRF', async () => {
    const { client, fetchImpl } = clientWith(async () => json(200, { ok: true }));
    const result = await client.get<{ ok: boolean }>('/radar/nearby', { lat: '1', lng: '2' });
    expect(result).toEqual({ ok: true });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/healty/radar/nearby?lat=1&lng=2');
    expect((init.headers as Record<string, string>)[CSRF_HEADER]).toBe('1');
    expect(init.credentials).toBe('same-origin');
  });

  it('POST mengirim JSON beserta content-type', async () => {
    const { client, fetchImpl } = clientWith(async () => json(200, {}));
    await client.post('/triage/chat', { message: 'halo' });
    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"message":"halo"}');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('POST multipart mengirim FormData tanpa content-type manual', async () => {
    const { client, fetchImpl } = clientWith(async () => json(200, {}));
    const form = new FormData();
    form.set('gender', 'male');
    await client.postMultipart('/lab/upload-doc', form);
    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(init.body).toBe(form);
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined();
  });

  it('204 tanpa isi menghasilkan objek kosong', async () => {
    const { client } = clientWith(async () => new Response(null, { status: 204 }));
    expect(await client.delete('/auth/me')).toEqual({});
  });

  it('401 memakai pesan sesi berakhir', async () => {
    const { client } = clientWith(async () => json(401, {}));
    await expect(client.get('/x')).rejects.toMatchObject({
      message: 'Sesi login berakhir. Silakan masuk kembali.',
      statusCode: 401,
    });
  });

  it('4xx memakai detail dari backend (string maupun objek)', async () => {
    const a = clientWith(async () => json(403, { detail: 'Anda belum memberikan persetujuan privasi.' }));
    await expect(a.client.get('/x')).rejects.toThrow('Anda belum memberikan persetujuan privasi.');
    const b = clientWith(async () => json(422, { detail: [{ msg: 'wajib' }] }));
    await expect(b.client.get('/x')).rejects.toThrow('[{"msg":"wajib"}]');
  });

  it('5xx mengabaikan detail dan memakai pesan gangguan', async () => {
    const { client } = clientWith(async () => json(500, { detail: 'stack trace rahasia' }));
    await expect(client.get('/x')).rejects.toThrow('Layanan BantuSehat sedang mengalami gangguan. Coba lagi nanti.');
  });

  it('kegagalan jaringan, timeout, dan error lain dipetakan ke pesan Indonesia', async () => {
    const net = clientWith(async () => { throw new TypeError('fetch failed'); });
    await expect(net.client.get('/x')).rejects.toThrow(NETWORK_ERROR);
    const timeout = clientWith(async () => { throw Object.assign(new Error('t'), { name: 'TimeoutError' }); });
    await expect(timeout.client.get('/x')).rejects.toThrow(TIMEOUT_ERROR);
    const other = clientWith(async () => { throw new Error('aneh'); });
    await expect(other.client.get('/x')).rejects.toThrow(GENERIC_ERROR);
  });

  it('respons 200 dengan JSON rusak menjadi ApiException generik', async () => {
    const { client } = clientWith(async () => new Response('{bukan json', { status: 200 }));
    await expect(client.get('/x')).rejects.toBeInstanceOf(ApiException);
  });
});
