import { describe, expect, it, vi } from 'vitest';
import type { AuthSession, StoredSession } from '@/domain/entities/auth-session';
import { PASSWORD_TOO_SHORT_MESSAGE } from '@/domain/entities/password-policy';
import { AuthError, AuthUnavailable, InvalidRefreshSession } from '@/domain/errors/auth-errors';
import type { IAuthRepository } from '@/domain/repositories/auth-repository';
import { RequestPasswordRecoveryUseCase } from '@/domain/usecases/request-password-recovery';
import { ResetPasswordUseCase } from '@/domain/usecases/reset-password';
import { ResolveSessionUseCase } from '@/domain/usecases/resolve-session';
import { SignInPatientUseCase } from '@/domain/usecases/sign-in-patient';
import { SignUpPatientUseCase } from '@/domain/usecases/sign-up-patient';
import { VerifyRecoveryTokenUseCase } from '@/domain/usecases/verify-recovery-token';

const NOW = 1_000_000;
const session = (n: number): AuthSession => ({
  accessToken: `at-${n}`,
  refreshToken: `rt-${n}`,
  expiresAt: NOW + 3_600_000,
});

function fakeRepo(overrides: Partial<IAuthRepository> = {}): IAuthRepository & Record<keyof IAuthRepository, ReturnType<typeof vi.fn>> {
  return {
    signIn: vi.fn(async () => session(1)),
    signUp: vi.fn(async () => null),
    recoverPassword: vi.fn(async () => undefined),
    verifyRecoveryToken: vi.fn(async () => 'session-access-token'),
    updatePassword: vi.fn(async () => undefined),
    refresh: vi.fn(async () => session(2)),
    ...overrides,
  } as never;
}

describe('SignInPatientUseCase', () => {
  it('menolak email tidak valid dan kata sandi kosong tanpa memanggil repository', async () => {
    const repo = fakeRepo();
    const useCase = new SignInPatientUseCase(repo);
    await expect(useCase.execute('bukan-email', 'x')).rejects.toThrow('Masukkan email yang valid.');
    await expect(useCase.execute('a@b.co', '')).rejects.toThrow('Masukkan kata sandi.');
    expect(repo.signIn).not.toHaveBeenCalled();
  });

  it('memangkas email sebelum masuk', async () => {
    const repo = fakeRepo();
    await new SignInPatientUseCase(repo).execute('  a@b.co  ', 'rahasia123');
    expect(repo.signIn).toHaveBeenCalledWith('a@b.co', 'rahasia123');
  });
});

describe('SignUpPatientUseCase', () => {
  it('mewajibkan kata sandi minimal 10 karakter', async () => {
    const repo = fakeRepo();
    await expect(new SignUpPatientUseCase(repo).execute('a@b.co', '123456789')).rejects.toThrow(
      'Kata sandi harus terdiri dari minimal 10 karakter.',
    );
    expect(repo.signUp).not.toHaveBeenCalled();
  });

  it('mengembalikan null bila perlu konfirmasi email', async () => {
    const repo = fakeRepo();
    expect(await new SignUpPatientUseCase(repo).execute('a@b.co', '1234567890')).toBeNull();
  });
});

describe('RequestPasswordRecoveryUseCase', () => {
  it('menolak email tidak valid', async () => {
    const repo = fakeRepo();
    await expect(new RequestPasswordRecoveryUseCase(repo).execute('x')).rejects.toThrow(
      'Masukkan alamat email yang valid untuk meminta tautan pemulihan.',
    );
    expect(repo.recoverPassword).not.toHaveBeenCalled();
  });

  it('meneruskan email yang sudah dipangkas', async () => {
    const repo = fakeRepo();
    await new RequestPasswordRecoveryUseCase(repo).execute(' a@b.co ');
    expect(repo.recoverPassword).toHaveBeenCalledWith('a@b.co');
  });
});

describe('VerifyRecoveryTokenUseCase', () => {
  it('menolak token_hash kosong tanpa memanggil repository', async () => {
    const repo = fakeRepo();
    await expect(new VerifyRecoveryTokenUseCase(repo).execute('')).rejects.toThrow(
      'Tautan pemulihan tidak valid. Minta tautan baru.',
    );
    expect(repo.verifyRecoveryToken).not.toHaveBeenCalled();
  });

  it('meneruskan token_hash dan mengembalikan access token sesi pemulihan', async () => {
    const repo = fakeRepo();
    const accessToken = await new VerifyRecoveryTokenUseCase(repo).execute('hash-abc');
    expect(repo.verifyRecoveryToken).toHaveBeenCalledWith('hash-abc');
    expect(accessToken).toBe('session-access-token');
  });

  it('meneruskan error repository (mis. token kedaluwarsa/dipakai pemindai email) apa adanya', async () => {
    const repo = fakeRepo({ verifyRecoveryToken: vi.fn(async () => { throw new AuthError('kedaluwarsa'); }) });
    await expect(new VerifyRecoveryTokenUseCase(repo).execute('hash-lama')).rejects.toThrow('kedaluwarsa');
  });
});

