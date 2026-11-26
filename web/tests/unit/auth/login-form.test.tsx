import { describe, expect, it, vi } from 'vitest';
import { LoginForm } from '@/presentation/auth/login-form';
import { render } from '../helpers/render';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  }),
}));

describe('LoginForm Component', () => {
  it('renders login mode with email, password fields and emergency SOS shortcut', () => {
    const res = render(<LoginForm initialMode="login" />);

    expect(res.hasText('Alamat Email')).toBe(true);
    expect(res.hasText('Kata Sandi')).toBe(true);
    expect(res.hasText('Masuk ke Akun')).toBe(true);
    expect(res.hasText('Lupa kata sandi?')).toBe(true);
    expect(res.hasText('Belum punya akun? Daftar di sini')).toBe(true);
    expect(res.hasText('Darurat Medis? Panggil 119')).toBe(true);
    expect(res.html).toContain('/mascot/animated/wave.svg');
  });

  it('renders register mode with create account header and submit label', () => {
    const res = render(<LoginForm initialMode="register" />);

    expect(res.hasText('Alamat Email')).toBe(true);
    expect(res.hasText('Kata Sandi')).toBe(true);
    expect(res.hasText('Daftar Akun Baru')).toBe(true);
    expect(res.hasText('Sudah punya akun? Masuk di sini')).toBe(true);
  });

  it('displays initial notice when provided', () => {
    const notice = 'Instruksi konfirmasi telah dikirim ke email.';
    const res = render(<LoginForm initialNotice={notice} />);

    expect(res.hasText(notice)).toBe(true);
  });
});
