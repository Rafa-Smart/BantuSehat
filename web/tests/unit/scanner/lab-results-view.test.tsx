import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { LabResultsView } from '@/presentation/scanner/lab-results-view';
import type { LabScanResult } from '@/domain/entities/scanner';

describe('LabResultsView Component', () => {
  const dummyResult: LabScanResult = {
    recordId: 'rec-lab-123',
    hasPanicValues: true,
    panicAlerts: ['Glukosa Darah Puasa 450 mg/dL melebihi ambang batas kritis (400 mg/dL)'],
    summary: 'Ditemukan hiperglikemia berat yang memerlukan evaluasi klinis segera.',
    citations: [
      {
        sourceTitle: 'Pedoman Pengelolaan DM Tipe 2 PERKENI',
        sourceChapter: 'Krisis Hiperglikemia',
        pageNumber: 42,
        sourceUrl: '',
      },
    ],
    biomarkers: [
      {
        testName: 'Glukosa Darah Puasa',
        loincCode: '1558-6',
        value: 450,
        unit: 'mg/dL',
        status: 'panic',
        refLow: 70,
        refHigh: 100,
        panicHigh: 400,
      },
      {
        testName: 'Kolesterol Total',
        loincCode: '2093-3',
        value: 180,
        unit: 'mg/dL',
        status: 'normal',
        refLow: 0,
        refHigh: 200,
        referenceSource: 'report',
        description: 'Kolesterol total mengukur jumlah kolesterol dalam darah.',
      },
    ],
  };

  it('renders scanning spinner state when isScanning is true', () => {
    const html = renderToString(<LabResultsView result={null} isScanning={true} />);

    expect(html).toContain('Mengekstrak hasil laboratorium');
  });

  it('renders error state when errorMessage is provided without result', () => {
    const html = renderToString(
      <LabResultsView
        result={null}
        errorMessage="Dokumen buram atau tidak terbaca. Harap unggah ulang."
        onRetry={vi.fn()}
      />,
    );

    expect(html).toContain('Terjadi Kesalahan Analisis');
    expect(html).toContain('Dokumen buram atau tidak terbaca');
    expect(html).toContain('Coba lagi');
  });

  it('renders panic alert banner and CTA when hasPanicValues is true', () => {
    const html = renderToString(<LabResultsView result={dummyResult} />);

    expect(html).toContain('PERINGATAN NILAI KRITIS LABORATORIUM');
    expect(html).toContain('Glukosa Darah Puasa 450 mg/dL melebihi ambang batas kritis');
    expect(html).toContain('Cari fasilitas kesehatan');
  });

  it('renders summary and accredited clinical citations', () => {
    const html = renderToString(<LabResultsView result={dummyResult} />);

    expect(html).toContain('Ringkasan skrining laboratorium (bukan diagnosis)');
    expect(html).toContain('Ditemukan hiperglikemia berat yang memerlukan evaluasi klinis segera.');
    expect(html).toContain('Pedoman Pengelolaan DM Tipe 2 PERKENI (Krisis Hiperglikemia, Hal. 42)');
  });

  it('renders detected biomarkers list with LOINC code and reference ranges', () => {
    const html = renderToString(<LabResultsView result={dummyResult} />);

    expect(html).toContain('Parameter laboratorium terdeteksi (2)');
    expect(html).toContain('Glukosa Darah Puasa');
    expect(html).toContain('NILAI PANIK (KRITIS)');
    expect(html).toContain('450');
    expect(html).toContain('LOINC: 1558-6');
    expect(html).toContain('Rentang rujukan: 70 – 100 mg/dL');

    expect(html).toContain('Kolesterol Total');
    expect(html).toContain('Dalam rentang rujukan');
    expect(html).toContain('180');
    expect(html).toContain('LOINC: 2093-3');
    expect(html).toContain('Rentang rujukan pada laporan: 0 – 200 mg/dL');
    expect(html).toContain('Kolesterol total mengukur jumlah kolesterol dalam darah.');
  });

  it('shows differential percentages without assigning a reference status', () => {
    const result = { ...dummyResult, reportedPercentages: [{ testName: 'Eosinofil', value: 1.3 }] };
    const html = renderToString(<LabResultsView result={result} />);

    expect(html).toContain('Persentase jenis sel darah putih');
    expect(html).toContain('Status tiap persentase belum dinilai');
    expect(html).toContain('Eosinofil');
    expect(html).toContain('1,3%');
  });

  it('renders friendly empty state when biomarkers list is empty', () => {
    const emptyResult: LabScanResult = {
      recordId: 'rec-lab-empty',
      hasPanicValues: false,
      panicAlerts: [],
      summary: 'Dokumen berhasil dipindai.',
      citations: [],
      biomarkers: [],
    };

    const html = renderToString(<LabResultsView result={emptyResult} />);

    expect(html).toContain('Tidak ada parameter yang berhasil dikenali dari dokumen ini');
  });
});
