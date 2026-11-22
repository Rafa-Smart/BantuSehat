import type { PatientConsent } from '../entities/patient-consent';
import type { IPatientConsentRepository } from '../repositories/patient-consent-repository';

export class GetPatientConsentUseCase {
  constructor(private readonly repository: IPatientConsentRepository) {}

  async execute(): Promise<PatientConsent> {
    return this.repository.getStatus();
  }
}
