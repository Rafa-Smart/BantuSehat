import { describe, expect, it } from 'vitest';
import { createJourneyFromScreening } from '@/domain/entities/clinical-journey';
import { buildScreeningContextForChat, extractScreeningFactsForChat } from '@/domain/entities/clinical-journey-views';

describe('extractScreeningFactsForChat', () => {
  it('extracts knownDurationDays from string option values and numeric inputs', () => {
    const res1 = extractScreeningFactsForChat(
      { fever_duration: 'lt_2_days', high_fever: 'yes' },
      { fever_duration: 'Sudah berapa hari demam?', high_fever: 'Apakah demam tinggi?' },
    );
    expect(res1.knownDurationDays).toBe(1);
    expect(res1.answeredFacts).toEqual([
      {
        questionId: 'fever_duration',
        label: 'Sudah berapa hari demam?',
        answerSummary: 'lt_2_days',
      },
      {
        questionId: 'high_fever',
        label: 'Apakah demam tinggi?',
        answerSummary: 'yes',
      },
    ]);

    const res2 = extractScreeningFactsForChat({ duration_days: 5 });
    expect(res2.knownDurationDays).toBe(5);
  });

  it('extracts knownDurationDays from Indonesian duration labels', () => {
    expect(
      extractScreeningFactsForChat({ onset: 'Kurang dari 2 hari' }).knownDurationDays,
    ).toBe(1);
    expect(
      extractScreeningFactsForChat({ durasi: '3-6 hari' }).knownDurationDays,
    ).toBe(4);
    expect(
      extractScreeningFactsForChat({ lama_sakit: '>= 1 minggu' }).knownDurationDays,
    ).toBe(7);
  });

  it('builds structured screeningContext from ClinicalJourney when screening exists', () => {
    const journey = createJourneyFromScreening({
      recordId: 'rec-1',
      moduleId: 'dengue',
      moduleTitle: 'Skrining Demam Berdarah (DBD)',
      riskLevel: 'medium',
      score: 4,
      summaryHighlight: 'Demam 2 hari tanpa tanda syok',
      handoffTriggers: ['lab'],
      redFlags: ['Pantau bintik merah'],
      triggeredRules: ['Demam < 2 hari'],
      knownDurationDays: 1,
      answeredFacts: [
        {
          questionId: 'fever_duration',
          label: 'Sudah berapa hari demam?',
          answerSummary: 'Kurang dari 2 hari',
        },
      ],
    });

    const ctx = buildScreeningContextForChat(journey);
    expect(ctx).toBeDefined();
    expect(ctx?.moduleId).toBe('dengue');
    expect(ctx?.knownDurationDays).toBe(1);
    expect(ctx?.recommendedScanTab).toBe('lab');
    expect(ctx?.answeredFacts).toHaveLength(1);
  });
});
