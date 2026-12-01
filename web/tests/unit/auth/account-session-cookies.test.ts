import { describe, expect, it } from "vitest";
import {
  clearAccountRefreshToken,
  clearAllAccountRefreshTokens,
  readAccountRefreshToken,
  syncAccountRefreshToken,
  writeAccountRefreshToken,
  type AccountSessionCookieJar,
} from "@/data/auth/account-session-cookies";

class MemoryCookieJar implements AccountSessionCookieJar {
  values = new Map<string, { value: string; options?: unknown }>();
  get(name: string) {
    const item = this.values.get(name);
    return item ? { value: item.value } : undefined;
  }
  getAll() {
    return [...this.values].map(([name, item]) => ({
      name,
      value: item.value,
    }));
  }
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
  ) {
    this.values.set(name, { value, options });
    if (options.maxAge === 0) this.values.delete(name);
  }
}

describe("account-scoped refresh cookies", () => {
  it("stores tokens as server-only auth-path cookies", () => {
    const jar = new MemoryCookieJar();
    writeAccountRefreshToken(jar, "user_123", "refresh-secret", true);
    expect(readAccountRefreshToken(jar, "user_123")).toBe("refresh-secret");
    expect(jar.values.get("healty_account_rt_user_123")?.options).toMatchObject(
      {
        httpOnly: true,
        secure: true,
        path: "/api/auth",
      },
    );
  });

  it("does not let a parallel stale root session overwrite the newer account token", () => {
    const jar = new MemoryCookieJar();
    writeAccountRefreshToken(jar, "user-a", "rotated-token", true);
    syncAccountRefreshToken(jar, "user-a", "stale-token", true, false);
    expect(readAccountRefreshToken(jar, "user-a")).toBe("rotated-token");

    syncAccountRefreshToken(jar, "user-a", "latest-token", true, true);
    expect(readAccountRefreshToken(jar, "user-a")).toBe("latest-token");
  });

  it("removes one account or all device sessions", () => {
    const jar = new MemoryCookieJar();
    writeAccountRefreshToken(jar, "user-a", "refresh-a", true);
    writeAccountRefreshToken(jar, "user-b", "refresh-b", true);
    clearAccountRefreshToken(jar, "user-a", true);
    expect(readAccountRefreshToken(jar, "user-a")).toBeNull();
    expect(readAccountRefreshToken(jar, "user-b")).toBe("refresh-b");
    clearAllAccountRefreshTokens(jar, true);
    expect(jar.getAll()).toEqual([]);
  });

  it("rejects cookie names derived from malformed account ids", () => {
    const jar = new MemoryCookieJar();
    expect(() => readAccountRefreshToken(jar, "../other")).toThrow();
  });
});
