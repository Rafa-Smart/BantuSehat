import { authRateLimiter, clientIpFromHeaders } from '@/core/security/rate-limit';
import { isRequestAllowed } from '@/core/security/csrf';
import { VerifyRecoveryTokenUseCase } from '@/domain/usecases/verify-recovery-token';
import { createAuthRepository } from '@/composition/auth';
import { errorResponse, forbidden, jsonResponse, readJsonBody, tooManyRequests } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const body = await readJsonBody(request);
  const ip = clientIpFromHeaders(request.headers);
  const decision = authRateLimiter.check(`verify-recovery:ip:${ip}`, { limit: 10, windowSeconds: 3600 });
  if (!decision.allowed) return tooManyRequests(decision.retryAfterSeconds);
  try {
    const accessToken = await new VerifyRecoveryTokenUseCase(createAuthRepository('')).execute(String(body.tokenHash ?? ''));
    return jsonResponse({ accessToken });
  } catch (error) {
    return errorResponse(error);
  }
}
