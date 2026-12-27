/**
 * Client-side authentication service calling internal BFF routes.
 * Isolated from presentation to comply with Clean Architecture rules.
 */

import { DEFAULT_SUPABASE_URL } from '@/core/config/env';
import { CSRF_HEADER } from '@/core/security/csrf';
import { sanitizeRelativeRedirectPath } from '@/core/security/redirect-path';
import type { StoredAccountSession } from '@/domain/entities/multi-account';
export { sanitizeRelativeRedirectPath } from '@/core/security/redirect-path';

export class AccountSessionUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccountSessionUnavailableError';
  }
}

export async function getCurrentAccountFromServer(): Promise<StoredAccountSession | null> {
  const response = await fetch('/api/auth/session', { cache: 'no-store' });
  if (!response.ok) return null;
  const data = await response.json().catch(() => ({}));
  const account = data.account;
  if (!account || typeof account.userId !== 'string') return null;
  return account as StoredAccountSession;
}

export async function getAccountLabelFromServer(userId: string): Promise<string> {
  const response = await fetch(`/api/auth/account-label?userId=${encodeURIComponent(userId)}`, { cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || 'Label akun belum dapat dimuat.');
  if (data.userId !== userId || typeof data.accountLabel !== 'string') {
    throw new Error('Respons label akun tidak cocok.');
  }
  return data.accountLabel;
}

export async function updateAccountLabelOnServer(userId: string, accountLabel: string): Promise<string> {
  const response = await fetch('/api/auth/account-label', {
    method: 'PUT',
    headers: { 'content-type': 'application/json', accept: 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify({ userId, accountLabel }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || 'Label akun belum dapat disimpan.');
  if (data.userId !== userId || typeof data.accountLabel !== 'string') {
    throw new Error('Server tidak mengonfirmasi label akun.');
  }
  return data.accountLabel;
}

export async function signInWithEmail(email: string, password: string): Promise<{ signedIn: boolean; userId?: string }> {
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

  const userId = typeof data.userId === 'string' ? data.userId : undefined;
  const [{ clearCachedMemberRole }, { clearVaultOwner, setVaultOwner }] = await Promise.all([
    import('@/data/community/community-api'),
    import('@/data/auth/multi-account-vault'),
  ]);
  clearCachedMemberRole();
  if (userId) {
    setVaultOwner(userId);
  } else {
    clearVaultOwner();
  }

  return { signedIn: Boolean(data.signedIn), userId };
}

export async function signUpWithEmail(
  email: string,
  password: string,
): Promise<{ signedIn: boolean; userId?: string; message?: string }> {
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

  const userId = typeof data.userId === 'string' ? data.userId : undefined;
  if (data.signedIn) {
    const [{ clearCachedMemberRole }, { clearVaultOwner, setVaultOwner }] = await Promise.all([
      import('@/data/community/community-api'),
      import('@/data/auth/multi-account-vault'),
    ]);
    clearCachedMemberRole();
    if (userId) setVaultOwner(userId);
    else clearVaultOwner();
  }

  return {
    signedIn: Boolean(data.signedIn),
    userId,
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

export async function verifyRecoveryToken(tokenHash: string): Promise<string> {
  const response = await fetch('/api/auth/verify-recovery', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify({ tokenHash }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || 'Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru.');
  if (typeof data.accessToken !== 'string' || !data.accessToken) throw new Error('Respons pemulihan tidak valid.');
  return data.accessToken;
}

export async function completePasswordReset(accessToken: string, newPassword: string): Promise<void> {
  const response = await fetch('/api/auth/reset-password', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify({ accessToken, newPassword }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || 'Gagal memperbarui kata sandi. Coba minta tautan pemulihan baru.');
}

export async function signOutPatient(options: { userId?: string; allAccounts?: boolean } = {}): Promise<void> {
  const [{ clearAllClinicalJourneys }, { clearCachedMemberRole }, { clearVaultOwner }] = await Promise.all([
    import('@/data/journey/journey-storage'),
    import('@/data/community/community-api'),
    import('@/data/auth/multi-account-vault'),
  ]);
  clearAllClinicalJourneys();
  clearCachedMemberRole();
  (await import('@/data/community/api/members')).clearDoctorIntent();
  const effectiveOptions =
    options.userId === undefined && options.allAccounts === undefined
      ? { allAccounts: true }
      : options;
  if (effectiveOptions.allAccounts) {
    clearVaultOwner();
  }
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      [CSRF_HEADER]: '1',
    },
    body: JSON.stringify(effectiveOptions),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.detail || data.message || 'Sesi belum dapat dihapus dari perangkat ini.');
  }
}

export async function removeStoredAccountOnServer(userId: string): Promise<void> {
  const response = await fetch('/api/auth/switch-account', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify({ removeUserId: userId }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.detail || data.message || data.error || 'Sesi akun belum dapat dihapus dari perangkat ini.');
  }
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
  input: { refreshToken: string } | { userId: string },
): Promise<{ switched: boolean; account: {
  userId: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  provider: 'google' | 'email';
} }> {
  const response = await fetch('/api/auth/switch-account', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      [CSRF_HEADER]: '1',
    },
    body: JSON.stringify(input),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (data.code === 'ACCOUNT_SESSION_MISSING') {
      throw new AccountSessionUnavailableError(data.error || 'Akun ini perlu dihubungkan ulang.');
    }
    throw new Error(data.detail || data.message || data.error || 'Gagal beralih akun.');
  }

  if (!data.account || typeof data.account.userId !== 'string') {
    throw new Error('Server tidak mengonfirmasi akun yang aktif.');
  }
  return { switched: Boolean(data.switched), account: data.account };
}

const OAUTH_NEXT_STORAGE_KEY = 'bantusehat_oauth_next';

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
  if (safeNext !== '/app/pengaturan') {
    void import('@/data/auth/multi-account-vault').then((m) => m.clearVaultOwner());
    void import('@/data/community/community-api').then((m) => m.clearCachedMemberRole());
  }
  rememberOAuthNextPath(safeNext);
  const callbackUrl = `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(safeNext)}`;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL;
  return `${supabaseUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(callbackUrl)}&prompt=select_account`;
}

