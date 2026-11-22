import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { IntegritySealCard } from '@/presentation/soap/integrity-seal-card';

describe('IntegritySealCard Component', () => {
  const sampleHash =
    '4a5b6c7d8e9f0123456789abcdef0123456789abcdef0123456789abcdef0123';
  const sampleDisclaimer =
    'Dokumen RME ini dihasilkan secara sah dan otomatis sesuai Permenkes No. 24/2022.';
  const sampleUrl = 'https://satusehat.kemkes.go.id/verify/rec-001';

  it('renders SHA-256 hash, copy button, and legal disclaimer', () => {
    const html = renderToString(
      <IntegritySealCard
        digitalSignatureSha256={sampleHash}
        verificationQrUrl={sampleUrl}
        legalDisclaimer={sampleDisclaimer}
      />,
    );

    expect(html).toContain('Verifikasi Integritas Dokumen RME');
    expect(html).toContain(sampleHash);
    expect(html).toContain('Salin Hash');
    expect(html).toContain('aria-label="Salin kode integritas SHA-256"');
    expect(html).toContain('Verifikasi di Portal SatuSehat Kemenkes');
    expect(html).toContain(sampleUrl);
    expect(html).toContain(sampleDisclaimer);
  });

  it('renders without verification QR url gracefully if omitted', () => {
    const html = renderToString(
      <IntegritySealCard
        digitalSignatureSha256={sampleHash}
        legalDisclaimer={sampleDisclaimer}
      />,
    );

    expect(html).toContain(sampleHash);
    expect(html).not.toContain('Verifikasi di Portal SatuSehat Kemenkes');
  });
});
