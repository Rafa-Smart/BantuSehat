import { describe, expect, it, vi } from 'vitest';
import { FindNearbyFacilitiesUseCase } from '@/domain/usecases/find-nearby-facilities';
import { GeocodeAddressUseCase } from '@/domain/usecases/geocode-address';
import { loadParityCases } from './parity-fixtures';

describe('parity: radar_validation (find-nearby-facilities)', () => {
  for (const c of loadParityCases('radar_validation')) {
    it(`${c.file}: ${c.description}`, async () => {
      const repo = { getNearbyFacilities: vi.fn().mockResolvedValue({}), geocodeAddress: vi.fn() };
      const uc = new FindNearbyFacilitiesUseCase(repo as never);
      const i = c.input as { latitude: number; longitude: number; radius_km: number | null };
      const expected = c.expected as { ok?: boolean; radius_km?: number; error?: string };
      const run = uc.execute({
        latitude: i.latitude,
        longitude: i.longitude,
        radiusKm: i.radius_km ?? undefined,
      } as never);
      if (expected.error) {
        await expect(run).rejects.toThrow(expected.error);
        expect(repo.getNearbyFacilities).not.toHaveBeenCalled();
      } else {
        await run;
        expect(repo.getNearbyFacilities).toHaveBeenCalledWith(
          expect.objectContaining({ radiusKm: expected.radius_km }),
        );
      }
    });
  }
});

describe('parity: radar_geocode (geocode-address)', () => {
  for (const c of loadParityCases('radar_geocode')) {
    it(`${c.file}: ${c.description}`, async () => {
      const repo = { getNearbyFacilities: vi.fn(), geocodeAddress: vi.fn().mockResolvedValue({}) };
      const uc = new GeocodeAddressUseCase(repo as never);
      const { query } = c.input as { query: string };
      const expected = c.expected as { ok?: string; error?: string };
      const run = uc.execute(query);
      if (expected.error) {
        await expect(run).rejects.toThrow(expected.error);
        expect(repo.geocodeAddress).not.toHaveBeenCalled();
      } else {
        await run;
        expect(repo.geocodeAddress).toHaveBeenCalledWith(expected.ok);
      }
    });
  }
});
