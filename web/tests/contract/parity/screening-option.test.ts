import { describe, expect, it } from 'vitest';
import { mapScreeningOption } from '@/data/screening/screening-mappers';
import { loadParityCases } from './parity-fixtures';

describe('parity: screening_option (mapScreeningOption)', () => {
  for (const c of loadParityCases('screening_option')) {
    it(`${c.file}: ${c.description}`, () => {
      const opt = mapScreeningOption(c.input);
      expect({
        value: opt.value,
        label: opt.label,
        points: opt.points,
        handoff: opt.triggersHandoff ?? null,
      }).toEqual(c.expected);
    });
  }
});
