import { accountRateLimitKey, authRateLimiter, clientIpFromHeaders } from '@/core/security/rate-limit';
import { isRequestAllowed } from '@/core/security/csrf';
import { RequestPasswordRecoveryUseCase } from '@/domain/usecases/request-password-recovery';
import { createAuthRepository } from '@/composition/auth';
import { errorResponse, forbidden, jsonResponse, readJsonBody, tooManyRequests } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const body = await readJsonBody(request);
  const ip = clientIpFromHeaders(request.headers);
  const ipDecision = authRateLimiter.check(`recover:ip:${ip}`, { limit: 10, windowSeconds: 3600 });
  if (!ipDecision.allowed) return tooManyRequests(ipDecision.retryAfterSeconds);
  const accountDecision = authRateLimiter.check(accountRateLimitKey('recover', String(body.email ?? '')), { limit: 3, windowSeconds: 3600 });
  if (!accountDecision.allowed) return tooManyRequests(accountDecision.retryAfterSeconds);
  const redirect = new URL('/atur-ulang-sandi', request.url).toString();
  try {
    await new RequestPasswordRecoveryUseCase(createAuthRepository(redirect)).execute(String(body.email ?? ''));
    return jsonResponse({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
