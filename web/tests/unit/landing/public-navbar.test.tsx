import { describe, expect, it } from 'vitest';
import { PublicNavbar } from '@/presentation/landing/public-navbar';
import { render } from '../helpers/render';

describe('PublicNavbar (Header Publik Sticky & Aksesibel)', () => {
  it('merender logo HEALTY, MediCore AI, dan tautan navigasi utama', () => {
    const res = render(<PublicNavbar />);

    expect(res.hasText('HEALTY')).toBe(true);
    expect(res.hasText('MediCore AI')).toBe(true);
    expect(res.hasText('Fitur')).toBe(true);
    expect(res.hasText('Cara Pakai')).toBe(true);
    expect(res.hasText('Keamanan')).toBe(true);
    expect(res.hasText('FAQ')).toBe(true);
    expect(res.hasText('Panduan')).toBe(true);
  });

  it('merender badge indikator status sistem online', () => {
    const res = render(<PublicNavbar serverStatus="online" />);

    expect(res.hasText('Sistem Aktif')).toBe(true);
    expect(res.html).toContain('bg-emerald-500');
  });

  it('merender tombol aksi primer "Buka Aplikasi" dan sekunder "Unduh APK"', () => {
    const res = render(<PublicNavbar />);

    expect(res.hasText('Buka Aplikasi')).toBe(true);
    expect(res.hasText('Unduh APK')).toBe(true);
    expect(res.html).toContain('href="/app"');
    expect(res.html).toContain('href="/apk/healty.apk"');
  });

  it('menyediakan tombol hamburger menu mobile dengan atribut aksesibilitas', () => {
    const res = render(<PublicNavbar />);

    expect(res.hasAria('label', 'Buka menu navigasi')).toBe(true);
  });
});
