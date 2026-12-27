import { TtlMemo } from '../shared/ttl-memo';
import { ApiEndpoints, BFF_BASE } from '@/core/network/api-endpoints';
import { CSRF_HEADER } from '@/core/security/csrf';

export interface RadarClient {
  fetchNearbyFacilities(body: {
    latitude: number;
    longitude: number;
    radius_km?: number;
    facility_type?: string | null;
    medicine_keywords?: string[] | null;
    only_open_24h?: boolean;
    only_emergency?: boolean;
    name_query?: string;
  }): Promise<unknown>;

  fetchGeocode(query: string): Promise<unknown>;

  fetchMedicineSearch(query: string, limit?: number, drugClass?: string | null): Promise<unknown>;
  fetchMedicineDetail(ref: string): Promise<unknown>;
}

const nearbyMemo = new TtlMemo<unknown>(2 * 60 * 1000, 30);

export class DefaultRadarClient implements RadarClient {
  async fetchNearbyFacilities(body: {
    latitude: number;
    longitude: number;
    radius_km?: number;
    facility_type?: string | null;
    medicine_keywords?: string[] | null;
    only_open_24h?: boolean;
    only_emergency?: boolean;
    name_query?: string;
  }): Promise<unknown> {
    // Koordinat dibulatkan ±110 m agar pencarian berulang di tempat yang sama memakai hasil yang sama selama 2 menit.
    const key = JSON.stringify({ ...body, latitude: body.latitude.toFixed(3), longitude: body.longitude.toFixed(3) });
    return nearbyMemo.get(key, () => this.requestNearby(body));
  }

  private async requestNearby(body: {
    latitude: number;
    longitude: number;
    radius_km?: number;
    facility_type?: string | null;
    medicine_keywords?: string[] | null;
    only_open_24h?: boolean;
    only_emergency?: boolean;
    name_query?: string;
  }): Promise<unknown> {
    const response = await fetch(`${BFF_BASE}${ApiEndpoints.radarNearby}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [CSRF_HEADER]: '1',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      let errorDetail = 'Layanan pencarian faskes terdekat sementara tidak tersedia.';
      try {
        const json = (await response.json()) as { detail?: string };
        if (typeof json.detail === 'string') {
          errorDetail = json.detail;
        }
      } catch {
        // Fallback default message
      }
      throw new Error(errorDetail);
    }

    return response.json();
  }

  async fetchGeocode(query: string): Promise<unknown> {
    const url = `${BFF_BASE}${ApiEndpoints.radarGeocode}?q=${encodeURIComponent(query)}`;
    const response = await fetch(url, {
      method: 'GET',
    });

    if (!response.ok) {
      let errorDetail = 'Lokasi atau alamat tidak ditemukan. Periksa ejaan kota atau daerah.';
      try {
        const json = (await response.json()) as { detail?: string };
        if (typeof json.detail === 'string') {
          errorDetail = json.detail;
        }
      } catch {
        // Fallback default message
      }
      throw new Error(errorDetail);
    }

    return response.json();
  }

  async fetchMedicineSearch(
    query: string,
    limit = 10,
    drugClass?: string | null,
  ): Promise<unknown> {
    const params = new URLSearchParams({
      q: query,
      limit: String(limit),
    });
    if (drugClass) {
      params.set('drug_class', drugClass);
    }

    const url = `${BFF_BASE}${ApiEndpoints.pharmacySearch}?${params.toString()}`;
    const response = await fetch(url, {
      method: 'GET',
    });

    if (!response.ok) {
      let errorDetail = 'Katalog obat resmi BPOM sementara tidak tersedia. Coba lagi nanti.';
      try {
        const json = (await response.json()) as { detail?: string };
        if (typeof json.detail === 'string') {
          errorDetail = json.detail;
        }
      } catch {
        // Fallback default message
      }
      throw new Error(errorDetail);
    }

    return response.json();
  }

  async fetchMedicineDetail(ref: string): Promise<unknown> {
    const url = `${BFF_BASE}${ApiEndpoints.pharmacyMedicineDetail}/${encodeURIComponent(ref)}`;
    const response = await fetch(url, { method: 'GET' });
    if (!response.ok) {
      let detail = 'Detail obat tidak dapat dimuat. Coba lagi nanti.';
      try {
        const json = (await response.json()) as { detail?: string };
        if (typeof json.detail === 'string') detail = json.detail;
      } catch {
        // Pakai pesan default bila badan respons bukan JSON.
      }
      throw new Error(detail);
    }
    return response.json();
  }
}
