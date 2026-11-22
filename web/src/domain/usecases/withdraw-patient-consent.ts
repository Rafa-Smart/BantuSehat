import type { IPatientConsentRepository } from '../repositories/patient-consent-repository';

export class WithdrawPatientConsentUseCase {
  constructor(private readonly repository: IPatientConsentRepository) {}

  async execute(): Promise<void> {
    return this.repository.withdraw();
  }
}
