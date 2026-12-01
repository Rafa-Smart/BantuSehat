import type { BpomMedicine } from '../entities/radar';
import type { IRadarRepository, MedicineSearchQuery } from '../repositories/radar-repository';

export class SearchBpomMedicinesUseCase {
  constructor(private readonly repository: IRadarRepository) {}

  async execute(
    query: MedicineSearchQuery,
  ): Promise<{ query: string; totalFound: number; items: BpomMedicine[] }> {
    const trimmed = query.query.trim();
    const limit = query.limit ?? 50;
    if (limit < 1 || limit > 100) {
      throw new Error('Batas hasil pencarian harus berada antara 1 hingga 100.');
    }

    return this.repository.searchMedicines({
      ...query,
      query: trimmed,
      limit,
    });
  }
}
