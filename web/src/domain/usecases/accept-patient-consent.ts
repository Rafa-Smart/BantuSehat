import type { PatientConsent } from '../entities/patient-consent';
import type { IPatientConsentRepository } from '../repositories/patient-consent-repository';

export class AcceptPatientConsentUseCase {
  constructor(private readonly repository: IPatientConsentRepository) {}

  async execute(noticeVersion: string): Promise<PatientConsent> {
    return this.repository.accept(noticeVersion);
  }
}
