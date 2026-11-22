import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { WoundResultsView } from '@/presentation/scanner/wound-results-view';
import type { WoundScanResult } from '@/domain/entities/scanner';

describe('WoundResultsView Component', () => {
  const dummyEmergencyResult: WoundScanResult = {
    recordId: 'rec-wound-red',
    woundType: 'luka_bakar_derajat_3',
    label: 'Luka Bakar Derajat 3',
    burnDegree: 3,
    healingPhase: 'hemostasis',
    estimatedHealingDays: 30,
    isInfected: true,
    tetanusRisk: true,
    emergencyLevel: 'red',
    recommendation: 'Luka bakar luas derajat 3 memerlukan penanganan bedah segera di IGD/unit luka bakar.',
    citations: [
      {
        sourceTitle: 'Panduan Klinis Penanganan Luka Bakar Kemenkes',
        sourceChapter: 'Triase Kegawatdaruratan',
        pageNumber: 22,
        sourceUrl: '',
      },
    ],
    firstAid: {
      dos: [
        'Dinginkan area luka dengan air mengalir suhu ruang (bukan es) selama 10-20 menit.',
        'Tutup luka longgar dengan kain bersih atau perban steril.',
      ],
      donts: [
        'Jangan mengoleskan pasta gigi, mentega, minyak, atau kecap pada luka.',
        'Jangan memecahkan lepuh luka bakar secara sengaja.',
      ],
      immediateCleanInstruction: 'Cuci luka dengan air bersih mengalir.',
    },
  };

  const dummyYellowResult: WoundScanResult = {
    recordId: 'rec-wound-yellow',
    woundType: 'luka_sayat_sedang',
    label: 'Luka Sayat Bersih',
    burnDegree: undefined,
    isInfected: false,
    tetanusRisk: false,
    emergencyLevel: 'yellow',
    recommendation: 'Luka dapat dibersihkan dan dipantau, periksakan ke faskes jika tidak kunjung membaik.',
    citations: [],
    firstAid: {
      dos: ['Cuci luka dengan air bersih mengalir dan sabun lembut.'],
      donts: ['Hindari menggosok luka terlalu keras.'],
      immediateCleanInstruction: 'Cuci luka dengan air bersih mengalir.',
    },
  };

  it('renders scanning spinner state when isScanning is true', () => {
    const html = renderToString(<WoundResultsView result={null} isScanning={true} />);

    expect(html).toContain('Memeriksa foto, menilai pola luka, dan menyiapkan panduan awal...');
  });

  it('renders error state when errorMessage is provided without result', () => {
    const html = renderToString(
      <WoundResultsView
        result={null}
        errorMessage="Foto luka terlalu buram atau berbayang."
        onRetry={vi.fn()}
      />,
    );

    expect(html).toContain('Terjadi Kesalahan Analisis');
    expect(html).toContain('Foto luka terlalu buram atau berbayang.');
    expect(html).toContain('Coba lagi');
  });

  it('renders red emergency priority banner with 119 dialer CTA', () => {
    const html = renderToString(<WoundResultsView result={dummyEmergencyResult} />);

    expect(html).toContain('PRIORITAS DARURAT: EVALUASI SEGERA');
    expect(html).toContain('Buka Telepon • 119');
    expect(html).toContain('tel:119');
  });

  it('renders yellow warning triage banner with healthcare facility CTA', () => {
    const html = renderToString(<WoundResultsView result={dummyYellowResult} />);

    expect(html).toContain('PERLU PENILAIAN TENAGA KESEHATAN');
    expect(html).toContain('Cari fasilitas kesehatan');
  });

  it('renders screening disclaimer and tetanus risk warning when tetanusRisk is true', () => {
    const html = renderToString(<WoundResultsView result={dummyEmergencyResult} />);

    expect(html).toContain('Analisis foto luka hanya panduan awal');
    expect(html).toContain('PERLU EVALUASI TETANUS:');
  });

  it('renders wound pattern card with burn degree badge and citations', () => {
    const html = renderToString(<WoundResultsView result={dummyEmergencyResult} />);

    expect(html).toContain('Pola luka yang tampak pada skrining');
    expect(html).toContain('Derajat 3');
    expect(html).toContain('Luka Bakar Derajat 3');
    expect(html).toContain('Panduan Klinis Penanganan Luka Bakar Kemenkes (Triase Kegawatdaruratan, Hal. 22)');
  });

  it('renders structured first aid guidance with Do\'s and Don\'ts', () => {
    const html = renderToString(<WoundResultsView result={dummyEmergencyResult} />);

    expect(html).toContain('Panduan pertolongan pertama');
    expect(html).toContain('TINDAKAN YANG DISARANKAN');
    expect(html).toContain('Dinginkan area luka dengan air mengalir');
    expect(html).toContain('HINDARI');
    expect(html).toContain('Jangan mengoleskan pasta gigi');
  });

  it('renders 1-tap wound care reminder button trigger', () => {
    const html = renderToString(<WoundResultsView result={dummyEmergencyResult} />);

    expect(html).toContain('Atur pengingat rawat luka');
    expect(html).toContain('Jadwalkan alarm harian untuk membersihkan luka');
  });
});
