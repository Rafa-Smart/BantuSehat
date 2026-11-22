import type { PatientConsent } from '../entities/patient-consent';

export interface IPatientConsentRepository {
  getStatus(): Promise<PatientConsent>;
  accept(noticeVersion: string): Promise<PatientConsent>;
  withdraw(): Promise<void>;
}
