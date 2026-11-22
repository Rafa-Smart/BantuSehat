import type { GeocodedLocation } from '../entities/radar';
import type { IRadarRepository } from '../repositories/radar-repository';

export class GeocodeAddressUseCase {
  constructor(private readonly repository: IRadarRepository) {}

  async execute(query: string): Promise<GeocodedLocation> {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      throw new Error('Masukkan nama kota atau alamat minimal 2 karakter.');
    }

    return this.repository.geocodeAddress(trimmed);
  }
}
