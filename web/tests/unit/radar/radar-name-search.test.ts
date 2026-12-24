import { describe, expect, it, vi } from 'vitest';
import { describeFacilitySource } from '@/domain/entities/radar';
import { RadarRepositoryImpl } from '@/data/radar/radar-repository-impl';

describe('describeFacilitySource', () => {
  it('menandai sumber resmi Kemenkes sebagai terverifikasi', () => {
    const s = describeFacilitySource('Terverifikasi Kemenkes; https://kemkes.go.id/x; diperiksa 2026-12-01');
    expect(s).toEqual({ verified: true, label: 'Terverifikasi Kemenkes' });
  });
  it('menandai OpenStreetMap sebagai data komunitas yang perlu diperiksa ulang', () => {
    const s = describeFacilitySource('OpenStreetMap (data komunitas; periksa ulang informasi penting)');
    expect(s.verified).toBe(false);
    expect(s.label).toBe('Data OpenStreetMap, periksa ulang');
  });
  it('sumber kosong dianggap belum terverifikasi', () => {
    expect(describeFacilitySource(null).verified).toBe(false);
  });
});

describe('RadarRepositoryImpl name search', () => {
  // Backend memantulkan koordinat & radius permintaan (dicek konsistensinya oleh mapper).
  const empty = { user_latitude: -6.9, user_longitude: 107.6, radius_km: 5, total_found: 0, facilities: [], recommended_medicines: [], data_warnings: [] };
  it('mengirim name_query yang sudah dirapikan', async () => {
    const fetchNearbyFacilities = vi.fn().mockResolvedValue(empty);
    const repo = new RadarRepositoryImpl({ fetchNearbyFacilities } as never);
    await repo.getNearbyFacilities({ latitude: -6.9, longitude: 107.6, nameQuery: '  hasan sadikin ' });
    expect(fetchNearbyFacilities.mock.calls[0]?.[0]?.name_query).toBe('hasan sadikin');
  });
  it('tidak mengirim name_query bila kosong', async () => {
    const fetchNearbyFacilities = vi.fn().mockResolvedValue(empty);
    const repo = new RadarRepositoryImpl({ fetchNearbyFacilities } as never);
    await repo.getNearbyFacilities({ latitude: -6.9, longitude: 107.6, nameQuery: '   ' });
    expect(fetchNearbyFacilities.mock.calls[0]?.[0]?.name_query).toBeUndefined();
  });
});
