import { describe, expect, it } from 'vitest';
import {
  parseRadarNearbyResponse,
  parseGeocodeResponse,
  parseMedicineSearchResponse,
} from '@/data/radar/radar-mappers';

describe('Radar & BPOM Medicine Mappers', () => {
  describe('parseRadarNearbyResponse', () => {
    it('parses complete backend response with facilities and emergency room', () => {
      const raw = {
        user_latitude: -6.175,
        user_longitude: 106.827,
        radius_km: 5.0,
        total_found: 2,
        facilities: [
          {
            id: 'faskes-1',
            name: 'RSUD Tarakan',
            type: 'hospital',
            address: 'Jl. Kyai Caringin No.7',
            city: 'Jakarta Pusat',
            latitude: -6.172,
            longitude: 106.81,
            distance_km: 1.2,
            is_24_hours: true,
            has_emergency_room: true,
            phone_number: '021-3842959',
            estimated_duration_mins: 8,
            google_maps_url: 'https://maps.google.com/?q=-6.172,106.81',
            emergency_phone_url: 'tel:0213842959',
            source: 'openstreetmap',
          },
        ],
        emergency_facility: {
          id: 'faskes-1',
          name: 'RSUD Tarakan',
          type: 'hospital',
          address: 'Jl. Kyai Caringin No.7',
          city: 'Jakarta Pusat',
          latitude: -6.172,
          longitude: 106.81,
          distance_km: 1.2,
          is_24_hours: true,
          has_emergency_room: true,
          phone_number: '021-3842959',
          estimated_duration_mins: 8,
          google_maps_url: 'https://maps.google.com/?q=-6.172,106.81',
          emergency_phone_url: 'tel:0213842959',
          source: 'openstreetmap',
        },
        recommended_medicines: [
          {
            generic_name: 'Paracetamol',
            brand_names: ['Panadol', 'Sanmol'],
            drug_class: 'Bebas',
            can_purchase_online: true,
            is_prescription_required: false,
            regulatory_notice: 'Dapat dibeli tanpa resep dokter.',
            k24klik_url: 'https://k24klik.com/p/paracetamol',
            goapotik_url: 'https://goapotik.com/p/paracetamol',
            bpom_registration_number: 'DBL8804505804A1',
            source_url: 'https://pionas.pom.go.id',
            verified_at: '2026-01-10',
            registration_expires_at: '2029-01-10',
          },
        ],
        data_warnings: ['Beberapa puskesmas mungkin belum memperbarui jadwal buka.'],
      };

      const result = parseRadarNearbyResponse(raw);
      expect(result.userLatitude).toBe(-6.175);
      expect(result.userLongitude).toBe(106.827);
      expect(result.radiusKm).toBe(5.0);
      expect(result.totalFound).toBe(2);
      expect(result.facilities).toHaveLength(1);
      expect(result.facilities[0]?.name).toBe('RSUD Tarakan');
      expect(result.facilities[0]?.hasEmergency).toBe(true);
      expect(result.emergencyFacility?.id).toBe('faskes-1');
      expect(result.recommendedMedicines).toHaveLength(1);
      expect(result.recommendedMedicines[0]?.genericName).toBe('Paracetamol');
      expect(result.recommendedMedicines[0]?.drugClass).toBe('bebas');
      expect(result.dataWarnings[0]).toContain('jadwal buka');
    });

    it('falls back safely when fields are missing or unexpected types', () => {
      const raw = {
        facilities: [
          {
            id: 123,
            name: null,
            latitude: 'invalid',
          },
        ],
      };

      const result = parseRadarNearbyResponse(raw);
      expect(result.userLatitude).toBe(0);
      expect(result.userLongitude).toBe(0);
      expect(result.radiusKm).toBe(5.0);
      expect(result.totalFound).toBe(1);
      expect(result.facilities[0]?.id).toBe('123');
      expect(result.facilities[0]?.name).toBe('Fasilitas Kesehatan');
      expect(result.facilities[0]?.latitude).toBe(0);
      expect(result.emergencyFacility).toBeNull();
      expect(result.recommendedMedicines).toEqual([]);
      expect(result.dataWarnings).toEqual([]);
    });

    it('throws when payload is not an object', () => {
      expect(() => parseRadarNearbyResponse(null)).toThrow(
        'Format data fasilitas terdekat dari server tidak valid.',
      );
      expect(() => parseRadarNearbyResponse('invalid string')).toThrow(
        'Format data fasilitas terdekat dari server tidak valid.',
      );
    });
  });

  describe('parseGeocodeResponse', () => {
    it('parses valid coordinates and display name', () => {
      const raw = {
        latitude: -6.917464,
        longitude: 107.619123,
        display_name: 'Kota Bandung, Jawa Barat',
      };

      const result = parseGeocodeResponse(raw);
      expect(result.latitude).toBe(-6.917464);
      expect(result.longitude).toBe(107.619123);
      expect(result.displayName).toBe('Kota Bandung, Jawa Barat');
    });

    it('throws when latitude or longitude is missing', () => {
      expect(() => parseGeocodeResponse({ display_name: 'Jakarta' })).toThrow(
        'Data geocoding tidak memiliki koordinat latitude/longitude valid.',
      );
      expect(() => parseGeocodeResponse(null)).toThrow(
        'Format data geocoding dari server tidak valid.',
      );
    });
  });

  describe('parseMedicineSearchResponse', () => {
    it('parses BPOM medicine directory items with full fields', () => {
      const raw = {
        query: 'amoxicillin',
        total_found: 1,
        items: [
          {
            id: 42,
            generic_name: 'Amoxicillin Trihydrate',
            brand_names: ['Amoxsan', 'Kalmoxillin'],
            drug_class: 'Obat Keras',
            indication: 'Infeksi saluran pernapasan, kulit, dan jaringan lunak.',
            standard_dosage: 'Dewasa: 250-500 mg tiap 8 jam.',
            warnings: 'Hati-hati riwayat alergi penisilin.',
            can_purchase_online: false,
            online_search_query: 'Amoxicillin 500mg',
            is_prescription_required: true,
            bpom_registration_number: 'GKL9804512301A1',
            source_url: 'https://pionas.pom.go.id/obat/amoxicillin',
            verified_at: '2026-02-01',
            registration_expires_at: '2029-02-01',
          },
        ],
      };

      const result = parseMedicineSearchResponse(raw);
      expect(result.query).toBe('amoxicillin');
      expect(result.totalFound).toBe(1);
      expect(result.items).toHaveLength(1);
      expect(result.items[0]?.genericName).toBe('Amoxicillin Trihydrate');
      expect(result.items[0]?.drugClass).toBe('keras');
      expect(result.items[0]?.isPrescriptionRequired).toBe(true);
      expect(result.items[0]?.bpomRegistrationNumber).toBe('GKL9804512301A1');
    });

    it('throws when medicine payload is invalid', () => {
      expect(() => parseMedicineSearchResponse(null)).toThrow(
        'Format data direktori obat dari server tidak valid.',
      );
    });
  });
});
