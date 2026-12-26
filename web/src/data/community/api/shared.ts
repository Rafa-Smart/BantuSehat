import { CSRF_HEADER } from '@/core/security/csrf';

const base = '/api/healty/community';

const inFlightReads = new Map<string, Promise<unknown>>();

/** GET identik yang sedang berjalan dipakai bersama (mis. `/me` dari shell dan dashboard) agar tidak menggandakan permintaan. */
export function communityRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const isShareableRead = (!init || (!init.method || init.method === 'GET') && !init.body && !init.signal);
  if (!isShareableRead) return send<T>(path, init);
  const pending = inFlightReads.get(path) as Promise<T> | undefined;
  if (pending) return pending;
  const request = send<T>(path, init).finally(() => inFlightReads.delete(path));
  inFlightReads.set(path, request);
  return request;
}

async function send<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${base}${path}`, {
    cache: 'no-store',
    ...init,
    headers: {
      [CSRF_HEADER]: '1',
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { detail?: string };
    throw new Error(body.detail || 'Layanan komunitas belum tersedia. Coba lagi nanti.');
  }
  return response.json() as Promise<T>;
}

export function communityJson(method: string, body: unknown): RequestInit {
  return { method, body: JSON.stringify(body) };
}
