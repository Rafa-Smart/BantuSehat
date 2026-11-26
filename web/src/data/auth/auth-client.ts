/**
 * Client-side authentication service calling internal BFF routes.
 * Isolated from presentation to comply with Clean Architecture rules.
 */

import { CSRF_HEADER } from '@/core/security/csrf';

export async function signInWithEmail(email: string, password: string): Promise<{ signedIn: boolean }> {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      [CSRF_HEADER]: '1',
    },
    body: JSON.stringify({ email: email.trim(), password }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || data.message || 'Belum dapat masuk. Periksa email, kata sandi, dan koneksi Anda.');
  }

  return { signedIn: Boolean(data.signedIn) };
}

export async function signUpWithEmail(
  email: string,
  password: string,
): Promise<{ signedIn: boolean; message?: string }> {
  const response = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      [CSRF_HEADER]: '1',
    },
    body: JSON.stringify({ email: email.trim(), password }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || data.message || 'Pendaftaran belum dapat diproses.');
  }

  return {
    signedIn: Boolean(data.signedIn),
    message: typeof data.message === 'string' ? data.message : undefined,
  };
}

export async function requestPasswordRecovery(email: string): Promise<{ ok: boolean }> {
  const response = await fetch('/api/auth/recover', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      [CSRF_HEADER]: '1',
    },
    body: JSON.stringify({ email: email.trim() }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || data.message || 'Permintaan pemulihan belum berhasil.');
  }

  return { ok: true };
}

export async function signOutPatient(): Promise<void> {
  const { clearAllClinicalJourneys } = await import('@/data/journey/journey-storage');
  clearAllClinicalJourneys();
  await fetch('/api/auth/logout', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      [CSRF_HEADER]: '1',
    },
  });
}

export async function deletePatientAccount(): Promise<void> {
  const deleteResponse = await fetch('/api/healty/auth/me', {
    method: 'DELETE',
    body: JSON.stringify({ confirmation: 'HAPUS AKUN' }),
    headers: { 'content-type': 'application/json', [CSRF_HEADER]: '1' },
  });

  if (!deleteResponse.ok) {
    const data = await deleteResponse.json().catch(() => ({}));
    throw new Error(data.detail || data.message || 'Penghapusan akun belum berhasil.');
  }

  await signOutPatient();
}

export async function switchActiveAccountOnServer(
  refreshToken: string,
  accessToken?: string,
  expiresAt?: number,
): Promise<{ switched: boolean; accessToken?: string; refreshToken?: string; expiresAt?: number }> {
  const response = await fetch('/api/auth/switch-account', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      [CSRF_HEADER]: '1',
    },
    body: JSON.stringify({ refreshToken, accessToken, expiresAt }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || data.message || data.error || 'Gagal beralih akun.');
  }

  return {
    switched: Boolean(data.switched),
    accessToken: typeof data.accessToken === 'string' ? data.accessToken : undefined,
    refreshToken: typeof data.refreshToken === 'string' ? data.refreshToken : undefined,
    expiresAt: typeof data.expiresAt === 'number' ? data.expiresAt : undefined,
  };
}

const OAUTH_NEXT_STORAGE_KEY = 'bantusehat_oauth_next';

export function sanitizeRelativeRedirectPath(
  path: string | null | undefined,
  fallback = '/app',
): string {
  const trimmed = (path ?? '').trim();
  if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }
  return trimmed;
}

export function rememberOAuthNextPath(nextPath: string): void {
  if (typeof window === 'undefined') return;
  try {
    const safePath = sanitizeRelativeRedirectPath(nextPath, '/app');
    window.sessionStorage.setItem(OAUTH_NEXT_STORAGE_KEY, safePath);
  } catch {
    // Ignore storage errors in restricted/private browser contexts.
  }
}

export function consumeOAuthNextPath(fallback = '/app'): string {
  if (typeof window === 'undefined') return fallback;
  try {
    const stored = window.sessionStorage.getItem(OAUTH_NEXT_STORAGE_KEY);
    if (stored) {
      window.sessionStorage.removeItem(OAUTH_NEXT_STORAGE_KEY);
      return sanitizeRelativeRedirectPath(stored, fallback);
    }
  } catch {
    // Ignore storage errors in restricted/private browser contexts.
  }
  return fallback;
}

export function buildGoogleOAuthUrl(nextPath = '/app/pengaturan'): string {
  if (typeof window === 'undefined') return '/login';
  const safeNext = sanitizeRelativeRedirectPath(nextPath, '/app');
  rememberOAuthNextPath(safeNext);
  const callbackUrl = `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(safeNext)}`;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://ygmrbyoebraipdptwloi.supabase.co';
  return `${supabaseUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(callbackUrl)}&prompt=select_account`;
}

