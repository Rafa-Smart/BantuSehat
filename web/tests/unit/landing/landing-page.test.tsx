import { describe, expect, it } from 'vitest';
import Home from '@/app/page';
import { render } from '../helpers/render';

describe('Home (Landing Page)', () => {
  it('menjelaskan fitur nyata, batasan medis, dan jalan masuk tanpa klaim berlebihan', () => {
    const res = render(<Home />);

    expect(res.hasRole('banner')).toBe(true);
    expect(res.hasRole('contentinfo')).toBe(true);
    expect(res.hasText('Satu hari bersama BantuSehat')).toBe(true);
    expect(res.hasText('Konsultasi dokter sesuai jadwal.')).toBe(true);
    expect(res.html).toContain('href="/disclaimer-medis"');
    expect(res.html).toContain('href="/app"');
    expect(res.html).toContain('href="/sos"');
    expect(res.html).not.toContain('Terakreditasi');
    expect(res.html).not.toContain('40%');
  });
});
