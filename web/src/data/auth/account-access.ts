import { readAuthUserClaims } from "@/domain/auth/jwt-claims";
import type { AuthSession } from "@/domain/entities/auth-session";
import type { IAuthRepository } from "@/domain/repositories/auth-repository";
import type { SessionResolution } from "@/domain/usecases/resolve-session";
import {
  readAccountRefreshToken,
  writeAccountRefreshToken,
} from "./account-session-cookies";
import { fromNextCookies } from "./next-cookie-store";
import { readStoredSession, writeSession } from "./session-cookies";

/** Cookie jar route handler Next.js (hasil `cookies()`). */
export type AccountAccessJar = Parameters<typeof fromNextCookies>[0];

export interface AccountAccessDeps {
  jar: AccountAccessJar;
  resolveRequestSession: () => Promise<SessionResolution>;
  authRepository: Pick<IAuthRepository, "refresh">;
  cookieSecure: boolean;
}

export interface AccountAccess {
  jar: AccountAccessJar;
  accessToken: string;
  session: AuthSession | null;
}

export function validUserId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

/** Access token terverifikasi untuk akun `userId`: sesi root bila cocok, selain itu cookie akun. */
export async function accountAccess(
  userId: string,
  deps: AccountAccessDeps,
): Promise<AccountAccess | null> {
  const { jar, resolveRequestSession, authRepository, cookieSecure } = deps;
  const rootSession = readStoredSession(fromNextCookies(jar));
  let rootMatches = false;
  if (rootSession?.accessToken) {
    try {
      rootMatches =
        readAuthUserClaims(rootSession.accessToken).userId === userId;
    } catch {
      /* Ignore malformed cached access tokens. */
    }
  }
  if (rootMatches) {
    const active = await resolveRequestSession();
    if (
      active.status === "active" &&
      readAuthUserClaims(active.accessToken).userId === userId
    ) {
      return {
        jar,
        accessToken: active.accessToken,
        session: active.refreshed,
      };
    }
  }

  let refreshToken = readAccountRefreshToken(jar, userId);
  if (!refreshToken) {
    // Resolving the active legacy session migrates it into a per-account cookie.
    const active = await resolveRequestSession();
    if (
      active.status === "active" &&
      readAuthUserClaims(active.accessToken).userId === userId
    ) {
      // It already validated/refreshed this exact session. Reusing it avoids
      // rotating the same refresh token twice in one request.
      return {
        jar,
        accessToken: active.accessToken,
        session: active.refreshed ?? null,
      };
    }
    refreshToken = readAccountRefreshToken(jar, userId);
  }
  if (!refreshToken) return null;
  const session = await authRepository.refresh(refreshToken);
  const identity = readAuthUserClaims(session.accessToken);
  if (identity.userId !== userId) return null;
  writeAccountRefreshToken(jar, userId, session.refreshToken, cookieSecure);
  const activeStored = readStoredSession(fromNextCookies(jar));
  if (
    activeStored?.accessToken &&
    readAuthUserClaims(activeStored.accessToken).userId === userId
  ) {
    writeSession(fromNextCookies(jar), session, cookieSecure);
  }
  return { jar, accessToken: session.accessToken, session };
}

export function upstreamRequest(
  request: Request,
  method: "GET" | "PUT",
  body?: string,
): Request {
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  return new Request(request.url, { method, headers, body });
}
