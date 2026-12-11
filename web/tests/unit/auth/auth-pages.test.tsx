import { describe, expect, it, vi } from 'vitest';
import DaftarPage from '@/app/daftar/page';
import MasukPage from '@/app/masuk/page';
import { render } from '../helpers/render';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  }),
}));

describe('Auth Pages (/masuk & /daftar)', () => {
  it('renders /masuk page with double bezel card and login form', () => {
    const res = render(<MasukPage />);

    expect(res.hasText('BantuSehat')).toBe(true);
    expect(res.hasText('Selamat datang kembali')).toBe(true);
    expect(res.hasText('Masuk ke Akun')).toBe(true);
    expect(res.hasText('Belum punya akun? Daftar di sini')).toBe(true);
    expect(res.hasText('Darurat Medis? Panggil 119')).toBe(true);
  });

  it('renders /daftar page with double bezel card and register form', () => {
    const res = render(<DaftarPage />);

    expect(res.hasText('BantuSehat')).toBe(true);
    expect(res.hasText('Buat akun Anda')).toBe(true);
    expect(res.hasText('Daftar Akun Baru')).toBe(true);
    expect(res.hasText('Sudah punya akun? Masuk di sini')).toBe(true);
  });
});
