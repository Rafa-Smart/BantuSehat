export interface AuthUserClaims {
  userId: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  provider: 'google' | 'email';
}

/** Decode identity claims from a token returned by the trusted auth API. */
export function readAuthUserClaims(accessToken: string): AuthUserClaims {
  const payloadPart = accessToken.split('.')[1];
  if (!payloadPart) throw new Error('Sesi autentikasi tidak valid.');

  let payload: Record<string, unknown>;
  try {
    const normalized = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '='));
    const bytes = Uint8Array.from(decoded, (character) => character.charCodeAt(0));
    payload = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error('Data identitas pada sesi tidak valid.');
  }

  const userId = typeof payload.sub === 'string' ? payload.sub : '';
  if (!userId) throw new Error('Sesi tidak memiliki identitas akun.');

  const metadata = payload.user_metadata && typeof payload.user_metadata === 'object'
    ? payload.user_metadata as Record<string, unknown>
    : {};
  const appMetadata = payload.app_metadata && typeof payload.app_metadata === 'object'
    ? payload.app_metadata as Record<string, unknown>
    : {};
  const email = typeof payload.email === 'string' ? payload.email : '';
  const rawName = metadata.full_name ?? metadata.name;
  const provider = typeof appMetadata.provider === 'string'
    ? appMetadata.provider.toLowerCase()
    : 'email';

  return {
    userId,
    email,
    displayName: typeof rawName === 'string' && rawName.trim()
      ? rawName.trim()
      : email.includes('@') ? (email.split('@')[0] ?? 'Pasien') : 'Pasien',
    ...(typeof metadata.avatar_url === 'string' ? { avatarUrl: metadata.avatar_url } : {}),
    provider: provider === 'google' ? 'google' : 'email',
  };
}
