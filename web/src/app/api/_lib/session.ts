import { cookies } from 'next/headers';
import { fromNextCookies } from '@/data/auth/next-cookie-store';
import { clearSession, readStoredSession, writeSession } from '@/data/auth/session-cookies';
import type { SessionResolution } from '@/domain/usecases/resolve-session';
import { env, sessionResolver } from './context';

/** Membaca cookie sesi, me-refresh bila perlu, dan menyinkronkan cookie. */
export async function resolveRequestSession(): Promise<SessionResolution> {
  const store = fromNextCookies(await cookies());
  const resolution = await sessionResolver.execute(readStoredSession(store));
  if (resolution.status === 'active' && resolution.refreshed) {
    writeSession(store, resolution.refreshed, env.cookieSecure);
  }
  if (resolution.status === 'signed-out' && resolution.clearCookies) clearSession(store);
  return resolution;
}
