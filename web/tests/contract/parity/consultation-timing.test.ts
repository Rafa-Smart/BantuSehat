import { describe, expect, it } from 'vitest';
import { formatCountdown, getAppointmentTimeState } from '@/data/community/community-api';
import { loadParityCases } from './parity-fixtures';

describe('parity: consultation_timing (getAppointmentTimeState)', () => {
  for (const c of loadParityCases('consultation_timing')) {
    it(`${c.file}: ${c.description}`, () => {
      const i = c.input as { starts_at: string | null; ends_at: string | null; now_ms: number };
      const t = getAppointmentTimeState(i.starts_at ?? undefined, i.ends_at ?? undefined, i.now_ms);
      expect({
        state: t.state,
        ms_until_open: t.msUntilOpen,
        ms_until_end: t.msUntilEnd,
      }).toEqual(c.expected);
    });
  }
});

describe('parity: consultation_countdown (formatCountdown)', () => {
  for (const c of loadParityCases('consultation_countdown')) {
    it(`${c.file}: ${c.description}`, () => {
      expect({ text: formatCountdown((c.input as { ms: number }).ms) }).toEqual(c.expected);
    });
  }
});
