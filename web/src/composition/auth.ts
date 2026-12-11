// Titik rakit auth sisi server (BFF). Hanya diimpor oleh route handler di src/app/api/**.
import { cookies } from 'next/headers';
import { loadServerEnv } from '@/core/config/env';
import { readAuthUserClaims } from '@/domain/auth/jwt-claims';
import { ResolveSessionUseCase, type SessionResolution } from '@/domain/usecases/resolve-session';
import { accountAccess, type AccountAccess } from '@/data/auth/account-access';
import { syncAccountRefreshToken } from '@/data/auth/account-session-cookies';
import { fromNextCookies } from '@/data/auth/next-cookie-store';
import { clearSession, readStoredSession, writeSession } from '@/data/auth/session-cookies';
import { SupabaseAuthRepository } from '@/data/auth/supabase-auth-repository';

export { validUserId, upstreamRequest } from '@/data/auth/account-access';
export {
  clearAccountRefreshToken,
  clearAllAccountRefreshTokens,
  readAccountRefreshToken,
  writeAccountRefreshToken,
} from '@/data/auth/account-session-cookies';
export { fromNextCookies } from '@/data/auth/next-cookie-store';
export { clearSession, writeSession } from '@/data/auth/session-cookies';

export const env = loadServerEnv();

export function createAuthRepository(recoveryRedirectUrl: string): SupabaseAuthRepository {
  return new SupabaseAuthRepository({
    url: env.supabaseUrl,
    publishableKey: env.supabasePublishableKey,
    recoveryRedirectUrl,
  });
}

/** Satu instance bersama agar refresh single-flight berlaku antar-request. */
export const authRepository: SupabaseAuthRepository = createAuthRepository('');
export const sessionResolver: ResolveSessionUseCase = new ResolveSessionUseCase(authRepository);

/** Membaca cookie sesi, me-refresh bila perlu, dan menyinkronkan cookie. */
export async function resolveRequestSession(): Promise<SessionResolution> {
  const cookieJar = await cookies();
  const store = fromNextCookies(cookieJar);
  const stored = readStoredSession(store);
  const resolution = await sessionResolver.execute(stored);
  if (resolution.status === 'active' && resolution.refreshed) {
    writeSession(store, resolution.refreshed, env.cookieSecure);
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
      env.cookieSecure,
      resolution.refreshed !== null,
    );
  }
  if (resolution.status === 'signed-out' && resolution.clearCookies)
    clearSession(store);
  return resolution;
}

/** Access token untuk akun `userId` (sesi root atau cookie akun), atau null bila belum terhubung. */
export async function resolveAccountAccess(userId: string): Promise<AccountAccess | null> {
  return accountAccess(userId, {
    jar: await cookies(),
    resolveRequestSession,
    authRepository,
    cookieSecure: env.cookieSecure,
  });
}
