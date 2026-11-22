import { cookies } from 'next/headers';
import { isRequestAllowed } from '@/core/security/csrf';
import { fromNextCookies } from '@/data/auth/next-cookie-store';
import { writeSession } from '@/data/auth/session-cookies';
import { SignUpPatientUseCase } from '@/domain/usecases/sign-up-patient';
import { authRepository, env } from '../../_lib/context';
import { errorResponse, forbidden, jsonResponse, readJsonBody } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const body = await readJsonBody(request);
  try {
    const session = await new SignUpPatientUseCase(authRepository).execute(
      String(body.email ?? ''),
      String(body.password ?? ''),
    );
    if (session) writeSession(fromNextCookies(await cookies()), session, env.cookieSecure);
    return jsonResponse({ signedIn: session !== null });
  } catch (error) {
    return errorResponse(error);
  }
}
