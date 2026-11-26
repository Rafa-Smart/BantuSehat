import { describe, expect, it, vi } from 'vitest';
import {
  JourneyContextGuardModal,
  shouldPromptJourneyContextGuard,
} from '@/presentation/journey/journey-context-guard-modal';
import { createJourneyFromScreening } from '@/domain/entities/clinical-journey';
import { render } from '../helpers/render';

describe('Task 6: JourneyContextGuardModal & navigation guard predicate', () => {
  const activeJourney = createJourneyFromScreening({
    recordId: 'rec-dengue-1',
    moduleId: 'dengue',
    moduleTitle: 'Skrining Demam Berdarah (DBD)',
    riskLevel: 'medium',
    score: 4,
    summaryHighlight: 'Demam < 2 hari',
    handoffTriggers: ['lab'],
  });

  it('prompts guard when leaving /app/skrining to /app/chat or /app/scan with an active journey', () => {
    expect(shouldPromptJourneyContextGuard('/app/skrining', '/app/chat', activeJourney)).toBe(true);
    expect(shouldPromptJourneyContextGuard('/app/skrining', '/app/scan', activeJourney)).toBe(true);
    expect(shouldPromptJourneyContextGuard('/app/skrining', '/app/pindai', activeJourney)).toBe(true);
    expect(shouldPromptJourneyContextGuard('/app/skrining', '/app/skrining', activeJourney)).toBe(false);
    expect(shouldPromptJourneyContextGuard('/app/chat', '/app/scan', activeJourney)).toBe(false);
    expect(shouldPromptJourneyContextGuard('/app/skrining', '/app/chat', null)).toBe(false);
  });

  it('renders JourneyContextGuardModal with context title, destination label, and 3 clear actions', () => {
    const res = render(
      <JourneyContextGuardModal
        open={true}
        journeyTitle="Skrining Demam Berdarah (DBD)"
        riskLevel="medium"
        targetLabel="Chat AI Klinis"
        onContinueContext={vi.fn()}
        onStartFresh={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(res.hasText('Anda Masih di Konteks Pemeriksaan Ini')).toBe(true);
    expect(res.hasText('Skrining Demam Berdarah (DBD)')).toBe(true);
    expect(res.hasText('Chat AI Klinis')).toBe(true);
    expect(res.hasText('Lanjutkan dalam Konteks Ini')).toBe(true);
    expect(res.hasText('Akhiri Konteks & Mulai Baru')).toBe(true);
    expect(res.hasText('Tetap di Sini')).toBe(true);
  });

  it('renders nothing when open is false', () => {
    const res = render(
      <JourneyContextGuardModal
        open={false}
        journeyTitle="Skrining Demam Berdarah (DBD)"
        targetLabel="Chat AI Klinis"
        onContinueContext={vi.fn()}
        onStartFresh={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(res.html).toBe('');
  });
});
