import { describe, expect, it, vi } from 'vitest';
import { SupabaseAuthRepository } from '@/data/auth/supabase-auth-repository';
import { AuthError, AuthUnavailable, InvalidRefreshSession } from '@/domain/errors/auth-errors';

const NOW = 1_000_000;
const URL_BASE = 'https://sb.example';
const KEY = 'sb_publishable_test';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const tokens = { access_token: 'at', refresh_token: 'rt', expires_in: 3600 };

function repoWith(impl: (url: string, init: RequestInit) => Promise<Response>) {
  const fetchImpl = vi.fn(impl);
  const repo = new SupabaseAuthRepository({
    url: URL_BASE,
    publishableKey: KEY,
    recoveryRedirectUrl: 'http://localhost:3000/atur-ulang-sandi',
    fetchImpl: fetchImpl as unknown as typeof fetch,
    now: () => NOW,
  });
  return { repo, fetchImpl };
}

describe('SupabaseAuthRepository.signIn', () => {
  it('memanggil grant password dan memetakan sesi', async () => {
    const { repo, fetchImpl } = repoWith(async () => json(200, tokens));
    const session = await repo.signIn('a@b.co', 'rahasia123');
    expect(session).toEqual({ accessToken: 'at', refreshToken: 'rt', expiresAt: NOW + 3_600_000 });
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${URL_BASE}/auth/v1/token?grant_type=password`);
    expect((init.headers as Record<string, string>).apikey).toBe(KEY);
    expect(JSON.parse(init.body as string)).toEqual({ email: 'a@b.co', password: 'rahasia123' });
  });

  it('memetakan pesan kredensial salah dan email belum dikonfirmasi', async () => {
    const wrong = repoWith(async () => json(400, { error_description: 'Invalid login credentials' }));
    await expect(wrong.repo.signIn('a@b.co', 'x')).rejects.toThrow('Email atau kata sandi salah. Silakan periksa kembali.');
    const unconfirmed = repoWith(async () => json(400, { msg: 'Email not confirmed' }));
    await expect(unconfirmed.repo.signIn('a@b.co', 'x')).rejects.toThrow(
      'Email belum dikonfirmasi. Periksa kotak masuk atau spam email Anda.',
    );
  });

  it('memakai pesan umum bila 401 tanpa deskripsi', async () => {
    const { repo } = repoWith(async () => json(401, {}));
    await expect(repo.signIn('a@b.co', 'x')).rejects.toThrow(
      'Email, kata sandi, atau sesi tidak valid. Silakan masuk kembali.',
    );
  });

  it('5xx dan kegagalan jaringan menjadi AuthUnavailable', async () => {
    const server = repoWith(async () => json(500, {}));
    await expect(server.repo.signIn('a@b.co', 'x')).rejects.toBeInstanceOf(AuthUnavailable);
    const network = repoWith(async () => { throw new TypeError('fetch failed'); });
    await expect(network.repo.signIn('a@b.co', 'x')).rejects.toThrow(
      'Layanan login sedang tidak tersedia. Coba kembali nanti.',
    );
  });

  it('respons sesi tidak lengkap ditolak', async () => {
    const { repo } = repoWith(async () => json(200, { access_token: 'at' }));
    await expect(repo.signIn('a@b.co', 'x')).rejects.toThrow('Respons sesi tidak lengkap.');
  });
});

describe('SupabaseAuthRepository.refresh', () => {
  it('memakai grant refresh_token', async () => {
    const { repo, fetchImpl } = repoWith(async () => json(200, tokens));
    await repo.refresh('rt-lama');
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${URL_BASE}/auth/v1/token?grant_type=refresh_token`);
    expect(JSON.parse(init.body as string)).toEqual({ refresh_token: 'rt-lama' });
  });

  it('400/401 => InvalidRefreshSession', async () => {
    const { repo } = repoWith(async () => json(400, {}));
    await expect(repo.refresh('rt')).rejects.toBeInstanceOf(InvalidRefreshSession);
  });
});

