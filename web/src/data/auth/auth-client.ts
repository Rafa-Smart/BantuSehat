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
    headers: {
      accept: 'application/json',
      [CSRF_HEADER]: '1',
    },
  });

  if (!deleteResponse.ok) {
    const data = await deleteResponse.json().catch(() => ({}));
    throw new Error(data.detail || data.message || 'Penghapusan akun belum berhasil.');
  }

  await signOutPatient();
}
