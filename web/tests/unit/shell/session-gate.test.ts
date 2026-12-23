// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  claimReminderSync,
  clearSessionGate,
  loadSessionGate,
  readSessionGate,
  SessionGateUnauthenticated,
} from '@/data/session/session-gate';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const bootstrap = (role: string, accepted: boolean | null, needs: boolean | null) =>
  json(200, { member: { role }, consent: accepted === null ? null : { accepted }, needs_onboarding: needs });

afterEach(() => {
  clearSessionGate();
  vi.useRealTimers();
});

describe('session gate', () => {
  it('satu request /me/bootstrap untuk pemanggil bersamaan, lalu dipakai ulang selama 60 detik', async () => {
    const fetcher = vi.fn(async (_url: string | URL | Request) => bootstrap('patient', true, false));
    const [a, b] = await Promise.all([loadSessionGate({ fetcher: fetcher as typeof fetch }), loadSessionGate({ fetcher: fetcher as typeof fetch })]);
    await loadSessionGate({ fetcher: fetcher as typeof fetch });
    expect(a).toEqual({ role: 'patient', consentAccepted: true, needsOnboarding: false });
    expect(b).toBe(a);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toBe('/api/healty/me/bootstrap');
    await loadSessionGate({ fetcher: fetcher as typeof fetch, force: true });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('hanya gerbang yang lolos disimpan ke sessionStorage', async () => {
    await loadSessionGate({ fetcher: async () => bootstrap('patient', false, false) });
    expect(readSessionGate()).toBeNull();
    await loadSessionGate({ force: true, fetcher: async () => bootstrap('patient', true, true) });
    expect(readSessionGate()).toBeNull();
    await loadSessionGate({ force: true, fetcher: async () => bootstrap('patient', true, false) });
    expect(JSON.parse(window.sessionStorage.getItem('healty:session-gate:v1') ?? 'null')).toMatchObject({ role: 'patient' });
    await loadSessionGate({ force: true, fetcher: async () => bootstrap('doctor', null, null) });
    expect(readSessionGate()).toEqual({ role: 'doctor', consentAccepted: null, needsOnboarding: null });
  });

  it('sesi kedaluwarsa (401) menghapus cache', async () => {
    await loadSessionGate({ fetcher: async () => bootstrap('patient', true, false) });
    await expect(loadSessionGate({ force: true, fetcher: async () => json(401, {}) })).rejects.toBeInstanceOf(
      SessionGateUnauthenticated,
    );
    expect(readSessionGate()).toBeNull();
    expect(window.sessionStorage.getItem('healty:session-gate:v1')).toBeNull();
  });

  it('gangguan server tidak menghapus cache yang sudah lolos', async () => {
    await loadSessionGate({ fetcher: async () => bootstrap('patient', true, false) });
    await expect(loadSessionGate({ force: true, fetcher: async () => json(503, {}) })).rejects.toThrow();
    expect(readSessionGate()).toMatchObject({ role: 'patient' });
  });

  it('backend lama tanpa endpoint bootstrap: tiga endpoint lama dipanggil paralel', async () => {
    const seen: string[] = [];
    const fetcher = vi.fn(async (url: string | URL | Request) => {
      const path = String(url);
      seen.push(path);
      if (path.endsWith('/me/bootstrap')) return json(404, {});
      if (path.endsWith('/community/me')) return json(200, { role: 'patient' });
      if (path.endsWith('/privacy/consent')) return json(200, { accepted: true });
      return json(500, {});
    });
    const gate = await loadSessionGate({ fetcher: fetcher as typeof fetch });
    expect(gate).toEqual({ role: 'patient', consentAccepted: true, needsOnboarding: null });
    expect(seen.slice(1).sort()).toEqual(['/api/healty/community/me', '/api/healty/privacy/consent', '/api/healty/profile/medical']);
  });

  it('sinkron pengingat dibatasi satu kali per jeda, direset saat ganti sesi', () => {
    expect(claimReminderSync(59_000, 1_000)).toBe(true);
    expect(claimReminderSync(59_000, 30_000)).toBe(false);
    expect(claimReminderSync(59_000, 60_000)).toBe(true);
    clearSessionGate();
    expect(claimReminderSync(59_000, 60_001)).toBe(true);
  });
});
