import { describe, expect, it } from 'vitest';
import { formatSimpusSoapSummary } from '@/domain/entities/handshake';
import { parseClinicalBundle } from '@/data/handshake/handshake-repository-impl';
import { loadParityCases } from './parity-fixtures';

describe('parity: simpus_summary (formatSimpusSoapSummary)', () => {
  for (const c of loadParityCases('simpus_summary')) {
    it(`${c.file}: ${c.description}`, () => {
      const text = formatSimpusSoapSummary(parseClinicalBundle(c.input));
      expect({ text }).toEqual(c.expected);
    });
  }
});
