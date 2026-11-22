import type { RadarNearbyResult } from '../entities/radar';
import type { IRadarRepository, NearbyFacilitiesQuery } from '../repositories/radar-repository';

export class FindNearbyFacilitiesUseCase {
  constructor(private readonly repository: IRadarRepository) {}

  async execute(query: NearbyFacilitiesQuery): Promise<RadarNearbyResult> {
    if (
      typeof query.latitude !== 'number' ||
      Number.isNaN(query.latitude) ||
      query.latitude < -90 ||
      query.latitude > 90
    ) {
      throw new Error('Koordinat latitude tidak valid (-90 hingga 90).');
    }

    if (
      typeof query.longitude !== 'number' ||
      Number.isNaN(query.longitude) ||
      query.longitude < -180 ||
      query.longitude > 180
    ) {
      throw new Error('Koordinat longitude tidak valid (-180 hingga 180).');
    }

    const radius = query.radiusKm ?? 5.0;
    if (typeof radius !== 'number' || Number.isNaN(radius) || radius < 0.5 || radius > 50.0) {
      throw new Error('Radius pencarian harus berada antara 0.5 hingga 50.0 km.');
    }

    return this.repository.getNearbyFacilities({
      ...query,
      radiusKm: radius,
    });
  }
}
