import type { AuthSession } from '../entities/auth-session';
import { isValidEmail } from '../entities/email';
import { AuthError } from '../errors/auth-errors';
import type { IAuthRepository } from '../repositories/auth-repository';

export class SignUpPatientUseCase {
  constructor(private readonly auth: IAuthRepository) {}

  async execute(email: string, password: string): Promise<AuthSession | null> {
    const trimmed = email.trim();
    if (!isValidEmail(trimmed)) throw new AuthError('Masukkan email yang valid.');
    if (password.length < 8) throw new AuthError('Kata sandi harus terdiri dari minimal 8 karakter.');
    return this.auth.signUp(trimmed, password);
  }
}
