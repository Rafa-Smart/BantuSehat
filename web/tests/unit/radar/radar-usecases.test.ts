import { describe, expect, it, vi } from 'vitest';
import { FindNearbyFacilitiesUseCase } from '@/domain/usecases/find-nearby-facilities';
import { SearchBpomMedicinesUseCase } from '@/domain/usecases/search-bpom-medicines';
import { GeocodeAddressUseCase } from '@/domain/usecases/geocode-address';
import type { IRadarRepository } from '@/domain/repositories/radar-repository';

describe('Radar & BPOM Medicines Use Cases', () => {
  const createMockRepo = (): IRadarRepository => ({
    getNearbyFacilities: vi.fn().mockResolvedValue({
      userLatitude: -6.175,
      userLongitude: 106.827,
      radiusKm: 5.0,
      totalFound: 1,
      facilities: [],
      emergencyFacility: null,
      recommendedMedicines: [],
      dataWarnings: [],
    }),
    geocodeAddress: vi.fn().mockResolvedValue({
      latitude: -6.175,
      longitude: 106.827,
      displayName: 'Monas, Jakarta Pusat',
    }),
    getMedicineDetail: vi.fn(),
    searchMedicines: vi.fn().mockResolvedValue({
      query: 'paracetamol',
      totalFound: 1,
      items: [],
    }),
  });

  describe('FindNearbyFacilitiesUseCase', () => {
    it('executes successfully and defaults radius to 5.0 km', async () => {
      const repo = createMockRepo();
      const useCase = new FindNearbyFacilitiesUseCase(repo);

      const res = await useCase.execute({
        latitude: -6.175,
        longitude: 106.827,
      });

      expect(repo.getNearbyFacilities).toHaveBeenCalledWith({
        latitude: -6.175,
        longitude: 106.827,
        radiusKm: 5.0,
      });
      expect(res.radiusKm).toBe(5.0);
    });

    it('rejects invalid latitude values', async () => {
      const repo = createMockRepo();
      const useCase = new FindNearbyFacilitiesUseCase(repo);

      await expect(
        useCase.execute({ latitude: -95, longitude: 106.827 }),
      ).rejects.toThrow('Lokasi tidak terbaca dengan benar (garis lintang harus -90 sampai 90). Coba izinkan GPS lagi atau ketik alamat.');

      await expect(
        useCase.execute({ latitude: 91, longitude: 106.827 }),
      ).rejects.toThrow('Lokasi tidak terbaca dengan benar (garis lintang harus -90 sampai 90). Coba izinkan GPS lagi atau ketik alamat.');

      await expect(
        useCase.execute({ latitude: Number.NaN, longitude: 106.827 }),
      ).rejects.toThrow('Lokasi tidak terbaca dengan benar (garis lintang harus -90 sampai 90). Coba izinkan GPS lagi atau ketik alamat.');
    });

    it('rejects invalid longitude values', async () => {
      const repo = createMockRepo();
      const useCase = new FindNearbyFacilitiesUseCase(repo);

      await expect(
        useCase.execute({ latitude: -6.175, longitude: -185 }),
      ).rejects.toThrow('Lokasi tidak terbaca dengan benar (garis bujur harus -180 sampai 180). Coba izinkan GPS lagi atau ketik alamat.');

      await expect(
        useCase.execute({ latitude: -6.175, longitude: 181 }),
      ).rejects.toThrow('Lokasi tidak terbaca dengan benar (garis bujur harus -180 sampai 180). Coba izinkan GPS lagi atau ketik alamat.');
    });

    it('rejects radius outside 0.5 - 50.0 km', async () => {
      const repo = createMockRepo();
      const useCase = new FindNearbyFacilitiesUseCase(repo);

      await expect(
        useCase.execute({ latitude: -6.175, longitude: 106.827, radiusKm: 0.2 }),
      ).rejects.toThrow('Jarak pencarian harus antara 0,5 sampai 50 km.');

      await expect(
        useCase.execute({ latitude: -6.175, longitude: 106.827, radiusKm: 60 }),
      ).rejects.toThrow('Jarak pencarian harus antara 0,5 sampai 50 km.');
    });
  });

  describe('SearchBpomMedicinesUseCase', () => {
    it('trims query and passes valid limit', async () => {
      const repo = createMockRepo();
      const useCase = new SearchBpomMedicinesUseCase(repo);

      await useCase.execute({
        query: '  amoxicillin  ',
        limit: 15,
        drugClass: 'Keras',
      });

      expect(repo.searchMedicines).toHaveBeenCalledWith({
        query: 'amoxicillin',
        limit: 15,
        drugClass: 'Keras',
      });
    });

    it('allows empty query to browse full medicine catalog', async () => {
      const repo = createMockRepo();
      const useCase = new SearchBpomMedicinesUseCase(repo);

      await useCase.execute({ query: '   ' });

      expect(repo.searchMedicines).toHaveBeenCalledWith({
        query: '',
        limit: 50,
      });
    });

    it('rejects limit out of bounds', async () => {
      const repo = createMockRepo();
      const useCase = new SearchBpomMedicinesUseCase(repo);

      await expect(useCase.execute({ query: 'panadol', limit: 0 })).rejects.toThrow(
        'Batas hasil pencarian harus berada antara 1 hingga 100.',
      );

      await expect(useCase.execute({ query: 'panadol', limit: 150 })).rejects.toThrow(
        'Batas hasil pencarian harus berada antara 1 hingga 100.',
      );
    });
  });

  describe('GeocodeAddressUseCase', () => {
    it('trims address and queries repository', async () => {
      const repo = createMockRepo();
      const useCase = new GeocodeAddressUseCase(repo);

      const res = await useCase.execute('  Bandung Kota  ');
      expect(repo.geocodeAddress).toHaveBeenCalledWith('Bandung Kota');
      expect(res.displayName).toBe('Monas, Jakarta Pusat');
    });

    it('rejects query shorter than 2 characters', async () => {
      const repo = createMockRepo();
      const useCase = new GeocodeAddressUseCase(repo);

      await expect(useCase.execute(' ')).rejects.toThrow(
        'Masukkan nama kota atau alamat minimal 2 karakter.',
      );
      await expect(useCase.execute('a')).rejects.toThrow(
        'Masukkan nama kota atau alamat minimal 2 karakter.',
      );
    });
  });
});
