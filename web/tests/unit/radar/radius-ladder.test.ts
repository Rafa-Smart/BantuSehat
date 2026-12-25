import { describe, expect, it, vi } from 'vitest';
import { radiusLadderFrom, RADAR_RADIUS_OPTIONS } from '@/domain/radar/radius-ladder';
import { FindNearbyFacilitiesUseCase } from '@/domain/usecases/find-nearby-facilities';
import type { RadarFacility, RadarNearbyResult } from '@/domain/entities/radar';

const result = (radiusKm: number, count: number): RadarNearbyResult => ({
  userLatitude: -6.8,
  userLongitude: 107.0,
  radiusKm,
  totalFound: count,
  facilities: Array.from({ length: count }, () => ({}) as RadarFacility),
  recommendedMedicines: [],
  dataWarnings: [],
});

describe('radius ladder', () => {
  it('menawarkan 1, 3, 5 km dan seterusnya', () => {
    expect(RADAR_RADIUS_OPTIONS.slice(0, 3)).toEqual([1, 3, 5]);
  });

  it('mulai dari pilihan pengguna lalu naik', () => {
    expect(radiusLadderFrom(3)).toEqual([3, 5, 10, 25, 50]);
    expect(radiusLadderFrom(50)).toEqual([50]);
  });
});

describe('executeNearestFirst', () => {
  const query = { latitude: -6.8, longitude: 107.0, radiusKm: 1 };

  it('berhenti di radius pertama yang punya hasil', async () => {
    const getNearbyFacilities = vi.fn()
      .mockResolvedValueOnce(result(1, 0))
      .mockResolvedValueOnce(result(3, 2));
    const useCase = new FindNearbyFacilitiesUseCase({ getNearbyFacilities } as never);

    const res = await useCase.executeNearestFirst(query);

    expect(res.radiusKm).toBe(3);
    expect(getNearbyFacilities.mock.calls.map(([q]) => q.radiusKm)).toEqual([1, 3]);
  });

  it('tidak memperluas bila radius awal sudah ada hasil', async () => {
    const getNearbyFacilities = vi.fn().mockResolvedValue(result(1, 1));
    const useCase = new FindNearbyFacilitiesUseCase({ getNearbyFacilities } as never);

    await useCase.executeNearestFirst(query);

    expect(getNearbyFacilities).toHaveBeenCalledTimes(1);
  });

  it('mengembalikan hasil kosong terakhir bila sampai 50 km tetap kosong', async () => {
    const getNearbyFacilities = vi.fn().mockImplementation(async (q) => result(q.radiusKm, 0));
    const useCase = new FindNearbyFacilitiesUseCase({ getNearbyFacilities } as never);

    const res = await useCase.executeNearestFirst(query);

    expect(res.radiusKm).toBe(50);
    expect(getNearbyFacilities).toHaveBeenCalledTimes(6);
  });
});
