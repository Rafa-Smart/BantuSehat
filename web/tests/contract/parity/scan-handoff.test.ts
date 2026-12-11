import { describe, expect, it } from 'vitest';
import { loadParityCases } from './parity-fixtures';
import { buildHandoffFromFixture } from './scan-handoff-helpers';

describe('paritas rujukan scan ke chat', () => {
  for (const c of loadParityCases('scan_handoff')) {
    it(`${c.file}: ${c.description}`, () => {
      const handoff = buildHandoffFromFixture(c.input);
      expect({ prompt: handoff.prompt, referral_source: handoff.referralSource }).toEqual(c.expected);
    });
  }
});
