import type { AuthSession } from '../entities/auth-session';
import { isValidEmail } from '../entities/email';
import { PASSWORD_MIN_LENGTH, PASSWORD_TOO_SHORT_MESSAGE } from '../entities/password-policy';
import { AuthError } from '../errors/auth-errors';
import type { IAuthRepository } from '../repositories/auth-repository';

export class SignUpPatientUseCase {
  constructor(private readonly auth: IAuthRepository) {}

  async execute(email: string, password: string): Promise<AuthSession | null> {
    const trimmed = email.trim();
    if (!isValidEmail(trimmed)) throw new AuthError('Masukkan email yang valid.');
    if (password.length < PASSWORD_MIN_LENGTH) throw new AuthError(PASSWORD_TOO_SHORT_MESSAGE);
    return this.auth.signUp(trimmed, password);
  }
}
