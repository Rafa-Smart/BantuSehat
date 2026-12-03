import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { DermaResultsView } from '@/presentation/scanner/derma-results-view';
import type { SkinScanResult } from '@/domain/entities/scanner';

describe('DermaResultsView Component', () => {
  const dummyResult: SkinScanResult = {
    recordId: 'rec-skin-123',
    predictedClass: 'mel',
    label: 'Melanoma (Kecurigaan Tinggi)',
    confidence: 0.892,
    riskCategory: 'urgent',
    visualDescription: 'Tampak area berpigmen dengan variasi warna dan tepi yang tidak beraturan.',
    recommendation: 'Segera konsultasikan lesi ke dokter spesialis dermatologi untuk biopsi.',
    focusOverlayBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    citations: [
      {
        sourceTitle: 'Panduan Praktik Klinis Dermatologi',
        sourceChapter: 'Melanoma Maligna',
        pageNumber: 15,
        sourceUrl: '',
      },
    ],
    abcde: {
      asymmetry: true,
      borderIrregularity: true,
      colorVariegation: true,
      diameterGreaterThan6mm: false,
      evolving: true,
      positiveVisualFindings: 3,
    },
    classProbabilities: [
      {
        classCode: 'mel',
        label: 'Melanoma',
        probability: 0.892,
      },
      {
        classCode: 'nv',
        label: 'Melanocytic nevi',
        probability: 0.081,
      },
    ],
  };

  it('renders scanning spinner state when isScanning is true', () => {
    const html = renderToString(<DermaResultsView result={null} isScanning={true} />);

    expect(html).toContain('Menganalisis lesi kulit dan memperkirakan area fokus model...');
  });

  it('renders error state when errorMessage is provided without result', () => {
    const html = renderToString(
      <DermaResultsView
        result={null}
        errorMessage="Foto lesi terlalu gelap atau tidak fokus."
        onRetry={vi.fn()}
      />,
    );

    expect(html).toContain('Terjadi Kesalahan Analisis');
    expect(html).toContain('Foto lesi terlalu gelap atau tidak fokus.');
    expect(html).toContain('Coba lagi');
  });

  it('renders urgent risk banner and CTA when riskCategory is urgent', () => {
    const html = renderToString(<DermaResultsView result={dummyResult} />);

    expect(html).toContain('PERLU PENILAIAN SEGERA');
    expect(html).toContain('Sinyal model ini perlu segera ditinjau tenaga kesehatan');
    expect(html).toContain('Cari fasilitas kesehatan');
  });

  it('renders screening disclaimer', () => {
    const html = renderToString(<DermaResultsView result={dummyResult} />);

    expect(html).toContain('Skrining eksperimental');
    expect(html).toContain('bukan diagnosis');
  });

  it('renders focus overlay comparison slider when focusOverlayBase64 and originalImageUrl exist', () => {
    const html = renderToString(
      <DermaResultsView
        result={dummyResult}
        originalImageUrl="blob:http://localhost/test-image"
      />,
    );

    expect(html).toContain('Perkiraan area fokus model');
    expect(html).toContain('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ');
  });

  it('renders AI screening result with confidence and recommendations', () => {
    const html = renderToString(<DermaResultsView result={dummyResult} />);

    expect(html).toContain('Hasil skrining berbantuan AI');
    expect(html).toContain('PERLU DINILAI SEGERA');
    expect(html).toContain('Melanoma (Kecurigaan Tinggi)');
    expect(html).toContain('Skor keyakinan yang diberikan model: 89.2%');
    expect(html).toContain('Yang tampak pada foto');
    expect(html).toContain('Tampak area berpigmen dengan variasi warna');
    expect(html).toContain('Segera konsultasikan lesi ke dokter spesialis dermatologi untuk biopsi.');
  });

  it('renders ABCDE checklist with detected findings count and citations', () => {
    const html = renderToString(<DermaResultsView result={dummyResult} />);

    expect(html).toContain('Checklist ABCDE dari AI (perlu konfirmasi tenaga kesehatan)');
    expect(html).toContain('A - Asymmetry (Asimetris)');
    expect(html).toContain('Terdeteksi');
    expect(html).toContain('D - Diameter &gt; 6mm (perlu skala)');
    expect(html).toContain('Tidak terdeteksi');
    expect(html).toContain('Temuan visual terdeteksi');
    expect(html).toContain('3');
    expect(html).toContain('Panduan Praktik Klinis Dermatologi (Melanoma Maligna, Hal. 15)');
  });

  it('renders HAM10000 class probabilities distribution bars', () => {
    const html = renderToString(<DermaResultsView result={dummyResult} />);

    expect(html).toContain('Distribusi kelas yang dikembalikan layanan');
    expect(html).toContain('Melanoma (MEL)');
    expect(html).toContain('89.2%');
    expect(html).toContain('Melanocytic nevi (NV)');
    expect(html).toContain('8.1%');
  });
});
