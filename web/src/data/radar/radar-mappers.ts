import type { BpomMedicine, GeocodedLocation } from '@/domain/entities/radar';
import { mapGeneralMedicine } from './general-medicine-mapper';
import { mapTrustedMedicine } from './trusted-medicine-mapper';

export function parseGeocodeResponse(raw: unknown): GeocodedLocation {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Format data geocoding dari server tidak valid.');
  }

  const data = raw as Record<string, unknown>;
  if (typeof data.latitude !== 'number' || typeof data.longitude !== 'number') {
    throw new Error('Data geocoding tidak memiliki koordinat latitude/longitude valid.');
  }

  return {
    latitude: data.latitude,
    longitude: data.longitude,
    displayName: typeof data.display_name === 'string' ? data.display_name : 'Lokasi Terpilih',
  };
}

export function parseMedicineSearchResponse(raw: unknown, now: Date = new Date()): {
  query: string;
  totalFound: number;
  items: BpomMedicine[];
} {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Format data direktori obat dari server tidak valid.');
  }

  const data = raw as Record<string, unknown>;
  const query = typeof data.query === 'string' ? data.query : '';
  // Sama dengan Flutter: hasil pencarian hanya produk dengan provenance BPOM yang masih berlaku.
  // Katalog awal (tanpa kata kunci) boleh memuat informasi umum nama dan fungsi obat tanpa nomor izin edar.
  const isCatalog = query.trim() === '';
  const items = Array.isArray(data.items)
    ? data.items
        .map((item) => mapTrustedMedicine(item, now) ?? (isCatalog ? mapGeneralMedicine(item) : null))
        .filter((m): m is BpomMedicine => m !== null)
    : [];
  const totalFound = typeof data.total_found === 'number' ? data.total_found : items.length;

  return {
    query,
    totalFound,
    items,
  };
}
