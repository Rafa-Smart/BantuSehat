import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { SoapHeader } from '@/presentation/soap/soap-header';

describe('SoapHeader Component', () => {
  it('renders default RME SOAP header in Indonesian', () => {
    const html = renderToString(<SoapHeader />);
    expect(html).toContain('REKAM MEDIS ELEKTRONIK (RME)');
    expect(html).toContain('Catatan Medis S-O-A-P');
    expect(html).toContain('Ringkasan pemeriksaan klinis terstandarisasi');
    expect(html).toContain('⌗');
  });

  it('renders refresh button and handles loading state', () => {
    const htmlIdle = renderToString(<SoapHeader onRefresh={vi.fn()} isLoading={false} />);
    expect(htmlIdle).toContain('Perbarui');
    expect(htmlIdle).toContain('aria-label="Muat ulang catatan"');

    const htmlLoading = renderToString(<SoapHeader onRefresh={vi.fn()} isLoading={true} />);
    expect(htmlLoading).toContain('Memuat…');
    expect(htmlLoading).toContain('aria-label="Sedang memuat catatan"');
  });

  it('renders custom title and eyebrow when provided', () => {
    const html = renderToString(
      <SoapHeader
        eyebrow="RME TERVALIDASI"
        title="Dokumen Klinis Pasien"
        description="Hasil evaluasi dokter."
        glyph="★"
      />,
    );
    expect(html).toContain('RME TERVALIDASI');
    expect(html).toContain('Dokumen Klinis Pasien');
    expect(html).toContain('Hasil evaluasi dokter.');
    expect(html).toContain('★');
  });
});
