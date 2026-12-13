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
import { SignInPatientUseCase } from '@/domain/usecases/sign-in-patient';
import { errorResponse, forbidden, jsonResponse, readJsonBody } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const body = await readJsonBody(request);
  try {
    const session = await new SignInPatientUseCase(authRepository).execute(
      String(body.email ?? ''),
      String(body.password ?? ''),
    );
    const cookieStore = await cookies();
    const identity = readAuthUserClaims(session.accessToken);
    clearAllAccountRefreshTokens(cookieStore, env.cookieSecure);
    writeAccountRefreshToken(cookieStore, identity.userId, session.refreshToken, env.cookieSecure);
    writeSession(fromNextCookies(cookieStore), session, env.cookieSecure);
    return jsonResponse({ signedIn: true, userId: identity.userId });
  } catch (error) {
    return errorResponse(error);
  }
}
