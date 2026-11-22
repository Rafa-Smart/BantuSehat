export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  /** Epoch milidetik saat access token kedaluwarsa. */
  expiresAt: number;
}

export interface StoredSession {
  /** null bila cookie access token sudah kedaluwarsa tetapi refresh token masih ada. */
  accessToken: string | null;
  refreshToken: string;
  expiresAt: number;
}
