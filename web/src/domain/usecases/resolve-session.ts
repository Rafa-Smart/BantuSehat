import type { AuthSession, StoredSession } from '../entities/auth-session';
import { InvalidRefreshSession } from '../errors/auth-errors';
import type { IAuthRepository } from '../repositories/auth-repository';

const REFRESH_MARGIN_MS = 60_000;

export type SessionResolution =
  | { status: 'signed-out'; clearCookies: boolean }
  | { status: 'active'; accessToken: string; refreshed: AuthSession | null };

/** Padanan SupabaseAuthRepository.getAccessToken(): refresh 60 detik sebelum kedaluwarsa, single-flight. */
export class ResolveSessionUseCase {
  private readonly inflight = new Map<string, Promise<AuthSession>>();

  constructor(
    private readonly auth: IAuthRepository,
    private readonly now: () => number = Date.now,
  ) {}

  async execute(stored: StoredSession | null): Promise<SessionResolution> {
    if (!stored) return { status: 'signed-out', clearCookies: false };
    if (stored.accessToken && stored.expiresAt - this.now() > REFRESH_MARGIN_MS) {
      return { status: 'active', accessToken: stored.accessToken, refreshed: null };
    }
    try {
      const session = await this.refreshOnce(stored.refreshToken);
      return { status: 'active', accessToken: session.accessToken, refreshed: session };
    } catch (error) {
      if (error instanceof InvalidRefreshSession) return { status: 'signed-out', clearCookies: true };
      throw error;
    }
  }

  private refreshOnce(refreshToken: string): Promise<AuthSession> {
    const pending = this.inflight.get(refreshToken);
    if (pending) return pending;
    const task = this.auth.refresh(refreshToken).finally(() => this.inflight.delete(refreshToken));
    this.inflight.set(refreshToken, task);
    return task;
  }
}
