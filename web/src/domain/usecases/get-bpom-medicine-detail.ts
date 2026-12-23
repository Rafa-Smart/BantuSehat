import type { BpomMedicine } from '../entities/radar';
import { isMedicineRef } from '../entities/radar';
import type { IRadarRepository } from '../repositories/radar-repository';

export class GetBpomMedicineDetailUseCase {
  constructor(private readonly repository: IRadarRepository) {}

  async execute(ref: string): Promise<BpomMedicine> {
    const trimmed = ref.trim();
    if (!isMedicineRef(trimmed)) {
      throw new Error('Tautan produk obat tidak valid.');
    }
    return this.repository.getMedicineDetail(trimmed);
  }
}
