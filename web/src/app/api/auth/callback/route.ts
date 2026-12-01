import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { fromNextCookies } from '@/data/auth/next-cookie-store';
import { writeSession } from '@/data/auth/session-cookies';
import { writeAccountRefreshToken } from '@/data/auth/account-session-cookies';
import { readAuthUserClaims } from '@/data/auth/jwt-claims';
import { authRepository, env } from '../../_lib/context';
import { sanitizeRelativeRedirectPath } from '@/core/security/redirect-path';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');
  const errorDescription = url.searchParams.get('error_description');
  const next = sanitizeRelativeRedirectPath(url.searchParams.get('next'), '/app/pengaturan');

  if (error) {
    const errorParam = encodeURIComponent(error);
    const descParam = errorDescription ? `&error_description=${encodeURIComponent(errorDescription)}` : '';
    return NextResponse.redirect(new URL(`/login?error=${errorParam}${descParam}`, url.origin), 307);
  }

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=missing_code', url.origin), 307);
  }

  try {
    const cookieStore = await cookies();
    const verifier = cookieStore.get('sb-code-verifier')?.value;
    const session = await authRepository.exchangeCode(code, verifier);
    const identity = readAuthUserClaims(session.accessToken);
    writeAccountRefreshToken(cookieStore, identity.userId, session.refreshToken, env.cookieSecure);
    writeSession(fromNextCookies(cookieStore), session, env.cookieSecure);
    return NextResponse.redirect(new URL(next, url.origin), 307);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'auth_failed';
    return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(message)}`, url.origin), 307);
  }
}
