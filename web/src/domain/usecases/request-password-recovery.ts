import { isValidEmail } from '../entities/email';
import { AuthError } from '../errors/auth-errors';
import type { IAuthRepository } from '../repositories/auth-repository';

export class RequestPasswordRecoveryUseCase {
  constructor(private readonly auth: IAuthRepository) {}

  async execute(email: string): Promise<void> {
    const trimmed = email.trim();
    if (!isValidEmail(trimmed)) {
      throw new AuthError('Masukkan alamat email yang valid untuk meminta tautan pemulihan.');
    }
    await this.auth.recoverPassword(trimmed);
  }
}
