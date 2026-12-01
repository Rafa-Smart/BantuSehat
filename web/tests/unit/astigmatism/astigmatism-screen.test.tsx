import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { AstigmatismScreen } from '@/presentation/astigmatism/astigmatism-screen';

describe('AstigmatismScreen', () => {
  it('renders the radial-line screening intro and non-diagnostic disclaimer', () => {
    const html = renderToString(<AstigmatismScreen />);
    expect(html).toContain('Tugas Persepsi Garis Radial');
    expect(html).toContain('Bukan alat diagnosis');
    expect(html).toContain('Mulai Tes Mata Kanan');
  });
});
