// Titik rakit auth sisi server (BFF). Hanya diimpor oleh route handler di src/app/api/**.
import { cookies } from 'next/headers';
import { loadServerEnv } from '@/core/config/env';
import { ResolveSessionUseCase, type SessionResolution } from '@/domain/usecases/resolve-session';
import { accountAccess, type AccountAccess } from '@/data/auth/account-access';
import { resolveRequestSessionWith } from '@/data/auth/request-session';
import { SupabaseAuthRepository } from '@/data/auth/supabase-auth-repository';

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
  return resolveRequestSessionWith({ jar: await cookies(), sessionResolver, cookieSecure: env.cookieSecure });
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
