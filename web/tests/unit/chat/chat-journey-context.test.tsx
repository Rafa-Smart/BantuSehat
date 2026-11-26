import { describe, expect, it, vi } from 'vitest';
import {
  ChatJourneyAttachBar,
  buildJourneyChatPrompt,
} from '@/presentation/chat/chat-screen';
import { SoapJourneyContextCard } from '@/presentation/soap/soap-screen';
import {
  appendScanToJourney,
  createJourneyFromScreening,
} from '@/domain/entities/clinical-journey';
import { render } from '../helpers/render';

describe('Phase 2: Chat & SOAP ClinicalJourney context integration', () => {
  const sampleJourney = appendScanToJourney(
    createJourneyFromScreening({
      recordId: 'rec-diabetes-2',
      moduleId: 'diabetes',
      moduleTitle: 'Deteksi Risiko Diabetes',
      riskLevel: 'high',
      score: 14,
      summaryHighlight: 'Perlu cek GDP dan HbA1c.',
      handoffTriggers: ['lab'],
    }),
    { tab: 'lab', recordIds: ['lab-2'], highlight: '2 nilai di luar rentang rujukan' },
  );

  it('builds structured prompt text and renders ChatJourneyAttachBar', () => {
    const prompt = buildJourneyChatPrompt(sampleJourney);
    expect(prompt).toContain('Deteksi Risiko Diabetes');
    expect(prompt).toContain('2 nilai di luar rentang rujukan');

    const res = render(
      <ChatJourneyAttachBar journey={sampleJourney} onAttach={vi.fn()} />,
    );
    expect(res.hasText('Lampirkan Ringkasan Perjalanan')).toBe(true);
    expect(res.hasText('Deteksi Risiko Diabetes')).toBe(true);
    expect(res.hasClass('min-h-11')).toBe(true);
  });

  it('renders SoapJourneyContextCard with link back to screening result', () => {
    const res = render(<SoapJourneyContextCard journey={sampleJourney} />);
    expect(res.hasText('Konteks Perjalanan Aktif')).toBe(true);
    expect(res.hasText('Kembali ke Hasil Skrining')).toBe(true);
    expect(res.html).toContain('/app/skrining?record=rec-diabetes-2');
  });
});
