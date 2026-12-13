import { isRequestAllowed } from "@/core/security/csrf";
import { resolveAccountAccess } from "@/composition/auth";
import { upstreamRequest, validUserId } from "@/domain/auth/account-request";
import {
  errorResponse,
  forbidden,
  jsonResponse,
  readJsonBody,
} from "../../_lib/http";
import { proxyToBackend } from "../../_lib/proxy";

export async function GET(request: Request) {
  try {
    const userId = new URL(request.url).searchParams.get("userId");
    if (!validUserId(userId))
      return jsonResponse({ detail: "Identitas akun tidak valid." }, 400);
    const access = await resolveAccountAccess(userId);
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
    const access = await resolveAccountAccess(userId);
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
