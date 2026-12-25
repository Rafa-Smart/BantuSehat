import { describe, expect, it } from 'vitest';
import { parseGeocodeResponse, parseMedicineSearchResponse } from '@/data/radar/radar-mappers';
import {
  HIDDEN_FACILITIES_WARNING, RADAR_INCONSISTENT_RESPONSE, REMOVED_EMERGENCY_WARNING, parseRadarNearbyResponse,
} from '@/data/radar/radar-nearby-mapper';

describe('Radar & BPOM Medicine Mappers', () => {
  describe('parseRadarNearbyResponse', () => {
    const request = { latitude: -6.175, longitude: 106.827, radiusKm: 5 };
    const facility = {
      id: 'faskes-1', name: ' RSUD Tarakan ', type: 'hospital', address: 'Jl. Kyai Caringin No.7', city: 'Jakarta Pusat',
      latitude: -6.172, longitude: 106.81, distance_km: 1.2, is_24_hours: true, has_emergency_room: true,
      phone_number: '021-3842959', estimated_duration_mins: 8, google_maps_url: 'javascript:alert(1)',
      emergency_phone_url: 'tel:0213842959', source: 'Terverifikasi Kemenkes; https://kemkes.go.id/x; diperiksa 2026-12-01',
    };
    const envelope = (extra: Record<string, unknown>) => ({
      user_latitude: -6.175, user_longitude: 106.827, radius_km: 5, total_found: 1,
      facilities: [facility], recommended_medicines: [], data_warnings: ['Jadwal puskesmas bisa berubah.'], ...extra,
    });

    it('memetakan fasilitas sah; rute dibangun dari koordinat, bukan URL server', () => {
      const result = parseRadarNearbyResponse(envelope({ emergency_facility: facility }), request);
      expect(result.facilities[0]?.name).toBe('RSUD Tarakan');
      expect(result.facilities[0]?.googleMapsUrl).toBe('https://www.google.com/maps/dir/?api=1&destination=-6.172%2C106.81');
      expect(result.facilities[0]?.emergencyPhoneUrl).toBeNull();
      expect(result.emergencyFacility?.id).toBe('faskes-1');
      expect(result.dataWarnings).toEqual(['Jadwal puskesmas bisa berubah.']);
    });

    it('menyembunyikan fasilitas tanpa koordinat sah alih-alih mengisi 0,0', () => {
      const broken = { id: 123, name: null, latitude: 'invalid' };
      const result = parseRadarNearbyResponse(envelope({ total_found: 2, facilities: [facility, broken] }), request);
      expect(result.facilities).toHaveLength(1);
      expect(result.totalFound).toBe(1);
      expect(result.dataWarnings).toContain(HIDDEN_FACILITIES_WARNING);
    });

    it('menghapus penanda IGD yang tidak terverifikasi Kemenkes', () => {
      const osm = { ...facility, source: 'OpenStreetMap (data komunitas)' };
      const result = parseRadarNearbyResponse(envelope({ facilities: [osm], emergency_facility: osm }), request);
      expect(result.emergencyFacility).toBeNull();
      expect(result.dataWarnings).toContain(REMOVED_EMERGENCY_WARNING);
    });

    it('menolak respons yang tidak konsisten dengan permintaan', () => {
      expect(() => parseRadarNearbyResponse(null, request)).toThrow(RADAR_INCONSISTENT_RESPONSE);
      expect(() => parseRadarNearbyResponse(envelope({ user_latitude: 0 }), request)).toThrow(RADAR_INCONSISTENT_RESPONSE);
      expect(() => parseRadarNearbyResponse(envelope({ total_found: 3 }), request)).toThrow(RADAR_INCONSISTENT_RESPONSE);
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
            source_url: 'https://cekbpom.pom.go.id/produk/EREG10013212300042/1/detail',
            verified_at: new Date(Date.now() - 86_400_000).toISOString(),
            registration_expires_at: '2099-02-01',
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

    it('menyembunyikan produk tanpa provenance Cek BPOM yang berlaku', () => {
      const result = parseMedicineSearchResponse({
        query: 'x', total_found: 1,
        items: [{ generic_name: 'X', brand_names: [], drug_class: 'Bebas', can_purchase_online: false, is_prescription_required: false,
          bpom_registration_number: 'DBL1', source_url: 'https://pionas.pom.go.id', verified_at: '2026-01-01', registration_expires_at: '2029-01-01' }],
      });
      expect(result.items).toEqual([]);
      expect(result.totalFound).toBe(1);
    });

    it('throws when medicine payload is invalid', () => {
      expect(() => parseMedicineSearchResponse(null)).toThrow(
        'Format data direktori obat dari server tidak valid.',
      );
    });
  });
});
