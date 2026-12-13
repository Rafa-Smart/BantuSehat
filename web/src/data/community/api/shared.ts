import { CSRF_HEADER } from '@/core/security/csrf';

const base = '/api/healty/community';

export async function communityRequest<T>(path: string, init?: RequestInit): Promise<T> {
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
