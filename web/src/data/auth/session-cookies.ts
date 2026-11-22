import type { AuthSession, StoredSession } from '@/domain/entities/auth-session';

export const SESSION_COOKIES = { access: 'healty_at', refresh: 'healty_rt', expires: 'healty_exp' } as const;

const REFRESH_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export interface CookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: 'lax';
  path: '/';
  maxAge: number;
}

export interface CookieStore {
  get(name: string): string | undefined;
  set(name: string, value: string, options: CookieOptions): void;
  delete(name: string): void;
}

export function readStoredSession(store: CookieStore): StoredSession | null {
  const refreshToken = store.get(SESSION_COOKIES.refresh);
  const expiresAt = Number(store.get(SESSION_COOKIES.expires));
  if (!refreshToken || !Number.isFinite(expiresAt) || expiresAt <= 0) return null;
  return { accessToken: store.get(SESSION_COOKIES.access) ?? null, refreshToken, expiresAt };
}

export function writeSession(store: CookieStore, session: AuthSession, secure: boolean, now: number = Date.now()): void {
  const base = { httpOnly: true, secure, sameSite: 'lax', path: '/' } as const;
  const accessMaxAge = Math.max(1, Math.floor((session.expiresAt - now) / 1000));
  store.set(SESSION_COOKIES.access, session.accessToken, { ...base, maxAge: accessMaxAge });
  store.set(SESSION_COOKIES.refresh, session.refreshToken, { ...base, maxAge: REFRESH_MAX_AGE_SECONDS });
  store.set(SESSION_COOKIES.expires, String(session.expiresAt), { ...base, maxAge: REFRESH_MAX_AGE_SECONDS });
}

export function clearSession(store: CookieStore): void {
  for (const name of Object.values(SESSION_COOKIES)) store.delete(name);
}
