import type { AuthSession } from '../entities/auth-session';
import { isValidEmail } from '../entities/email';
import { AuthError } from '../errors/auth-errors';
import type { IAuthRepository } from '../repositories/auth-repository';

export class SignInPatientUseCase {
  constructor(private readonly auth: IAuthRepository) {}

  async execute(email: string, password: string): Promise<AuthSession> {
    const trimmed = email.trim();
    if (!isValidEmail(trimmed)) throw new AuthError('Masukkan email yang valid.');
    if (password.length === 0) throw new AuthError('Masukkan kata sandi.');
    return this.auth.signIn(trimmed, password);
  }
}
