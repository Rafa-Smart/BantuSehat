import { describe, expect, it } from 'vitest';
import { formatSoapFullText, type SoapRecord } from '@/domain/entities/soap';
import { loadParityCases } from './parity-fixtures';

describe('parity: soap_full_text', () => {
  for (const c of loadParityCases('soap_full_text')) {
    it(`${c.file}: ${c.description}`, () => {
      const previous = process.env.TZ;
      process.env.TZ = c.input.timezone;
      try {
        expect(formatSoapFullText(c.input.record as SoapRecord)).toBe(c.expected);
      } finally {
        process.env.TZ = previous;
      }
    });
  }
});
