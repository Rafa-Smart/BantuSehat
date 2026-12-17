import { describe, expect, it } from 'vitest';
import {
  carryOverJourneyContext,
  createJourneyFromScreening,
  JOURNEY_TTL_MS,
  type ClinicalJourney,
} from '@/domain/entities/clinical-journey';

const NOW = new Date('2026-12-17T09:00:00.000Z');

const screeningInput = {
  moduleId: 'vision',
  moduleTitle: 'Skrining Mata',
  riskLevel: 'low' as const,
  score: 0,
  summaryHighlight: 'Tidak ada tanda bahaya.',
  handoffTriggers: [],
};

function activeJourney(overrides: Partial<ClinicalJourney> = {}): ClinicalJourney {
  return {
    ...createJourneyFromScreening(screeningInput, NOW),
    scans: [{ tab: 'lab', recordIds: ['lab-1'], highlight: 'Hb normal', completedAt: NOW.toISOString() }],
    chatConsultationId: 'chat-1',
    ...overrides,
  };
}

describe('carryOverJourneyContext', () => {
  it('keeps scans and chat link from the active journey when a new screening replaces it', () => {
    const previous = activeJourney();
    const next = createJourneyFromScreening(screeningInput, NOW);

    const merged = carryOverJourneyContext(previous, next, NOW);

    expect(merged.id).toBe(previous.id);
    expect(merged.scans).toEqual(previous.scans);
    expect(merged.chatConsultationId).toBe('chat-1');
    expect(merged.screening).toEqual(next.screening);
  });

  it('returns the new journey unchanged when there is no previous journey', () => {
    const next = createJourneyFromScreening(screeningInput, NOW);
    expect(carryOverJourneyContext(null, next, NOW)).toBe(next);
  });

  it('does not carry an expired journey', () => {
    const previous = activeJourney();
    const later = new Date(NOW.getTime() + JOURNEY_TTL_MS + 1000);
    const next = createJourneyFromScreening(screeningInput, later);

    const merged = carryOverJourneyContext(previous, next, later);

    expect(merged.scans).toEqual([]);
    expect(merged.chatConsultationId).toBeUndefined();
  });
});
