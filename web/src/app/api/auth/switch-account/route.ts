import { cookies } from 'next/headers';
import { isRequestAllowed } from '@/core/security/csrf';
import { fromNextCookies } from '@/data/auth/next-cookie-store';
import { writeSession } from '@/data/auth/session-cookies';
import {
  readAccountRefreshToken,
  clearAccountRefreshToken,
  writeAccountRefreshToken,
} from '@/data/auth/account-session-cookies';
import { readAuthUserClaims } from '@/data/auth/jwt-claims';
import { authRepository, env } from '../../_lib/context';
import { errorResponse, forbidden, jsonResponse, readJsonBody } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  const body = await readJsonBody(request);
  try {
    const cookieStore = await cookies();
    const removeUserId = String(body.removeUserId ?? '').trim();
    if (removeUserId) {
      clearAccountRefreshToken(cookieStore, removeUserId, env.cookieSecure);
      return jsonResponse({ removed: true });
    }
    const requestedUserId = String(body.userId ?? '').trim();
    const oauthRefreshToken = String(body.refreshToken ?? '').trim();
    const refreshToken = requestedUserId
      ? readAccountRefreshToken(cookieStore, requestedUserId)
      : oauthRefreshToken;

    if (!refreshToken) {
      return jsonResponse({
        code: 'ACCOUNT_SESSION_MISSING',
        error: 'Sesi akun ini belum tersimpan di server. Tambahkan ulang akun untuk menghubungkan sesi amannya.',
      }, 404);
    }

    // Always ask Supabase to validate/rotate the token. Never trust access tokens
    // supplied by browser JavaScript when activating a patient session.
    const session = await authRepository.refresh(refreshToken);
    const identity = readAuthUserClaims(session.accessToken);
    if (requestedUserId && identity.userId !== requestedUserId) {
      // Refresh tokens rotate; retain the rotated token under the identity it
      // actually belongs to, then reject the mismatched account selection.
      writeAccountRefreshToken(cookieStore, identity.userId, session.refreshToken, env.cookieSecure);
      clearAccountRefreshToken(cookieStore, requestedUserId, env.cookieSecure);
      return jsonResponse({ error: 'Sesi autentikasi tidak cocok dengan akun yang dipilih.' }, 403);
    }

    writeAccountRefreshToken(cookieStore, identity.userId, session.refreshToken, env.cookieSecure);
    writeSession(fromNextCookies(cookieStore), session, env.cookieSecure);
    return jsonResponse({ switched: true, account: identity });
  } catch (error) {
    return errorResponse(error);
  }
}
