import { describe, expect, it } from 'vitest';
import {
  buildMedicalProfileUpdatePayload,
  hasAnyMedicalProfileField,
  type MedicalProfileDraft,
} from '@/data/profile/medical-profile-payload';
import { loadParityCases } from './parity-fixtures';

describe('parity: profile_onboarding', () => {
  for (const c of loadParityCases('profile_onboarding')) {
    it(`${c.file}: ${c.description}`, () => {
      const draft = c.input.draft as MedicalProfileDraft;
      const result = hasAnyMedicalProfileField(draft)
        ? { action: 'update', payload: buildMedicalProfileUpdatePayload(draft, c.input.nik) }
        : { action: 'skip' };
      expect(result).toEqual(c.expected);
    });
  }
});
