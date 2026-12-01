import { afterEach, describe, expect, it } from 'vitest';
import {
  buildGoogleOAuthUrl,
  consumeOAuthNextPath,
  rememberOAuthNextPath,
  sanitizeRelativeRedirectPath,
} from '@/data/auth/auth-client';

describe('Web Google OAuth Redirect Helpers', () => {
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it('sanitizes relative redirect paths and blocks open redirects', () => {
    expect(sanitizeRelativeRedirectPath('/app')).toBe('/app');
    expect(sanitizeRelativeRedirectPath('/app/pengaturan')).toBe('/app/pengaturan');
    expect(sanitizeRelativeRedirectPath('https://evil.example/phish', '/app')).toBe('/app');
    expect(sanitizeRelativeRedirectPath('//evil.example/phish', '/app')).toBe('/app');
    expect(sanitizeRelativeRedirectPath('/\\evil.example/phish', '/app')).toBe('/app');
    expect(sanitizeRelativeRedirectPath('/app\nLocation: https://evil.example', '/app')).toBe('/app');
    expect(sanitizeRelativeRedirectPath('', '/app')).toBe('/app');
  });

  it('remembers and consumes the intended OAuth destination via sessionStorage', () => {
    const store = new Map<string, string>();
    (globalThis as { window?: unknown }).window = {
      location: { origin: 'https://bantusehat.vercel.app' },
      sessionStorage: {
        setItem: (k: string, v: string) => store.set(k, v),
        getItem: (k: string) => store.get(k) ?? null,
        removeItem: (k: string) => store.delete(k),
      },
    };

    rememberOAuthNextPath('/app/konsultasi');
    expect(consumeOAuthNextPath('/app')).toBe('/app/konsultasi');
    // Second consume returns fallback since it was cleared
    expect(consumeOAuthNextPath('/app')).toBe('/app');
  });

  it('buildGoogleOAuthUrl saves nextPath and encodes callback URL', () => {
    const store = new Map<string, string>();
    (globalThis as { window?: unknown }).window = {
      location: { origin: 'https://bantusehat.vercel.app' },
      sessionStorage: {
        setItem: (k: string, v: string) => store.set(k, v),
        getItem: (k: string) => store.get(k) ?? null,
        removeItem: (k: string) => store.delete(k),
      },
    };

    const url = buildGoogleOAuthUrl('/app');
    expect(url).toContain('/auth/v1/authorize?provider=google');
    expect(url).toContain(encodeURIComponent('https://bantusehat.vercel.app/api/auth/callback?next=%2Fapp'));
    expect(consumeOAuthNextPath('/fallback')).toBe('/app');
  });
});
