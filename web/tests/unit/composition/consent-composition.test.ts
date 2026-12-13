import { describe, expect, it } from 'vitest';
import * as composition from '@/composition/consent';
import * as repository from '@/data/patient-consent/patient-consent-repository-impl';

describe('composition persetujuan pasien', () => {
  it('meneruskan kelas repositori dan fallback yang sama persis (kelas, bukan instance)', () => {
    expect(composition.PatientConsentRepositoryImpl).toBe(repository.PatientConsentRepositoryImpl);
    expect(composition.FALLBACK_PATIENT_CONSENT).toBe(repository.FALLBACK_PATIENT_CONSENT);
  });

  it('tidak mengekspor nama lain', () => {
    expect(Object.keys(composition).sort()).toEqual(['FALLBACK_PATIENT_CONSENT', 'PatientConsentRepositoryImpl']);
  });
});
