import { cookies } from 'next/headers';
import { isRequestAllowed } from '@/core/security/csrf';
import { fromNextCookies } from '@/data/auth/next-cookie-store';
import { clearSession } from '@/data/auth/session-cookies';
import { forbidden, jsonResponse } from '../../_lib/http';

export async function POST(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  clearSession(fromNextCookies(await cookies()));
  return jsonResponse({ signedIn: false });
}
