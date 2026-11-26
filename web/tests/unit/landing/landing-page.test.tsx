import { describe, expect, it } from 'vitest';
import Home from '@/app/page';
import { render } from '../helpers/render';

describe('Home (Landing Page)', () => {
  it('menjelaskan fitur nyata, batasan medis, dan jalan masuk tanpa klaim berlebihan', () => {
    const res = render(<Home />);

    expect(res.hasRole('banner')).toBe(true);
    expect(res.hasRole('contentinfo')).toBe(true);
    expect(res.hasText('Mulai dari yang Anda rasakan')).toBe(true);
    expect(res.hasText('Ceritakan keluhan')).toBe(true);
    expect(res.hasText('Baca hasil pemeriksaan')).toBe(true);
    expect(res.hasText('Temukan layanan')).toBe(true);
    expect(res.hasText('Tiga langkah, tanpa rumit')).toBe(true);
    expect(res.html).toContain('/mascot/animated/wave.svg');
    expect(res.hasText('Apa yang bisa kami bantu?')).toBe(false);
    expect(res.hasText('Hasil BantuSehat adalah panduan awal, bukan diagnosis')).toBe(true);
    expect(res.html).toContain('href="/app"');
    expect(res.html).toContain('href="/sos"');
    expect(res.html).not.toContain('Terakreditasi');
    expect(res.html).not.toContain('40%');
  });
});
