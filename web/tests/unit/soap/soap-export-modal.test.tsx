import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { SoapExportModal } from '@/presentation/soap/soap-export-modal';

describe('SoapExportModal Component', () => {
  const sampleDocument = {
    recordId: 'rec-rme-001',
    content: '<!DOCTYPE html><html><body><h1>Rekam Medis Elektronik</h1></body></html>',
    mimeType: 'text/html; charset=utf-8',
    filename: 'RME-rec-rme-001.html',
  };

  it('renders nothing when isOpen is false', () => {
    const html = renderToString(
      <SoapExportModal
        document={sampleDocument}
        isOpen={false}
        onClose={vi.fn()}
      />,
    );
    expect(html).toBe('');
  });

  it('renders modal dialog with document preview, tabs, and action buttons when open', () => {
    const html = renderToString(
      <SoapExportModal
        document={sampleDocument}
        isOpen={true}
        onClose={vi.fn()}
      />,
    );

    expect(html).toContain('Dokumen Resmi Rekam Medis (RME)');
    expect(html).toContain('Permenkes No. 24/2022');
    expect(html).toContain('Pratinjau Dokumen');
    expect(html).toContain('Sumber HTML');
    expect(html).toContain('Data Terproteksi UU PDP 27/2022');
    expect(html).toContain('Salin HTML');
    expect(html).toContain('Cetak Dokumen');
    expect(html).toContain('Unduh Berkas');
    expect(html).toContain('RME-rec-rme-001.html');
  });
});
