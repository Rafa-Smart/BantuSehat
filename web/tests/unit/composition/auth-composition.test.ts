import { describe, expect, it } from 'vitest';
import * as composition from '@/composition/auth';
import * as context from '@/app/api/_lib/context';
import * as session from '@/app/api/_lib/session';
import * as legacyClaims from '@/data/auth/jwt-claims';
import * as domainClaims from '@/domain/auth/jwt-claims';
import { SupabaseAuthRepository } from '@/data/auth/supabase-auth-repository';
import { ResolveSessionUseCase } from '@/domain/usecases/resolve-session';

describe('composition root auth', () => {
  it('_lib/context memakai instance yang sama dengan composition (tidak membuat instance kedua)', () => {
    expect(context.authRepository).toBe(composition.authRepository);
    expect(context.sessionResolver).toBe(composition.sessionResolver);
    expect(context.env).toBe(composition.env);
    expect(context.createAuthRepository).toBe(composition.createAuthRepository);
  });

  it('_lib/session meneruskan resolver sesi dari composition', () => {
    expect(session.resolveRequestSession).toBe(composition.resolveRequestSession);
  });

  it('authRepository dan sessionResolver dibuat sekali per modul', async () => {
    expect(composition.authRepository).toBeInstanceOf(SupabaseAuthRepository);
    expect(composition.sessionResolver).toBeInstanceOf(ResolveSessionUseCase);
    const again = await import('@/composition/auth');
    expect(again.authRepository).toBe(composition.authRepository);
    expect(again.sessionResolver).toBe(composition.sessionResolver);
  });

  it('createAuthRepository tetap membuat instance baru per panggilan', () => {
    expect(composition.createAuthRepository('x')).not.toBe(composition.createAuthRepository('x'));
  });

  it('data/auth/jwt-claims me-re-export fungsi domain', () => {
    expect(legacyClaims.readAuthUserClaims).toBe(domainClaims.readAuthUserClaims);
  });
});
