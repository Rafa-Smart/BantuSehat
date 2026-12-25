import { describe, expect, it } from 'vitest';
import { splitBookableStarts, SLOT_MIN_LEAD_MS } from '@/domain/community/slot-lead';

const NOW = new Date(2026, 11, 25, 14, 0).getTime();
const at = (offsetMs: number) => new Date(NOW + offsetMs);

describe('splitBookableStarts', () => {
  it('membuang jam yang sudah lewat dan kurang dari 5 menit lagi', () => {
    const { valid, skipped } = splitBookableStarts(
      [at(-3_600_000), at(SLOT_MIN_LEAD_MS - 1), at(SLOT_MIN_LEAD_MS), at(3_600_000)],
      NOW,
    );
    expect(skipped).toBe(2);
    expect(valid).toEqual([at(SLOT_MIN_LEAD_MS), at(3_600_000)]);
  });

  it('tidak membuang apa pun bila semua cukup jauh', () => {
    expect(splitBookableStarts([at(10 * 60_000)], NOW)).toEqual({ valid: [at(10 * 60_000)], skipped: 0 });
  });
});
