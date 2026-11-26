import { cookies } from 'next/headers';
import { isRequestAllowed } from '@/core/security/csrf';
import { fromNextCookies } from '@/data/auth/next-cookie-store';
import { writeSession } from '@/data/auth/session-cookies';
import { authRepository, env } from '../../_lib/context';
import { errorResponse, forbidden, jsonResponse, readJsonBody } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const body = await readJsonBody(request);
  const refreshToken = String(body.refreshToken ?? '').trim();
  const accessToken = String(body.accessToken ?? '').trim();
  const expiresAt = Number(body.expiresAt) || (Date.now() + 3600 * 1000);

  if (!refreshToken) {
    return jsonResponse({ error: 'Refresh token diperlukan untuk beralih akun' }, 400);
  }

  try {
    const session = accessToken
      ? { accessToken, refreshToken, expiresAt }
      : await authRepository.refresh(refreshToken);
    const cookieStore = await cookies();
    writeSession(fromNextCookies(cookieStore), session, env.cookieSecure);
    return jsonResponse({
      switched: true,
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresAt: session.expiresAt,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
