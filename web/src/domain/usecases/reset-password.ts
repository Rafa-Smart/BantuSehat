import { PASSWORD_MIN_LENGTH, PASSWORD_TOO_SHORT_MESSAGE } from '../entities/password-policy';
import { AuthError } from '../errors/auth-errors';
import type { IAuthRepository } from '../repositories/auth-repository';

export class ResetPasswordUseCase {
  constructor(private readonly auth: IAuthRepository) {}

  async execute(accessToken: string, newPassword: string): Promise<void> {
    if (!accessToken) throw new AuthError('Tautan pemulihan tidak valid. Minta tautan baru.');
    if (newPassword.length < PASSWORD_MIN_LENGTH) throw new AuthError(PASSWORD_TOO_SHORT_MESSAGE);
    await this.auth.updatePassword(accessToken, newPassword);
  }
}
