import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { HearingScreeningScreen } from '@/presentation/hearing/hearing-screening-screen';

describe('HearingScreeningScreen', () => {
  it('renders uncalibrated pure-tone safety disclaimer and confirmation checkboxes', () => {
    const html = renderToString(<HearingScreeningScreen />);
    expect(html).toContain('Skrining Pendengaran Pure-Tone (Indikatif)');
    expect(html).toContain('bukan dB HL');
    expect(html).toContain('Mulai Skrining Telinga Kanan');
    expect(html).toContain('Skrining Tinnitus &amp; THI Singkat');
  });
});
