import { loadServerEnv } from '@/core/config/env';
import { SupabaseAuthRepository } from '@/data/auth/supabase-auth-repository';
import { ResolveSessionUseCase } from '@/domain/usecases/resolve-session';

export const env = loadServerEnv();

export function createAuthRepository(recoveryRedirectUrl: string): SupabaseAuthRepository {
  return new SupabaseAuthRepository({
    url: env.supabaseUrl,
    publishableKey: env.supabasePublishableKey,
    recoveryRedirectUrl,
  });
}

/** Satu instance bersama agar refresh single-flight berlaku antar-request. */
export const authRepository = createAuthRepository('');
export const sessionResolver = new ResolveSessionUseCase(authRepository);
