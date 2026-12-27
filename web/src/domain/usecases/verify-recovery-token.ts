import { AuthError } from '../errors/auth-errors';
import type { IAuthRepository } from '../repositories/auth-repository';

/** Menukar token_hash dari tautan email (bukan tautan Supabase langsung) menjadi access token sesi pemulihan. */
export class VerifyRecoveryTokenUseCase {
  constructor(private readonly auth: IAuthRepository) {}

  async execute(tokenHash: string): Promise<string> {
    if (!tokenHash) throw new AuthError('Tautan pemulihan tidak valid. Minta tautan baru.');
    return this.auth.verifyRecoveryToken(tokenHash);
  }
}
