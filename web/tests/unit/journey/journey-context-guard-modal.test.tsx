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

  it('prompts guard when leaving any active clinical session tab to another tab', () => {
    expect(shouldPromptJourneyContextGuard('/app/skrining', '/app/chat', activeJourney)).toBe(true);
    expect(shouldPromptJourneyContextGuard('/app/skrining', '/app/scan', activeJourney)).toBe(true);
    expect(shouldPromptJourneyContextGuard('/app/skrining', '/app/pindai', activeJourney)).toBe(true);
    expect(shouldPromptJourneyContextGuard('/app/skrining', '/app/skrining', activeJourney)).toBe(false);
    expect(shouldPromptJourneyContextGuard('/app/chat', '/app/scan', activeJourney)).toBe(true);
    expect(shouldPromptJourneyContextGuard('/app/chat', '/app', activeJourney)).toBe(true);
    expect(shouldPromptJourneyContextGuard('/app/skrining', '/app/chat', null)).toBe(false);
  });

  it('renders JourneyContextGuardModal with context title, destination label, and Save-to-SOAP action', () => {
    const res = render(
      <JourneyContextGuardModal
        open={true}
        journeyTitle="Skrining Demam Berdarah (DBD)"
        riskLevel="medium"
        targetLabel="Chat AI Klinis"
        onSaveToSoapAndExit={vi.fn()}
        onContinueContext={vi.fn()}
        onStartFresh={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(res.hasText('Keluar Sesi atau Simpan ke Catatan SOAP?')).toBe(true);
    expect(res.hasText('Skrining Demam Berdarah (DBD)')).toBe(true);
    expect(res.hasText('Chat AI Klinis')).toBe(true);
    expect(res.hasText('Simpan ke Catatan SOAP')).toBe(true);
    expect(res.hasText('Lanjutkan dalam Konteks Ini')).toBe(true);
    expect(res.hasText('Keluar Sesi Tanpa Simpan ke SOAP')).toBe(true);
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
