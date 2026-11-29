import { describe, expect, it } from 'vitest';
import {
  SUPPORTED_DIGITS,
  buildColorDigitChoices,
  buildExtendedColorSession,
  digitContains,
} from '@/domain/services/color-plate-generator';
import {
  JAEGER_LEVELS,
  JAEGER_PASSAGES,
  SLOAN_CONTRAST_LETTERS,
  buildContrastLetterChoices,
  buildJaegerChoices,
} from '@/domain/services/vision-suite';
import {
  RECALL_WORD_SETS,
  STROOP_COLORS,
  buildStroopTrials,
} from '@/domain/services/cognitive-screening';

describe('Deteksi Dini — Integrity & Orientation Regression Suite', () => {
  describe('Color Vision (12-Plate Multi-Axis)', () => {
    it('renders asymmetric digits upright in screen coordinates (-Y top, +Y bottom)', () => {
      // Top-right = (+0.34, -0.26), Top-left = (-0.34, -0.26)
      // Bottom-right = (+0.34, +0.26), Bottom-left = (-0.34, +0.26)
      // Top bar = (0, -0.52), Bottom bar = (0, +0.52)

      // Digit 2: top-right & bottom-left MUST be filled; top-left & bottom-right MUST be empty
      expect(digitContains(2, 0.34, -0.26)).toBe(true);
      expect(digitContains(2, -0.34, 0.26)).toBe(true);
      expect(digitContains(2, -0.34, -0.26)).toBe(false);
      expect(digitContains(2, 0.34, 0.26)).toBe(false);

      // Digit 5: top-left & bottom-right MUST be filled; top-right & bottom-left MUST be empty
      expect(digitContains(5, -0.34, -0.26)).toBe(true);
      expect(digitContains(5, 0.34, 0.26)).toBe(true);
      expect(digitContains(5, 0.34, -0.26)).toBe(false);
      expect(digitContains(5, -0.34, 0.26)).toBe(false);

      // Digit 4: top-left filled, bottom-left empty, bottom bar empty
      expect(digitContains(4, -0.34, -0.26)).toBe(true);
      expect(digitContains(4, -0.34, 0.26)).toBe(false);
      expect(digitContains(4, 0, 0.52)).toBe(false);

      // Digit 6: top-left & bottom-left & bottom-right filled; top-right empty
      expect(digitContains(6, -0.34, -0.26)).toBe(true);
      expect(digitContains(6, -0.34, 0.26)).toBe(true);
      expect(digitContains(6, 0.34, 0.26)).toBe(true);
      expect(digitContains(6, 0.34, -0.26)).toBe(false);

      // Digit 7: top bar filled, bottom bar empty
      expect(digitContains(7, 0, -0.52)).toBe(true);
      expect(digitContains(7, 0, 0.52)).toBe(false);

      // Digit 9: top-left & top-right & bottom-right filled; bottom-left empty
      expect(digitContains(9, -0.34, -0.26)).toBe(true);
      expect(digitContains(9, 0.34, -0.26)).toBe(true);
      expect(digitContains(9, 0.34, 0.26)).toBe(true);
      expect(digitContains(9, -0.34, 0.26)).toBe(false);
    });

    it('always includes the exact plate digit in 4 unique choices across all 12 plates', () => {
      for (const seed of [1, 42, 999, 123456]) {
        const session = buildExtendedColorSession(seed);
        expect(session).toHaveLength(12);
        session.forEach((plate, idx) => {
          expect(SUPPORTED_DIGITS).toContain(plate.digit);
          const choices = buildColorDigitChoices(plate.digit, seed + idx * 19);
          expect(choices).toHaveLength(4);
          expect(new Set(choices).size).toBe(4);
          expect(choices).toContain(plate.digit);
        });
      }
    });
  });

  describe('Vision Suite — Jaeger Near Vision & Pelli-Robson Contrast', () => {
    it('always includes the passage keyword in sentence and shuffled choices, and varies button position', () => {
      const answerPositions = new Set<number>();
      for (const eye of [0, 1]) {
        for (const level of JAEGER_LEVELS) {
          const passage = JAEGER_PASSAGES[level]!;
          expect(passage.sentence.toLowerCase()).toContain(passage.keyword.toLowerCase());
          const choices = buildJaegerChoices(passage, eye * 97 + level * 31);
          expect(choices).toHaveLength(4);
          expect(new Set(choices).size).toBe(4);
          expect(choices).toContain(passage.keyword);
          answerPositions.add(choices.indexOf(passage.keyword));
        }
      }
      // Must not always be at index 0
      expect(answerPositions.size).toBeGreaterThanOrEqual(3);
    });

    it('always includes the target Sloan letter in 6 unique Pelli-Robson choices', () => {
      for (const letter of SLOAN_CONTRAST_LETTERS) {
        const choices = buildContrastLetterChoices(letter, 777);
        expect(choices).toHaveLength(6);
        expect(new Set(choices).size).toBe(6);
        expect(choices).toContain(letter);
      }
    });
  });

  describe('Cognitive Screening — Recall Math Distractors & Stroop', () => {
    it('ensures every math distractor answer is mathematically valid, present in choices, and varies in position', () => {
      const positions = new Set<number>();
      for (const set of RECALL_WORD_SETS) {
        expect(set.targets).toHaveLength(5);
        expect(set.distractors).toHaveLength(5);
        for (const q of set.mathDistractors) {
          expect(q.choices).toHaveLength(3);
          expect(new Set(q.choices).size).toBe(3);
          expect(q.choices).toContain(q.answer);
          positions.add(q.choices.indexOf(q.answer));

          // Verify arithmetic in prompt
          const match = /^(\d+)\s*([+−-])\s*(\d+)\s*=\s*\?$/.exec(q.prompt);
          expect(match).not.toBeNull();
          const a = Number(match![1]);
          const op = match![2];
          const b = Number(match![3]);
          const expected = op === '+' ? a + b : a - b;
          expect(q.answer).toBe(expected);
        }
      }
      expect(positions.size).toBe(3);
    });

    it('ensures every Stroop trial references a valid STROOP_COLORS inkIndex', () => {
      const trials = buildStroopTrials(77, 8);
      expect(trials).toHaveLength(24);
      for (const t of trials) {
        expect(t.inkIndex).toBeGreaterThanOrEqual(0);
        expect(t.inkIndex).toBeLessThan(STROOP_COLORS.length);
      }
    });
  });
});
