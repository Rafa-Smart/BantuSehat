import type { BpomMedicine } from '../entities/radar';
import type { IRadarRepository, MedicineSearchQuery } from '../repositories/radar-repository';

/** Katalog awal berisi lebih dari 100 obat umum, jadi dimuat utuh lewat jalur sendiri (sama dengan batas server). */
const CATALOG_LIMIT = 200;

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

  /** Katalog awal tanpa kata kunci: seluruh obat umum, opsional per golongan. */
  loadCatalog(drugClass?: MedicineSearchQuery['drugClass']): Promise<{ query: string; totalFound: number; items: BpomMedicine[] }> {
    return this.repository.searchMedicines({ query: '', limit: CATALOG_LIMIT, drugClass });
  }
}
