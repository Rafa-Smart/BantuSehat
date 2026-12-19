import { accountRateLimitKey, authRateLimiter, clientIpFromHeaders } from '@/core/security/rate-limit';
import { cookies } from 'next/headers';
import { isRequestAllowed } from '@/core/security/csrf';
import {
  authRepository,
  clearAllAccountRefreshTokens,
  env,
  fromNextCookies,
  writeAccountRefreshToken,
  writeSession,
} from '@/composition/auth';
import { readAuthUserClaims } from '@/domain/auth/jwt-claims';
import { SignUpPatientUseCase } from '@/domain/usecases/sign-up-patient';
import { errorResponse, forbidden, jsonResponse, readJsonBody, tooManyRequests } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const body = await readJsonBody(request);
  const ip = clientIpFromHeaders(request.headers);
  const ipDecision = authRateLimiter.check(`signup:ip:${ip}`, { limit: 10, windowSeconds: 3600 });
  if (!ipDecision.allowed) return tooManyRequests(ipDecision.retryAfterSeconds);
  const accountDecision = authRateLimiter.check(accountRateLimitKey('signup', String(body.email ?? '')), { limit: 5, windowSeconds: 3600 });
  if (!accountDecision.allowed) return tooManyRequests(accountDecision.retryAfterSeconds);
  try {
    const session = await new SignUpPatientUseCase(authRepository).execute(
      String(body.email ?? ''),
      String(body.password ?? ''),
    );
    let userId: string | undefined;
    if (session) {
      const cookieStore = await cookies();
      const identity = readAuthUserClaims(session.accessToken);
      userId = identity.userId;
      clearAllAccountRefreshTokens(cookieStore, env.cookieSecure);
      writeAccountRefreshToken(cookieStore, identity.userId, session.refreshToken, env.cookieSecure);
      writeSession(fromNextCookies(cookieStore), session, env.cookieSecure);
    }
    return jsonResponse({ signedIn: session !== null, userId });
  } catch (error) {
    return errorResponse(error);
  }
}
