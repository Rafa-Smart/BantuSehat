import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { HearingScreeningScreen } from '@/presentation/hearing/hearing-screening-screen';

describe('HearingScreeningScreen', () => {
  it('renders uncalibrated Hughson-Westlake safety disclaimer, stereo check, and 3-mode tabs', () => {
    const html = renderToString(<HearingScreeningScreen />);
    expect(html.match(/<h1(?:\s|>)/g)).toHaveLength(1);
    expect(html).toContain('Skrining Pendengaran Pure-Tone (Indikatif)');
    expect(html).toContain('bukan dB HL');
    expect(html).toContain('Verifikasi Stereo Kiri / Kanan');
    expect(html).toContain('Mulai Skrining Telinga Kanan');
    expect(html).toContain('Digits-in-Noise');
    expect(html).toContain('Tinnitus &amp; THI-25');
  });
});
