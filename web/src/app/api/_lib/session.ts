import { cookies } from "next/headers";
import { fromNextCookies } from "@/data/auth/next-cookie-store";
import {
  clearSession,
  readStoredSession,
  writeSession,
} from "@/data/auth/session-cookies";
import { syncAccountRefreshToken } from "@/data/auth/account-session-cookies";
import { readAuthUserClaims } from "@/data/auth/jwt-claims";
import type { SessionResolution } from "@/domain/usecases/resolve-session";
import { env, sessionResolver } from "./context";

/** Membaca cookie sesi, me-refresh bila perlu, dan menyinkronkan cookie. */
export async function resolveRequestSession(): Promise<SessionResolution> {
  const cookieJar = await cookies();
  const store = fromNextCookies(cookieJar);
  const stored = readStoredSession(store);
  const resolution = await sessionResolver.execute(stored);
  if (resolution.status === "active" && resolution.refreshed) {
    writeSession(store, resolution.refreshed, env.cookieSecure);
  }
  if (resolution.status === "active" && stored) {
    // Migrate the currently active pre-vault web session into its own secure
    // cookie, so it becomes switchable without asking this user to log in again.
    const accountSession = resolution.refreshed ?? stored;
    const identity = readAuthUserClaims(resolution.accessToken);
    // Seed legacy sessions once. Replace an existing account cookie only when
    // this resolver itself rotated the root session token, avoiding stale
    // parallel requests overwriting a newer per-account refresh token.
    syncAccountRefreshToken(
      cookieJar,
      identity.userId,
      accountSession.refreshToken,
      env.cookieSecure,
      resolution.refreshed !== null,
    );
  }
  if (resolution.status === "signed-out" && resolution.clearCookies)
    clearSession(store);
  return resolution;
}
