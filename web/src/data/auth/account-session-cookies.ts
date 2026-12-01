const ACCOUNT_REFRESH_COOKIE_PREFIX = "healty_account_rt_";
const ACCOUNT_REFRESH_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export interface AccountSessionCookieJar {
  get(name: string): { value: string } | undefined;
  getAll(): Array<{ name: string; value: string }>;
  set(
    name: string,
    value: string,
    options: {
      httpOnly: true;
      secure: boolean;
      sameSite: "lax";
      path: "/api/auth";
      maxAge: number;
    },
  ): void;
}

function safeAccountId(userId: string): string {
  const normalized = userId.trim();
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(normalized)) {
    throw new Error("Identitas akun tidak valid.");
  }
  return normalized;
}

export function accountRefreshCookieName(userId: string): string {
  return `${ACCOUNT_REFRESH_COOKIE_PREFIX}${safeAccountId(userId)}`;
}

export function readAccountRefreshToken(
  jar: AccountSessionCookieJar,
  userId: string,
): string | null {
  return jar.get(accountRefreshCookieName(userId))?.value ?? null;
}

export function writeAccountRefreshToken(
  jar: AccountSessionCookieJar,
  userId: string,
  refreshToken: string,
  secure: boolean,
): void {
  jar.set(accountRefreshCookieName(userId), refreshToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: ACCOUNT_REFRESH_MAX_AGE_SECONDS,
  });
}

/** Keep a newer per-account token when a parallel request still carries an old root cookie. */
export function syncAccountRefreshToken(
  jar: AccountSessionCookieJar,
  userId: string,
  refreshToken: string,
  secure: boolean,
  rotated: boolean,
): void {
  if (rotated || !readAccountRefreshToken(jar, userId)) {
    writeAccountRefreshToken(jar, userId, refreshToken, secure);
  }
}

export function clearAccountRefreshToken(
  jar: AccountSessionCookieJar,
  userId: string,
  secure: boolean,
): void {
  jar.set(accountRefreshCookieName(userId), "", {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 0,
  });
}

export function clearAllAccountRefreshTokens(
  jar: AccountSessionCookieJar,
  secure: boolean,
): void {
  for (const cookie of jar.getAll()) {
    if (cookie.name.startsWith(ACCOUNT_REFRESH_COOKIE_PREFIX)) {
      jar.set(cookie.name, "", {
        httpOnly: true,
        secure,
        sameSite: "lax",
        path: "/api/auth",
        maxAge: 0,
      });
    }
  }
}
