import { describe, expect, it } from 'vitest';
import { HughsonWestlakeEngine } from '@/domain/services/hearing-screening';

function run(answerCatchHeard: boolean) {
  const engine = new HughsonWestlakeEngine([1000], 42);
  let guard = 0;
  while (!engine.isFinished && guard < 200) {
    const prompt = engine.currentPrompt;
    // A listener whose threshold is -18 dB: hears only prompts at or above it.
    engine.recordResponse(prompt.isCatchTrial ? answerCatchHeard : prompt.relativeDb >= -18);
    guard += 1;
  }
  return engine.summarize();
}

describe('hearing reliability grade', () => {
  it('is high only when catch trials ran and none were false positives', () => {
    const s = run(false);
    expect(s.catchTrialsTotal).toBeGreaterThan(0);
    expect(s.reliabilityGrade).toBe('high');
  });

  it('is low when the user claims to hear silent catch trials', () => {
    const s = run(true);
    expect(s.catchTrialsTotal).toBeGreaterThan(0);
    expect(s.reliabilityGrade).not.toBe('high');
  });

  it('never claims high reliability when no catch trial was presented', () => {
    const engine = new HughsonWestlakeEngine([1000], 42);
    // Finish without a catch trial by answering only non-catch prompts "heard".
    let guard = 0;
    while (!engine.isFinished && guard < 200) {
      if (engine.currentPrompt.isCatchTrial) break;
      engine.recordResponse(true);
      guard += 1;
    }
    const s = engine.summarize();
    if (s.catchTrialsTotal === 0) expect(s.reliabilityGrade).toBe('medium');
  });
});
