import type { AuthSession } from '@/domain/entities/auth-session';
import { AuthError, AuthUnavailable, InvalidRefreshSession } from '@/domain/errors/auth-errors';
import type { IAuthRepository } from '@/domain/repositories/auth-repository';
import { PASSWORD_MIN_LENGTH } from '@/domain/entities/password-policy';

const TIMEOUT_MS = 15_000;
const UNAVAILABLE = 'Layanan login sedang tidak tersedia. Coba kembali nanti.';

export interface SupabaseAuthConfig {
  url: string;
  publishableKey: string;
  recoveryRedirectUrl: string;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

type JsonObject = Record<string, unknown>;

async function readObject(response: Response): Promise<JsonObject | null> {
  try {
    const value: unknown = await response.json();
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as JsonObject) : null;
  } catch {
    return null;
  }
}

const text = (value: unknown): string => (value === undefined || value === null ? '' : String(value));

/** Port SupabaseAuthRepository (Dart): Supabase REST tanpa SDK; hanya dijalankan di server. */
export class SupabaseAuthRepository implements IAuthRepository {
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => number;

  constructor(private readonly config: SupabaseAuthConfig) {
    this.fetchImpl = config.fetchImpl ?? ((input, init) => fetch(input, init));
    this.now = config.now ?? Date.now;
  }

  signIn(email: string, password: string): Promise<AuthSession> {
    return this.tokenRequest('password', { email: email.trim(), password });
  }

  refresh(refreshToken: string): Promise<AuthSession> {
    return this.tokenRequest('refresh_token', { refresh_token: refreshToken });
  }

  exchangeCode(code: string, verifier?: string): Promise<AuthSession> {
    const body: Record<string, string> = { auth_code: code };
    if (verifier) body.code_verifier = verifier;
    return this.tokenRequest('pkce', body);
  }

  async signUp(email: string, password: string): Promise<AuthSession | null> {
    const response = await this.post('/auth/v1/signup', { email: email.trim(), password });
    if (response.status !== 200 && response.status !== 201) {
      throw new AuthError(await this.signUpErrorMessage(response));
    }
    const data = await readObject(response);
    if (!data) throw new AuthError('Respons pendaftaran tidak valid.');
    const hasSession =
      typeof data.access_token === 'string' &&
      typeof data.refresh_token === 'string' &&
      typeof data.expires_in === 'number';
    return hasSession ? this.toSession(data) : null;
  }

  async recoverPassword(email: string): Promise<void> {
    const redirect = encodeURIComponent(this.config.recoveryRedirectUrl);
    const response = await this.post(`/auth/v1/recover?redirect_to=${redirect}`, { email: email.trim() });
    if (response.status !== 200 && response.status !== 204) {
      throw new AuthError('Permintaan pemulihan belum dapat diproses. Coba lagi nanti.');
    }
  }

  async verifyRecoveryToken(tokenHash: string): Promise<string> {
    const response = await this.post('/auth/v1/verify', { type: 'recovery', token_hash: tokenHash });
    if (response.status !== 200) {
      throw new AuthError('Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru.');
    }
    const data = await readObject(response);
    const access = data?.access_token;
    if (typeof access !== 'string' || !access) {
      throw new AuthError('Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru.');
    }
    return access;
  }

  async updatePassword(accessToken: string, newPassword: string): Promise<void> {
    const response = await this.post('/auth/v1/user', { password: newPassword }, 'PUT', accessToken);
    if (response.status !== 200) {
      throw new AuthError('Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru.');
    }
  }

  private async post(path: string, body: unknown, method = 'POST', accessToken?: string): Promise<Response> {
    try {
      return await this.fetchImpl(`${this.config.url}${path}`, {
        method,
        headers: {
          apikey: this.config.publishableKey,
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        redirect: 'error',
      });
    } catch {
      throw new AuthUnavailable(UNAVAILABLE);
    }
  }

  private async tokenRequest(grant: 'password' | 'refresh_token' | 'pkce', body: unknown): Promise<AuthSession> {
    const response = await this.post(`/auth/v1/token?grant_type=${grant}`, body);
    if (response.status === 400 || response.status === 401) {
      if (grant === 'refresh_token') throw new InvalidRefreshSession();
      throw new AuthError(await this.loginErrorMessage(response));
    }
    if (response.status !== 200) throw new AuthUnavailable(UNAVAILABLE);
    const data = await readObject(response);
    if (!data) throw new AuthError('Respons login tidak valid.');
    return this.toSession(data);
  }

  private toSession(data: JsonObject): AuthSession {
    const { access_token: access, refresh_token: refresh, expires_in: expiry } = data;
    if (typeof access !== 'string' || !access || typeof refresh !== 'string' || !refresh || typeof expiry !== 'number' || expiry <= 0) {
      throw new AuthError('Respons sesi tidak lengkap.');
    }
    return { accessToken: access, refreshToken: refresh, expiresAt: this.now() + expiry * 1000 };
  }

  private async loginErrorMessage(response: Response): Promise<string> {
    const data = await readObject(response);
    const description = text(data?.error_description || data?.msg || data?.message).toLowerCase();
    if (description.includes('invalid login credentials')) return 'Email atau kata sandi salah. Silakan periksa kembali.';
    if (description.includes('email not confirmed')) {
      return 'Email belum dikonfirmasi. Periksa kotak masuk atau spam email Anda.';
    }
    if (description) return text(data?.error_description || data?.msg || data?.message);
    return 'Email, kata sandi, atau sesi tidak valid. Silakan masuk kembali.';
  }

  private async signUpErrorMessage(response: Response): Promise<string> {
    const data = await readObject(response);
    const code = text(data?.error_code ?? data?.code);
    const message = text(data?.msg ?? data?.message);
    const lower = message.toLowerCase();
    if (code === 'user_already_exists' || lower.includes('already registered') || lower.includes('already exists')) {
      return 'Email ini sudah terdaftar. Silakan pilih tab "Masuk" dengan kata sandi Anda.';
    }
    if (code === 'weak_password' || lower.includes('at least')) {
      return `Kata sandi terlalu pendek. Gunakan minimal ${PASSWORD_MIN_LENGTH} karakter.`;
    }
    if (code === 'over_email_send_rate_limit' || response.status === 429) {
      return 'Terlalu banyak permintaan pendaftaran. Silakan tunggu 60 detik sebelum mencoba lagi.';
    }
    return message || 'Akun belum dapat dibuat. Periksa data dan coba lagi.';
  }
}
