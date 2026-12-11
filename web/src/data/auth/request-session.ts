import { readAuthUserClaims } from '@/domain/auth/jwt-claims';
import type { ResolveSessionUseCase, SessionResolution } from '@/domain/usecases/resolve-session';
import { syncAccountRefreshToken } from './account-session-cookies';
import { fromNextCookies } from './next-cookie-store';
import { clearSession, readStoredSession, writeSession } from './session-cookies';

export interface RequestSessionDeps {
  /** Cookie jar route handler Next.js (hasil `cookies()`). */
  jar: Parameters<typeof fromNextCookies>[0];
  sessionResolver: Pick<ResolveSessionUseCase, 'execute'>;
  cookieSecure: boolean;
}

/** Membaca cookie sesi, me-refresh bila perlu, dan menyinkronkan cookie. */
export async function resolveRequestSessionWith(deps: RequestSessionDeps): Promise<SessionResolution> {
  const { jar: cookieJar, sessionResolver, cookieSecure } = deps;
  const store = fromNextCookies(cookieJar);
  const stored = readStoredSession(store);
  const resolution = await sessionResolver.execute(stored);
  if (resolution.status === 'active' && resolution.refreshed) {
    writeSession(store, resolution.refreshed, cookieSecure);
  }
  if (resolution.status === 'active' && stored) {
    // Migrate the currently active pre-vault web session into its own secure
    // cookie, so it becomes switchable without asking this user to log in again.
    const accountSession = resolution.refreshed ?? stored;
    const identity = readAuthUserClaims(resolution.accessToken);
    // Seed legacy sessions once. Replace an existing account cookie only when
    // this resolver itself rotated the root session token, avoiding stale
    // parallel requests overwriting a newer per-account refresh token.
    syncAccountRefreshToken(
      cookieJar,
      identity.userId,
      accountSession.refreshToken,
      cookieSecure,
      resolution.refreshed !== null,
    );
  }
  if (resolution.status === 'signed-out' && resolution.clearCookies)
    clearSession(store);
  return resolution;
}
