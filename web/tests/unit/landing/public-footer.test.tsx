import { describe, expect, it } from 'vitest';
import { PublicFooter } from '@/presentation/landing/public-footer';
import { render } from '../helpers/render';

describe('PublicFooter', () => {
  it('memuat navigasi, privasi, batasan medis, dan akses darurat', () => {
    const res = render(<PublicFooter />);
    expect(res.hasRole('contentinfo')).toBe(true);
    expect(res.hasText('BantuSehat')).toBe(true);
    expect(res.hasText('Kebijakan privasi')).toBe(true);
    expect(res.hasText('Batasan medis')).toBe(true);
    expect(res.hasText('Darurat 119')).toBe(true);
    expect(res.html).toContain('href="/panduan"');
    expect(res.html).toContain('href="/privasi"');
    expect(res.html).toContain('href="/disclaimer-medis"');
    expect(res.html).toContain('href="/sos"');
  });
});
