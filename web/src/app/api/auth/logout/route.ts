import { cookies } from 'next/headers';
import { isRequestAllowed } from '@/core/security/csrf';
import { fromNextCookies } from '@/data/auth/next-cookie-store';
import { clearSession } from '@/data/auth/session-cookies';
import { clearAllAccountRefreshTokens, clearAccountRefreshToken } from '@/data/auth/account-session-cookies';
import { env } from '../../_lib/context';
import { forbidden, jsonResponse, readJsonBody } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const body = await readJsonBody(request);
  const cookieStore = await cookies();
  clearSession(fromNextCookies(cookieStore));
  if (body.allAccounts === true) {
    clearAllAccountRefreshTokens(cookieStore, env.cookieSecure);
  } else if (typeof body.userId === 'string' && body.userId.trim()) {
    clearAccountRefreshToken(cookieStore, body.userId.trim(), env.cookieSecure);
  }
  return jsonResponse({ signedIn: false });
}
