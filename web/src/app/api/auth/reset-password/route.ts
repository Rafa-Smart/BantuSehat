import { authRateLimiter, clientIpFromHeaders } from '@/core/security/rate-limit';
import { isRequestAllowed } from '@/core/security/csrf';
import { ResetPasswordUseCase } from '@/domain/usecases/reset-password';
import { createAuthRepository } from '@/composition/auth';
import { errorResponse, forbidden, jsonResponse, readJsonBody, tooManyRequests } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const body = await readJsonBody(request);
  const ip = clientIpFromHeaders(request.headers);
  const decision = authRateLimiter.check(`reset:ip:${ip}`, { limit: 10, windowSeconds: 3600 });
  if (!decision.allowed) return tooManyRequests(decision.retryAfterSeconds);
  try {
    await new ResetPasswordUseCase(createAuthRepository('')).execute(String(body.accessToken ?? ''), String(body.newPassword ?? ''));
    return jsonResponse({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
