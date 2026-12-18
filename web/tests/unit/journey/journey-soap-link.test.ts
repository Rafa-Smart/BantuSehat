import { describe, expect, it } from 'vitest';
import { attachSoapRecordToJourney, carryOverJourneyContext, createJourneyFromScreening } from '@/domain/entities/clinical-journey';
import { buildScreeningContextForChat } from '@/domain/entities/clinical-journey-views';

const now = new Date('2026-12-18T08:00:00Z');

function screeningJourney(recordId?: string) {
  const journey = createJourneyFromScreening({
    moduleId: 'dengue',
    moduleTitle: 'Skrining DBD',
    riskLevel: 'medium',
    score: 3,
    summaryHighlight: 'Demam 3 hari',
    handoffTriggers: [],
  }, now);
  return recordId ? attachSoapRecordToJourney(journey, recordId, now) : journey;
}

describe('journey SOAP link', () => {
  it('attaches the saved SOAP record id without changing the journey identity', () => {
    const base = screeningJourney();
    const linked = attachSoapRecordToJourney(base, 'rec-1', now);

    expect(linked.soapRecordId).toBe('rec-1');
    expect(linked.id).toBe(base.id);
    expect(linked.screening).toEqual(base.screening);
  });

  it('keeps the SOAP link when a new screening replaces the journey', () => {
    const previous = screeningJourney('rec-1');
    const next = createJourneyFromScreening({
      moduleId: 'hearing',
      moduleTitle: 'Pendengaran',
      riskLevel: 'low',
      score: 0,
      summaryHighlight: 'Normal',
      handoffTriggers: [],
    }, now);

    expect(carryOverJourneyContext(previous, next, now).soapRecordId).toBe('rec-1');
  });

  it('does not change the chat context shape', () => {
    const journey = screeningJourney('rec-1');
    expect(buildScreeningContextForChat(journey)?.moduleId).toBe('dengue');
  });
});
