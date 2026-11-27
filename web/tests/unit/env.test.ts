import { describe, expect, it } from 'vitest';
import {
  DEFAULT_API_URL,
  DEFAULT_SUPABASE_KEY,
  DEFAULT_SUPABASE_URL,
  loadServerEnv,
} from '@/core/config/env';

describe('loadServerEnv', () => {
  it('memakai default HF dan Supabase bila env kosong', () => {
    const env = loadServerEnv({ NODE_ENV: 'development' });
    expect(env.apiUrl).toBe(DEFAULT_API_URL);
    expect(env.supabaseUrl).toBe(DEFAULT_SUPABASE_URL);
    expect(env.supabasePublishableKey).toBe(DEFAULT_SUPABASE_KEY);
    expect(env.apkUrl).toBeNull();
    expect(env.isProduction).toBe(false);
    expect(env.cookieSecure).toBe(false);
  });

  it('production => cookie secure kecuali COOKIE_SECURE=false', () => {
    expect(loadServerEnv({ NODE_ENV: 'production' }).cookieSecure).toBe(true);
    expect(loadServerEnv({ NODE_ENV: 'production', COOKIE_SECURE: 'false' }).cookieSecure).toBe(false);
  });

  it('membaca override dan APK_URL', () => {
    const env = loadServerEnv({
      NODE_ENV: 'production',
      HEALTY_API_URL: 'https://api.example/v1/',
      APK_URL: ' https://files.example/healty.apk ',
    });
    expect(env.apiUrl).toBe('https://api.example/v1');
    expect(env.apkUrl).toBe('https://files.example/healty.apk');
  });

  it('menolak http jarak jauh dan http localhost di production', () => {
    expect(() => loadServerEnv({ NODE_ENV: 'production', HEALTY_API_URL: 'http://api.example' })).toThrow(/HEALTY_API_URL/);
    expect(() => loadServerEnv({ NODE_ENV: 'production', HEALTY_API_URL: 'http://localhost:8000' })).toThrow(/HEALTY_API_URL/);
    expect(() => loadServerEnv({ NODE_ENV: 'production', SUPABASE_URL: 'http://x.example' })).toThrow(/SUPABASE_URL/);
  });

  it('mengizinkan http localhost saat development', () => {
    const env = loadServerEnv({ NODE_ENV: 'development', HEALTY_API_URL: 'http://localhost:8000/api/v1' });
    expect(env.apiUrl).toBe('http://localhost:8000/api/v1');
  });

  it('memakai URL API publik lokal untuk proxy server ketika URL server belum disetel', () => {
    const env = loadServerEnv({
      NODE_ENV: 'development',
      NEXT_PUBLIC_HEALTY_API_URL: 'http://localhost:8000/api/v1',
    });
    expect(env.apiUrl).toBe('http://localhost:8000/api/v1');
  });

  it('tidak memakai URL API publik sebagai override di production', () => {
    const env = loadServerEnv({
      NODE_ENV: 'production',
      NEXT_PUBLIC_HEALTY_API_URL: 'http://localhost:8000/api/v1',
    });
    expect(env.apiUrl).toBe(DEFAULT_API_URL);
  });
});
