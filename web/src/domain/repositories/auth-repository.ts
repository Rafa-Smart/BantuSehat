import type { AuthSession } from '../entities/auth-session';

export interface IAuthRepository {
  signIn(email: string, password: string): Promise<AuthSession>;
  /** null = akun dibuat tetapi perlu konfirmasi email (belum ada sesi). */
  signUp(email: string, password: string): Promise<AuthSession | null>;
  recoverPassword(email: string): Promise<void>;
  /** Menukar token_hash dari tautan email (bukan tautan Supabase langsung) menjadi access token sesi pemulihan. */
  verifyRecoveryToken(tokenHash: string): Promise<string>;
  /** Mengganti sandi memakai token pemulihan dari tautan email. */
  updatePassword(accessToken: string, newPassword: string): Promise<void>;
  refresh(refreshToken: string): Promise<AuthSession>;
  exchangeCode?(code: string, verifier?: string): Promise<AuthSession>;
}