describe('ResetPasswordUseCase', () => {
  it('menolak tanpa access token', async () => {
    const repo = fakeRepo();
    await expect(new ResetPasswordUseCase(repo).execute('', 'sandiBaru123')).rejects.toThrow(
      'Tautan pemulihan tidak valid. Minta tautan baru.',
    );
    expect(repo.updatePassword).not.toHaveBeenCalled();
  });

  it('menolak kata sandi baru yang terlalu pendek', async () => {
    const repo = fakeRepo();
    await expect(new ResetPasswordUseCase(repo).execute('at', 'pendek')).rejects.toThrow(PASSWORD_TOO_SHORT_MESSAGE);
    expect(repo.updatePassword).not.toHaveBeenCalled();
  });

  it('meneruskan access token dan kata sandi baru ke repository', async () => {
    const repo = fakeRepo();
    await new ResetPasswordUseCase(repo).execute('session-access-token', 'sandiBaru123');
    expect(repo.updatePassword).toHaveBeenCalledWith('session-access-token', 'sandiBaru123');
  });
});

describe('ResolveSessionUseCase', () => {
  const stored = (over: Partial<StoredSession> = {}): StoredSession => ({
    accessToken: 'at-old',
    refreshToken: 'rt-old',
    expiresAt: NOW + 3_600_000,
    ...over,
  });

  it('signed-out tanpa cookie', async () => {
    const result = await new ResolveSessionUseCase(fakeRepo(), () => NOW).execute(null);
    expect(result).toEqual({ status: 'signed-out', clearCookies: false });
  });

  it('memakai token yang masih berlaku > 60 detik tanpa refresh', async () => {
    const repo = fakeRepo();
    const result = await new ResolveSessionUseCase(repo, () => NOW).execute(stored());
    expect(result).toEqual({ status: 'active', accessToken: 'at-old', refreshed: null });
    expect(repo.refresh).not.toHaveBeenCalled();
  });

  it('refresh bila token hampir kedaluwarsa (< 60 detik)', async () => {
    const repo = fakeRepo();
    const result = await new ResolveSessionUseCase(repo, () => NOW).execute(stored({ expiresAt: NOW + 30_000 }));
    expect(repo.refresh).toHaveBeenCalledWith('rt-old');
    expect(result).toEqual({ status: 'active', accessToken: 'at-2', refreshed: session(2) });
  });

  it('refresh bila cookie access token sudah hilang', async () => {
    const repo = fakeRepo();
    await new ResolveSessionUseCase(repo, () => NOW).execute(stored({ accessToken: null }));
    expect(repo.refresh).toHaveBeenCalledTimes(1);
  });

  it('refresh token tidak valid => signed-out dan cookie dihapus', async () => {
    const repo = fakeRepo({ refresh: vi.fn(async () => { throw new InvalidRefreshSession(); }) });
    const result = await new ResolveSessionUseCase(repo, () => NOW).execute(stored({ accessToken: null }));
    expect(result).toEqual({ status: 'signed-out', clearCookies: true });
  });

  it('kegagalan sementara dilempar ulang dan cookie tidak dihapus', async () => {
    const repo = fakeRepo({ refresh: vi.fn(async () => { throw new AuthUnavailable('mati'); }) });
    await expect(
      new ResolveSessionUseCase(repo, () => NOW).execute(stored({ accessToken: null })),
    ).rejects.toBeInstanceOf(AuthUnavailable);
  });

  it('refresh serentak dengan token sama hanya memanggil repository sekali (single-flight)', async () => {
    const repo = fakeRepo();
    const useCase = new ResolveSessionUseCase(repo, () => NOW);
    const input = stored({ accessToken: null });
    const [a, b] = await Promise.all([useCase.execute(input), useCase.execute(input)]);
    expect(repo.refresh).toHaveBeenCalledTimes(1);
    expect(a).toEqual(b);
  });
});

describe('AuthError hierarchy', () => {
  it('AuthUnavailable dan InvalidRefreshSession adalah AuthError', () => {
    expect(new AuthUnavailable('x')).toBeInstanceOf(AuthError);
    expect(new InvalidRefreshSession()).toBeInstanceOf(AuthError);
  });
});
