import { describe, expect, it, vi } from 'vitest';
import { RadarRepositoryImpl } from '@/data/radar/radar-repository-impl';
import type { RadarClient } from '@/data/radar/radar-client';

describe('Radar & BPOM Medicine Contract Tests', () => {
  it('calls client.fetchNearbyFacilities and returns parsed RadarNearbyResult', async () => {
    const mockClient: RadarClient = {
      fetchNearbyFacilities: vi.fn().mockResolvedValue({
        user_latitude: -6.175,
        user_longitude: 106.827,
        radius_km: 5.0,
        total_found: 1,
        facilities: [
          {
            id: 'faskes-101',
            name: 'Puskesmas Gambir',
            type: 'puskesmas',
            address: 'Jl. Medan Merdeka Barat',
            city: 'Jakarta Pusat',
            latitude: -6.174,
            longitude: 106.822,
            distance_km: 0.6,
            is_24_hours: false,
            has_emergency_room: false,
            phone_number: '021-3841122',
            google_maps_url: 'https://maps.google.com/?q=-6.174,106.822',
            emergency_phone_url: null,
            source: 'openstreetmap',
          },
        ],
        emergency_facility: null,
        recommended_medicines: [],
        data_warnings: [],
      }),
      fetchGeocode: vi.fn(),
      fetchMedicineDetail: vi.fn(),
      fetchMedicineSearch: vi.fn(),
    };

    const repo = new RadarRepositoryImpl(mockClient);
    const result = await repo.getNearbyFacilities({
      latitude: -6.175,
      longitude: 106.827,
      radiusKm: 5.0,
      facilityType: 'puskesmas',
    });

    expect(mockClient.fetchNearbyFacilities).toHaveBeenCalledWith({
      latitude: -6.175,
      longitude: 106.827,
      radius_km: 5.0,
      facility_type: 'puskesmas',
      medicine_keywords: undefined,
      only_open_24h: false,
      only_emergency: false,
    });
    expect(result.facilities).toHaveLength(1);
    expect(result.facilities[0]?.name).toBe('Puskesmas Gambir');
    expect(result.facilities[0]?.distanceKm).toBe(0.6);
  });

  it('calls client.fetchGeocode and returns parsed GeocodedLocation', async () => {
    const mockClient: RadarClient = {
      fetchNearbyFacilities: vi.fn(),
      fetchGeocode: vi.fn().mockResolvedValue({
        latitude: -7.257472,
        longitude: 112.75209,
        display_name: 'Kota Surabaya, Jawa Timur',
      }),
      fetchMedicineDetail: vi.fn(),
      fetchMedicineSearch: vi.fn(),
    };

    const repo = new RadarRepositoryImpl(mockClient);
    const result = await repo.geocodeAddress('Surabaya');

    expect(mockClient.fetchGeocode).toHaveBeenCalledWith('Surabaya');
    expect(result.latitude).toBe(-7.257472);
    expect(result.longitude).toBe(112.75209);
    expect(result.displayName).toBe('Kota Surabaya, Jawa Timur');
  });

  it('calls client.fetchMedicineSearch and returns parsed BpomMedicine list', async () => {
    const mockClient: RadarClient = {
      fetchNearbyFacilities: vi.fn(),
      fetchGeocode: vi.fn(),
      fetchMedicineDetail: vi.fn(),
      fetchMedicineSearch: vi.fn().mockResolvedValue({
        query: 'ibuprofen',
        total_found: 1,
        items: [
          {
            id: 88,
            generic_name: 'Ibuprofen',
            brand_names: ['Proris', 'Bufect'],
            drug_class: 'Obat Bebas Terbatas',
            indication: 'Meredakan demam dan nyeri ringan hingga sedang.',
            standard_dosage: 'Dewasa: 200-400 mg tiap 4-6 jam sesudah makan.',
            warnings: 'Konsumsi bersama atau sesudah makan.',
            can_purchase_online: true,
            online_search_query: 'Ibuprofen 400mg',
            is_prescription_required: false,
            bpom_registration_number: 'DTL9804512301A1',
            // Provenance seperti yang dikirim backend: halaman Cek BPOM, diverifikasi < 90 hari.
            source_url: 'https://cekbpom.pom.go.id/produk/EREG10013212300001/1/detail',
            verified_at: new Date(Date.now() - 86_400_000).toISOString(),
            registration_expires_at: '2099-01-01',
          },
        ],
      }),
    };

    const repo = new RadarRepositoryImpl(mockClient);
    const result = await repo.searchMedicines({
      query: 'ibuprofen',
      limit: 10,
      drugClass: 'Bebas Terbatas',
    });

    expect(mockClient.fetchMedicineSearch).toHaveBeenCalledWith('ibuprofen', 10, 'Bebas Terbatas');
    expect(result.totalFound).toBe(1);
    expect(result.items[0]?.genericName).toBe('Ibuprofen');
    expect(result.items[0]?.drugClass).toBe('bebasTerbatas');
    expect(result.items[0]?.bpomRegistrationNumber).toBe('DTL9804512301A1');
  });
});
