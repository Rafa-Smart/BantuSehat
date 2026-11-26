import type { IScreeningRepository } from '../repositories/screening-repository';

export class DeleteScreeningRecordUseCase {
  constructor(private readonly repository: IScreeningRepository) {}

  async execute(recordId: string): Promise<boolean> {
    if (!recordId || !recordId.trim()) {
      throw new Error('ID rekam riwayat skrining tidak valid.');
    }
    return this.repository.deleteRecord(recordId.trim());
  }
}
