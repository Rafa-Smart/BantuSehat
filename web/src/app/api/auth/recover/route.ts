import { isRequestAllowed } from '@/core/security/csrf';
import { RequestPasswordRecoveryUseCase } from '@/domain/usecases/request-password-recovery';
import { createAuthRepository } from '@/composition/auth';
import { errorResponse, forbidden, jsonResponse, readJsonBody } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const body = await readJsonBody(request);
  const redirect = new URL('/atur-ulang-sandi', request.url).toString();
  try {
    await new RequestPasswordRecoveryUseCase(createAuthRepository(redirect)).execute(String(body.email ?? ''));
    return jsonResponse({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
