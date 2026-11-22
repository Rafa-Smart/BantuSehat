import type { BpomMedicine } from '../entities/radar';
import type { IRadarRepository, MedicineSearchQuery } from '../repositories/radar-repository';

export class SearchBpomMedicinesUseCase {
  constructor(private readonly repository: IRadarRepository) {}

  async execute(
    query: MedicineSearchQuery,
  ): Promise<{ query: string; totalFound: number; items: BpomMedicine[] }> {
    const trimmed = query.query.trim();
    if (trimmed.length < 1) {
      throw new Error('Masukkan kata kunci pencarian obat minimal 1 karakter.');
    }

    const limit = query.limit ?? 10;
    if (limit < 1 || limit > 50) {
      throw new Error('Batas hasil pencarian harus berada antara 1 hingga 50.');
    }

    return this.repository.searchMedicines({
      ...query,
      query: trimmed,
      limit,
    });
  }
}
