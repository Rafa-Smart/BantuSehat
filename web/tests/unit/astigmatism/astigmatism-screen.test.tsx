import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { AstigmatismScreen } from '@/presentation/astigmatism/astigmatism-screen';

describe('AstigmatismScreen', () => {
  it('renders Astigmatic Clock Dial intro and non-diagnostic disclaimer', () => {
    const html = renderToString(<AstigmatismScreen />);
    expect(html).toContain('Tes Astigmatisme (Astigmatic Clock Dial)');
    expect(html).toContain('Bukan alat diagnosis');
    expect(html).toContain('Mulai Tes Mata Kanan');
  });
});
