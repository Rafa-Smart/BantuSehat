import { radiusLadderFrom } from '../radar/radius-ladder';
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
      throw new Error('Lokasi tidak terbaca dengan benar (garis lintang harus -90 sampai 90). Coba izinkan GPS lagi atau ketik alamat.');
    }

    if (
      typeof query.longitude !== 'number' ||
      Number.isNaN(query.longitude) ||
      query.longitude < -180 ||
      query.longitude > 180
    ) {
      throw new Error('Lokasi tidak terbaca dengan benar (garis bujur harus -180 sampai 180). Coba izinkan GPS lagi atau ketik alamat.');
    }

    const radius = query.radiusKm ?? 5.0;
    if (typeof radius !== 'number' || Number.isNaN(radius) || radius < 0.5 || radius > 50.0) {
      throw new Error('Jarak pencarian harus antara 0,5 sampai 50 km.');
    }

    return this.repository.getNearbyFacilities({
      ...query,
      radiusKm: radius,
    });
  }

  /**
   * Cari dari radius terkecil dulu; bila belum ada fasilitas, coba radius berikutnya.
   * Hasil memuat radius yang akhirnya dipakai (`radiusKm`).
   */
  async executeNearestFirst(query: NearbyFacilitiesQuery): Promise<RadarNearbyResult> {
    const ladder = radiusLadderFrom(query.radiusKm ?? 5.0);
    let result = await this.execute({ ...query, radiusKm: ladder[0] });
    for (const radiusKm of ladder.slice(1)) {
      if (result.facilities.length > 0) break;
      result = await this.execute({ ...query, radiusKm });
    }
    return result;
  }
}