describe('SupabaseAuthRepository.signUp', () => {
  it('mengembalikan sesi bila token langsung diberikan', async () => {
    const { repo } = repoWith(async () => json(200, tokens));
    expect((await repo.signUp('a@b.co', '12345678'))?.accessToken).toBe('at');
  });

  it('mengembalikan null bila perlu konfirmasi email', async () => {
    const { repo } = repoWith(async () => json(200, { id: 'u1' }));
    expect(await repo.signUp('a@b.co', '12345678')).toBeNull();
  });

  it('memetakan email sudah terdaftar, sandi lemah, dan rate limit', async () => {
    const exists = repoWith(async () => json(422, { error_code: 'user_already_exists' }));
    await expect(exists.repo.signUp('a@b.co', '12345678')).rejects.toThrow(
      'Email ini sudah terdaftar. Silakan pilih tab "Masuk" dengan kata sandi Anda.',
    );
    const weak = repoWith(async () => json(422, { error_code: 'weak_password' }));
    await expect(weak.repo.signUp('a@b.co', '12345678')).rejects.toThrow(
      'Kata sandi terlalu pendek. Gunakan minimal 10 karakter.',
    );
    const limited = repoWith(async () => json(429, {}));
    await expect(limited.repo.signUp('a@b.co', '12345678')).rejects.toThrow(
      'Terlalu banyak permintaan pendaftaran. Silakan tunggu 60 detik sebelum mencoba lagi.',
    );
  });

  it('error lain memakai pesan umum atau msg dari server', async () => {
    const generic = repoWith(async () => json(500, {}));
    await expect(generic.repo.signUp('a@b.co', '12345678')).rejects.toThrow(
      'Akun belum dapat dibuat. Periksa data dan coba lagi.',
    );
    const custom = repoWith(async () => json(400, { msg: 'Pesan khusus' }));
    await expect(custom.repo.signUp('a@b.co', '12345678')).rejects.toThrow('Pesan khusus');
  });
});

describe('SupabaseAuthRepository.recoverPassword', () => {
  it('mengirim email dengan redirect_to ter-encode', async () => {
    const { repo, fetchImpl } = repoWith(async () => new Response(null, { status: 200 }));
    await repo.recoverPassword('a@b.co');
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      `${URL_BASE}/auth/v1/recover?redirect_to=${encodeURIComponent('http://localhost:3000/atur-ulang-sandi')}`,
    );
    expect(JSON.parse(init.body as string)).toEqual({ email: 'a@b.co' });
  });

  it('status selain 200/204 ditolak', async () => {
    const { repo } = repoWith(async () => json(500, {}));
    await expect(repo.recoverPassword('a@b.co')).rejects.toThrow(
      'Permintaan pemulihan belum dapat diproses. Coba lagi nanti.',
    );
    await expect(repo.recoverPassword('a@b.co')).rejects.toBeInstanceOf(AuthError);
  });
});

describe('SupabaseAuthRepository.verifyRecoveryToken', () => {
  it('menukar token_hash via POST /auth/v1/verify dan mengembalikan access_token', async () => {
    const { repo, fetchImpl } = repoWith(async () => json(200, tokens));
    const accessToken = await repo.verifyRecoveryToken('hash-abc');
    expect(accessToken).toBe('at');
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${URL_BASE}/auth/v1/verify`);
    expect(JSON.parse(init.body as string)).toEqual({ type: 'recovery', token_hash: 'hash-abc' });
  });

  it('token kedaluwarsa/sudah dipakai (mis. dipindai email) ditolak dengan pesan jelas', async () => {
    const { repo } = repoWith(async () => json(403, { error_code: 'otp_expired' }));
    await expect(repo.verifyRecoveryToken('hash-lama')).rejects.toThrow(
      'Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru.',
    );
  });

  it('respons 200 tanpa access_token ditolak', async () => {
    const { repo } = repoWith(async () => json(200, {}));
    await expect(repo.verifyRecoveryToken('hash-abc')).rejects.toBeInstanceOf(AuthError);
  });
});

describe('SupabaseAuthRepository.updatePassword', () => {
  it('mengirim PUT /auth/v1/user dengan Authorization Bearer', async () => {
    const { repo, fetchImpl } = repoWith(async () => json(200, {}));
    await repo.updatePassword('session-token', 'sandiBaru123');
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${URL_BASE}/auth/v1/user`);
    expect(init.method).toBe('PUT');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer session-token');
    expect(JSON.parse(init.body as string)).toEqual({ password: 'sandiBaru123' });
  });

  it('status selain 200 ditolak', async () => {
    const { repo } = repoWith(async () => json(401, {}));
    await expect(repo.updatePassword('session-token', 'sandiBaru123')).rejects.toThrow(
      'Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru.',
    );
  });
});
