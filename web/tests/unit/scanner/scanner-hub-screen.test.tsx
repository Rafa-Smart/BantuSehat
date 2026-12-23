import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ScannerHubScreen } from '@/presentation/scanner/scanner-hub-screen';
import { ScannerHeader } from '@/presentation/scanner/scanner-header';

// Mock next/navigation useRouter
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
  }),
}));

describe('ScannerHeader Component', () => {
  it('renders standard glyph, eyebrow, title, and description', () => {
    const html = renderToString(<ScannerHeader />);

    expect(html).toContain('⌗');
    expect(html).toContain('PEMERIKSAAN DIGITAL');
    expect(html).toContain('Pindai kesehatan');
    expect(html).toContain('Pilih jenis pemeriksaan untuk mulai.');
  });
});

describe('ScannerHubScreen Component', () => {
  it('renders header, segmented controls, and default LabScan tab', () => {
    const html = renderToString(<ScannerHubScreen initialTab={0} />);

    expect(html).toContain('Pindai kesehatan');
    expect(html).toContain('Hasil Lab');
    expect(html).toContain('Kulit');
    expect(html).toContain('Luka');
    expect(html).toContain('Hasil laboratorium');
    expect(html).toContain('Jenis rentang rujukan pada hasil lab');
    expect(html).toContain('Acuan laki-laki');
    expect(html).toContain('Acuan perempuan');
  });

  it('renders DermaScan tab when initialTab is 1', () => {
    const html = renderToString(<ScannerHubScreen initialTab={1} />);

    expect(html).toContain('Pindai kesehatan');
    expect(html).toContain('Observasi kulit');
    expect(html).toContain('Apakah lesi berubah dari waktu ke waktu?');
    expect(html).toContain('Ya, berubah');
    expect(html).toContain('Tidak berubah');
    expect(html).toContain('Catatan tambahan (opsional)');
  });

  it('renders WoundScan tab when initialTab is 2', () => {
    const html = renderToString(<ScannerHubScreen initialTab={2} />);

    expect(html).toContain('Pindai kesehatan');
    expect(html).toContain('Observasi luka');
    expect(html).toContain('Keterangan luka (opsional)');
    expect(html).toContain('Keputusan pencegahan tetanus tetap memerlukan penilaian tenaga kesehatan');
  });

  it('renders the heart-rate (PPG) panel in the same page when initialTab is 3', () => {
    const html = renderToString(<ScannerHubScreen initialTab={3} />);

    expect(html).toContain('Detak Jantung');
    expect(html).toContain('Cek Detak Jantung (PPG)');
    expect(html).toContain('Simpan catatan BPM');
    expect(html).toContain('Terkunci di Versi Web');
    // Pemilih berkas lab/kulit/luka tidak tampil di tab ini.
    expect(html).not.toContain('Jenis rentang rujukan pada hasil lab');
    expect(html).not.toContain('PANDUAN SINGKAT');
  });
});
