import { describe, expect, it } from 'vitest';
import { PublicNavbar } from '@/presentation/landing/public-navbar';
import { render } from '../helpers/render';

describe('PublicNavbar', () => {
  it('menampilkan navigasi sederhana dan pintu masuk aplikasi', () => {
    const res = render(<PublicNavbar />);
    expect(res.hasText('BantuSehat')).toBe(true);
    expect(res.hasText('Fitur')).toBe(true);
    expect(res.hasText('Cara kerja')).toBe(true);
    expect(res.hasText('Batasan medis')).toBe(true);
    expect(res.hasText('Panduan')).toBe(true);
    expect(res.hasText('Masuk')).toBe(true);
    expect(res.hasText('Daftar')).toBe(true);
    expect(res.hasText('Buka aplikasi')).toBe(true);
    expect(res.html).toContain('href="/masuk"');
    expect(res.html).toContain('href="/daftar"');
    expect(res.html).toContain('href="/app"');
  });

  it('menyediakan menu layar kecil yang bisa dibuka dan ditutup', () => {
    const res = render(<PublicNavbar />);
    expect(res.hasAria('label', 'Buka menu navigasi')).toBe(true);
    expect(res.html).toContain('aria-expanded="false"');
    expect(res.html).toContain('aria-controls="public-mobile-menu"');
  });
});
