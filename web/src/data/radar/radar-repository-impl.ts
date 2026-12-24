import type {
  BpomMedicine,
  GeocodedLocation,
  RadarNearbyResult,
} from '@/domain/entities/radar';
import type {
  IRadarRepository,
  MedicineSearchQuery,
  NearbyFacilitiesQuery,
} from '@/domain/repositories/radar-repository';
import {
  DefaultRadarClient,
  type RadarClient,
} from './radar-client';
import { parseGeocodeResponse, parseMedicineSearchResponse } from './radar-mappers';
import { parseRadarNearbyResponse } from './radar-nearby-mapper';
import { mapTrustedMedicine } from './trusted-medicine-mapper';

/** Sama dengan Flutter `medicine_detail_screen.dart` saat produk tidak lolos verifikasi. */
export const MEDICINE_NOT_TRUSTED = 'Produk tidak ditemukan atau izin edarnya sudah tidak berlaku.';

export class RadarRepositoryImpl implements IRadarRepository {
  constructor(private readonly client: RadarClient = new DefaultRadarClient()) {}

  async getNearbyFacilities(query: NearbyFacilitiesQuery): Promise<RadarNearbyResult> {
    const radiusKm = query.radiusKm ?? 5.0;
    try {
      const response = await this.client.fetchNearbyFacilities({
        latitude: query.latitude,
        longitude: query.longitude,
        radius_km: radiusKm,
        facility_type: query.facilityType === 'all' ? null : query.facilityType,
        medicine_keywords: query.medicineKeywords,
        only_open_24h: query.onlyOpen24h ?? false,
        only_emergency: query.onlyEmergency ?? false,
        name_query: query.nameQuery?.trim() || undefined,
      });
      return parseRadarNearbyResponse(response, { latitude: query.latitude, longitude: query.longitude, radiusKm });
    } catch (err: unknown) {
      if (err instanceof Error) {
        throw err;
      }
      throw new Error('Gagal memuat fasilitas kesehatan terdekat. Periksa koneksi internet Anda.');
    }
  }

  async geocodeAddress(query: string): Promise<GeocodedLocation> {
    try {
      const response = await this.client.fetchGeocode(query);
      return parseGeocodeResponse(response);
    } catch (err: unknown) {
      if (err instanceof Error) {
        throw err;
      }
      throw new Error('Gagal mencari koordinat lokasi. Periksa koneksi internet Anda.');
    }
  }

  async searchMedicines(
    query: MedicineSearchQuery,
  ): Promise<{ query: string; totalFound: number; items: BpomMedicine[] }> {
    try {
      const response = await this.client.fetchMedicineSearch(
        query.query,
        query.limit ?? 10,
        query.drugClass,
      );
      return parseMedicineSearchResponse(response);
    } catch (err: unknown) {
      if (err instanceof Error) {
        throw err;
      }
      throw new Error('Gagal mencari obat pada katalog resmi BPOM. Periksa koneksi internet Anda.');
    }
  }

  async getMedicineDetail(ref: string): Promise<BpomMedicine> {
    const response = await this.client.fetchMedicineDetail(ref);
    const medicine = mapTrustedMedicine(response);
    if (!medicine) throw new Error(MEDICINE_NOT_TRUSTED);
    return medicine;
  }
}
