import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { HearingScreeningScreen } from '@/presentation/hearing/hearing-screening-screen';

describe('HearingScreeningScreen', () => {
  it('renders uncalibrated Hughson-Westlake safety disclaimer, stereo check, and 3-mode tabs', () => {
    const html = renderToString(<HearingScreeningScreen />);
    expect(html.match(/<h1(?:\s|>)/g)).toHaveLength(1);
    expect(html).toContain('Tes Nada Pendengaran (Perkiraan Awal)');
    expect(html).toContain('bukan dB HL');
    expect(html).toContain('Cek Earphone Kiri / Kanan');
    expect(html).toContain('Mulai Tes Telinga Kanan');
    expect(html).toContain('Angka dalam Bising');
    expect(html).toContain('Telinga Berdenging');
  });
});
