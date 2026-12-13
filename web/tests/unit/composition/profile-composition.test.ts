import { describe, expect, it } from 'vitest';
import * as composition from '@/composition/profile';
import * as client from '@/data/profile/medical-profile-client';
import * as legacyPayload from '@/data/profile/medical-profile-payload';
import * as domainPayload from '@/domain/profile/medical-profile-payload';

const NAMES = ['getMedicalProfile', 'skipMedicalProfileOnboarding', 'suggestMedicalTerms', 'updateMedicalProfile'] as const;

describe('composition profil medis', () => {
  it('meneruskan klien profil medis yang sama persis', () => {
    for (const name of NAMES) expect(composition[name], name).toBe(client[name]);
  });

  it('tidak mengekspor nama lain', () => {
    expect(Object.keys(composition).sort()).toEqual([...NAMES].sort());
  });

  it('data/profile/medical-profile-payload me-re-export fungsi domain', () => {
    expect(legacyPayload.buildMedicalProfileUpdatePayload).toBe(domainPayload.buildMedicalProfileUpdatePayload);
    expect(legacyPayload.hasAnyMedicalProfileField).toBe(domainPayload.hasAnyMedicalProfileField);
  });
});
