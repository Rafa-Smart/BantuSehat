import { cookies } from "next/headers";
import { isRequestAllowed } from "@/core/security/csrf";
import {
  readAccountRefreshToken,
  writeAccountRefreshToken,
} from "@/data/auth/account-session-cookies";
import { readAuthUserClaims } from "@/data/auth/jwt-claims";
import { authRepository, env } from "../../_lib/context";
import {
  errorResponse,
  forbidden,
  jsonResponse,
  readJsonBody,
} from "../../_lib/http";
import { resolveRequestSession } from "../../_lib/session";
import { readStoredSession, writeSession } from "@/data/auth/session-cookies";
import { fromNextCookies } from "@/data/auth/next-cookie-store";
import { proxyToBackend } from "../../_lib/proxy";

function validUserId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
}

async function accountAccess(userId: string) {
  const jar = await cookies();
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
  writeAccountRefreshToken(jar, userId, session.refreshToken, env.cookieSecure);
  const activeStored = readStoredSession(fromNextCookies(jar));
  if (
    activeStored?.accessToken &&
    readAuthUserClaims(activeStored.accessToken).userId === userId
  ) {
    writeSession(fromNextCookies(jar), session, env.cookieSecure);
  }
  return { jar, accessToken: session.accessToken, session };
}

function upstreamRequest(
  request: Request,
  method: "GET" | "PUT",
  body?: string,
): Request {
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  return new Request(request.url, { method, headers, body });
}

export async function GET(request: Request) {
  try {
    const userId = new URL(request.url).searchParams.get("userId");
    if (!validUserId(userId))
      return jsonResponse({ detail: "Identitas akun tidak valid." }, 400);
    const access = await accountAccess(userId);
    if (!access)
      return jsonResponse(
        { detail: "Sesi akun perlu dihubungkan ulang." },
        404,
      );
    const response = await proxyToBackend(
      upstreamRequest(request, "GET"),
      ["profile", "account-label"],
      access.accessToken,
    );
    if (!response.ok) return response;
    const data = await response.json().catch(() => ({}));
    return jsonResponse({
      userId,
      accountLabel:
        typeof data.account_label === "string" ? data.account_label : "",
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request) {
  if (!isRequestAllowed(request.method, request.headers)) return forbidden();
  try {
    const body = await readJsonBody(request);
    const userId = body.userId;
    const accountLabel = body.accountLabel;
    if (
      !validUserId(userId) ||
      typeof accountLabel !== "string" ||
      accountLabel.length > 128
    ) {
      return jsonResponse({ detail: "Data label akun tidak valid." }, 400);
    }
    const access = await accountAccess(userId);
    if (!access)
      return jsonResponse(
        { detail: "Sesi akun perlu dihubungkan ulang." },
        404,
      );
    const response = await proxyToBackend(
      upstreamRequest(
        request,
        "PUT",
        JSON.stringify({ account_label: accountLabel }),
      ),
      ["profile", "account-label"],
      access.accessToken,
    );
    if (!response.ok) return response;
    const data = await response.json().catch(() => ({}));
    return jsonResponse({
      userId,
      accountLabel:
        typeof data.account_label === "string" ? data.account_label : "",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
