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
import {
  parseGeocodeResponse,
  parseMedicineItem,
  parseMedicineSearchResponse,
  parseRadarNearbyResponse,
  type RawMedicineItem,
} from './radar-mappers';

export class RadarRepositoryImpl implements IRadarRepository {
  constructor(private readonly client: RadarClient = new DefaultRadarClient()) {}

  async getNearbyFacilities(query: NearbyFacilitiesQuery): Promise<RadarNearbyResult> {
    try {
      const response = await this.client.fetchNearbyFacilities({
        latitude: query.latitude,
        longitude: query.longitude,
        radius_km: query.radiusKm ?? 5.0,
        facility_type: query.facilityType === 'all' ? null : query.facilityType,
        medicine_keywords: query.medicineKeywords,
        only_open_24h: query.onlyOpen24h ?? false,
        only_emergency: query.onlyEmergency ?? false,
        name_query: query.nameQuery?.trim() || undefined,
      });
      return parseRadarNearbyResponse(response);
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
    return parseMedicineItem(response as RawMedicineItem);
  }
}
