import { describe, expect, it } from 'vitest';
import { PublicFooter } from '@/presentation/landing/public-footer';
import { render } from '../helpers/render';

describe('PublicFooter (Footer Resmi Traspac 2027)', () => {
  it('merender logo HEALTY, MediCore AI, dan atribusi Traspac Competition 2027', () => {
    const res = render(<PublicFooter />);

    expect(res.hasText('HEALTY')).toBe(true);
    expect(res.hasText('MediCore AI')).toBe(true);
    expect(res.hasText('Traspac Competition 2027')).toBe(true);
  });

  it('merender tautan navigasi penting: Panduan, Privasi, dan Disclaimer Medis', () => {
    const res = render(<PublicFooter />);

    expect(res.hasText('Panduan Lengkap')).toBe(true);
    expect(res.hasText('Kebijakan Privasi')).toBe(true);
    expect(res.hasText('Penafian Medis')).toBe(true);
    expect(res.html).toContain('href="/panduan"');
    expect(res.html).toContain('href="/privasi"');
    expect(res.html).toContain('href="/disclaimer-medis"');
  });

  it('merender catatan hak cipta solo developer siswa SMK tingkat akhir', () => {
    const res = render(<PublicFooter />);

    expect(res.hasText('Solo Developer')).toBe(true);
    expect(res.hasText('Hak cipta dilindungi undang-undang')).toBe(true);
  });
});
