import { describe, expect, it } from 'vitest';
import {
  PostScanJourneyCard,
  resolveScannerReturnHref,
} from '@/presentation/scanner/scanner-hub-screen';
import { createJourneyFromScreening } from '@/domain/entities/clinical-journey';
import { render } from '../helpers/render';

describe('Scanner contextual return & post-scan next-step card', () => {
  it('resolves safe screening return href from query recordId or active journey', () => {
    expect(resolveScannerReturnHref('screening', 'rec-99', null)).toBe(
      '/app/skrining?record=rec-99',
    );

    const journey = createJourneyFromScreening({
      recordId: 'rec-j1',
      moduleId: 'diabetes',
      moduleTitle: 'Deteksi Risiko Diabetes',
      riskLevel: 'high',
      score: 12,
      summaryHighlight: 'Perlu cek lab',
      handoffTriggers: ['lab'],
    });
    expect(resolveScannerReturnHref(null, null, journey)).toBe(
      '/app/skrining?record=rec-j1',
    );
  });

  it('renders PostScanJourneyCard with primary Kembali ke Hasil Skrining and Chat/SOAP actions', () => {
    const res = render(
      <PostScanJourneyCard
        returnHref="/app/skrining?record=rec-99"
        moduleTitle="Deteksi Risiko Diabetes"
        scanSummary="2 nilai di luar rentang rujukan"
        journeyId="jrn-1"
      />,
    );

    expect(res.hasText('Kembali ke Hasil Skrining')).toBe(true);
    expect(res.hasText('Diskusikan di Chat AI')).toBe(true);
    expect(res.hasText('Buat Ringkasan Dokter (SOAP)')).toBe(true);
    expect(res.html).toContain('/app/skrining?record=rec-99');
    expect(res.html).toContain('/app/chat?journey=jrn-1');
    expect(res.html).toContain('/app/catatan?journey=jrn-1');
  });
});
