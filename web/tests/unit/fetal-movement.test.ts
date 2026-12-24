import { describe, expect, it } from 'vitest';
import { evaluateFetalSession, formatClock, FETAL_WINDOW_SECONDS } from '@/domain/services/fetal-movement';

describe('evaluateFetalSession', () => {
  it('is reached when 10 kicks occur inside the window', () => {
    const r = evaluateFetalSession({ kickCount: 10, elapsedSeconds: 1800, stoppedByUser: false });
    expect(r.status).toBe('reached');
    expect(r.severity).toBe('normal');
    expect(r.finished).toBe(true);
  });

  it('stays in progress below 10 kicks before the window ends', () => {
    const r = evaluateFetalSession({ kickCount: 4, elapsedSeconds: 900, stoppedByUser: false });
    expect(r.status).toBe('in_progress');
    expect(r.finished).toBe(false);
  });

  it('asks for consultation when fewer than 10 kicks after 2 hours', () => {
    const r = evaluateFetalSession({ kickCount: 6, elapsedSeconds: FETAL_WINDOW_SECONDS, stoppedByUser: false });
    expect(r.status).toBe('window_elapsed');
    expect(r.severity).toBe('consult');
    expect(r.interpretation).toContain('Segera');
  });

  it('does not call an early stop normal or reassuring', () => {
    const r = evaluateFetalSession({ kickCount: 3, elapsedSeconds: 600, stoppedByUser: true });
    expect(r.status).toBe('stopped_early');
    expect(r.severity).toBe('monitor');
    expect(r.interpretation).toContain('belum bisa disimpulkan');
  });

  it('never claims the 2-hour limit when time was exceeded', () => {
    const r = evaluateFetalSession({ kickCount: 10, elapsedSeconds: 3000, stoppedByUser: false });
    expect(r.interpretation).toContain('masih di bawah batas 2 jam');
  });
});

describe('formatClock', () => {
  it('formats minutes and hours', () => {
    expect(formatClock(65)).toBe('01:05');
    expect(formatClock(3725)).toBe('1:02:05');
    expect(formatClock(-3)).toBe('00:00');
  });
});
