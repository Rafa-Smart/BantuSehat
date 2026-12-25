// Kontrak paritas pemetaan respons Radar: validasi fasilitas, rute dari koordinat,
// penanda IGD terverifikasi, obat dengan provenance Cek BPOM, dan peringatan.
// Rekam ulang: RECORD_PARITY=1 npx vitest run tests/contract/parity/radar-response.test.ts
// Flutter: mobile/test/parity/radar_response_test.dart
import { describe, expect, it } from 'vitest';
import type { BpomMedicine, RadarFacility } from '@/domain/entities/radar';
import { parseRadarNearbyResponse } from '@/data/radar/radar-nearby-mapper';
import { mapTrustedMedicine } from '@/data/radar/trusted-medicine-mapper';
import { loadParityCases } from './parity-fixtures';
import { recordParityCases } from './parity-recorder';

const RECORD = process.env.RECORD_PARITY === '1';
const NOW = '2026-12-22T12:00:00.000Z';
const REQUEST = { latitude: -6.9175, longitude: 107.6191, radius_km: 5 };

const facilityOut = (f: RadarFacility) => ({
  id: f.id, name: f.name, type: f.type, address: f.address, latitude: f.latitude, longitude: f.longitude,
  distance_km: f.distanceKm, open_24h: f.isOpen24h ?? null, emergency: f.hasEmergency ?? null,
  phone: f.phoneNumber ?? null, maps_url: f.googleMapsUrl ?? null, source: f.source ?? null,
});
const medicineOut = (m: BpomMedicine) => ({
  id: m.id ?? null, generic_name: m.genericName, brand_names: m.brandNames, drug_class: m.drugClass,
  rx: m.isPrescriptionRequired, online: m.canPurchaseOnline, registration: m.bpomRegistrationNumber ?? null,
  source_url: m.sourceUrl ?? null, verified_at: m.verifiedAt ?? null, expires: m.registrationExpiresAt ?? null,
  warnings: m.warnings ?? null,
});

const KEMENKES = 'Terverifikasi Kemenkes; https://sirs.kemkes.go.id/x; diperiksa 2026-12-01';
const fac = (id: string, extra: Record<string, unknown> = {}) => ({
  id, name: ` RS ${id} `, type: 'hospital', address: ' Jl. Pasteur No.38 ', city: 'Bandung', latitude: -6.894, longitude: 107.6,
  distance_km: 2.5, is_24_hours: true, has_emergency_room: true, phone_number: '022-2034953', estimated_duration_mins: 9,
  google_maps_url: 'https://evil.example/maps', emergency_phone_url: 'javascript:alert(1)', source: KEMENKES, ...extra,
});
const med = (extra: Record<string, unknown> = {}) => ({
  id: 7, generic_name: ' Paracetamol ', brand_names: ['Sanmol'], drug_class: 'Obat Bebas', can_purchase_online: true,
  is_prescription_required: false, bpom_registration_number: ' DBL8804505804A1 ',
  source_url: 'https://cekbpom.pom.go.id/produk/EREG10013212300001/1/detail', verified_at: '2026-11-30T08:00:00Z',
  registration_expires_at: '2029-01-10', ...extra,
});
const envelope = (facilities: unknown[], extra: Record<string, unknown> = {}) => ({
  user_latitude: REQUEST.latitude, user_longitude: REQUEST.longitude, radius_km: REQUEST.radius_km,
  total_found: facilities.length, facilities, recommended_medicines: [], data_warnings: [], ...extra,
});

function runNearby(input: { response: unknown }) {
  try {
    const r = parseRadarNearbyResponse(input.response, { latitude: REQUEST.latitude, longitude: REQUEST.longitude, radiusKm: REQUEST.radius_km }, new Date(NOW));
    return {
      facilities: r.facilities.map(facilityOut),
      emergency_id: r.emergencyFacility?.id ?? null,
      medicines: r.recommendedMedicines.map(medicineOut),
      warnings: r.dataWarnings,
    };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const FEATURES = {
  radar_nearby_response: {
    fn: runNearby,
    cases: [
      { description: 'fasilitas sah dengan IGD terverifikasi', input: { response: envelope([fac('a'), fac('b', { type: 'puskesmas', is_24_hours: false, has_emergency_room: null, longitude: 107 })], { emergency_facility: fac('a'), data_warnings: ['Jadwal bisa berubah.'] }) } },
      { description: 'fasilitas rusak disembunyikan', input: { response: envelope([fac('a'), { id: 'x', name: 'Tanpa koordinat', type: 'hospital', address: 'Jl. X', source: KEMENKES }, fac('c', { type: 'spa' }), fac('d', { distance_km: -1 })]) } },
      { description: 'IGD dari OpenStreetMap dihapus', input: { response: envelope([fac('a', { source: 'OpenStreetMap' })], { emergency_facility: fac('a', { source: 'OpenStreetMap' }) }) } },
      { description: 'IGD tidak ada di daftar dihapus', input: { response: envelope([fac('a')], { emergency_facility: fac('z') }) } },
      { description: 'IGD tidak 24 jam dihapus', input: { response: envelope([fac('a', { is_24_hours: false })], { emergency_facility: fac('a', { is_24_hours: false }) }) } },
      { description: 'IGD rusak dihapus', input: { response: envelope([fac('a')], { emergency_facility: { id: 'a' } }) } },
      { description: 'obat terpercaya & tidak', input: { response: envelope([], { recommended_medicines: [med(), med({ source_url: 'https://pionas.pom.go.id' }), med({ verified_at: '2026-08-01T00:00:00Z' }), med({ registration_expires_at: '2026-12-22' }), med({ drug_class: 'Obat Keras', is_prescription_required: true, can_purchase_online: false })] }) } },
      { description: 'koordinat tidak cocok dengan permintaan', input: { response: envelope([fac('a')], { user_latitude: 0 }) } },
      { description: 'jumlah tidak cocok', input: { response: envelope([fac('a')], { total_found: 2 }) } },
      { description: 'radius tidak cocok', input: { response: envelope([], { radius_km: 10 }) } },
      { description: 'peringatan bukan teks', input: { response: envelope([], { data_warnings: [1] }) } },
      { description: 'bukan objek', input: { response: [] } },
    ],
  },
  trusted_medicine: {
    fn: (i: { row: unknown }) => {
      const m = mapTrustedMedicine(i.row, new Date(NOW));
      return { medicine: m ? medicineOut(m) : null };
    },
    cases: [
      { description: 'obat bebas sah', input: { row: med() } },
      { description: 'obat keras sah', input: { row: med({ drug_class: 'resep dokter', is_prescription_required: true, can_purchase_online: false }) } },
      { description: 'bebas terbatas sah', input: { row: med({ drug_class: 'Bebas Terbatas', id: null }) } },
      { description: 'klasifikasi tidak cocok dengan resep', input: { row: med({ is_prescription_required: true }) } },
      { description: 'obat keras dijual daring', input: { row: med({ drug_class: 'keras', is_prescription_required: true, can_purchase_online: true }) } },
      { description: 'golongan tak dikenal', input: { row: med({ drug_class: 'jamu' }) } },
      { description: 'host bukan Cek BPOM', input: { row: med({ source_url: 'https://cekbpom.pom.go.id.evil.example/produk/1' }) } },
      { description: 'http bukan https', input: { row: med({ source_url: 'http://cekbpom.pom.go.id/produk/1' }) } },
      { description: 'port lain', input: { row: med({ source_url: 'https://cekbpom.pom.go.id:8443/produk/1' }) } },
      { description: 'tanpa path', input: { row: med({ source_url: 'https://cekbpom.pom.go.id/' }) } },
      { description: 'verifikasi lebih dari 90 hari', input: { row: med({ verified_at: '2026-09-22T11:59:00Z' }) } },
      { description: 'verifikasi di masa depan', input: { row: med({ verified_at: '2026-12-23T00:00:00Z' }) } },
      { description: 'izin edar habis hari ini', input: { row: med({ registration_expires_at: '2026-12-22' }) } },
      { description: 'izin edar besok', input: { row: med({ registration_expires_at: '2026-12-23' }) } },
      { description: 'tanggal izin tidak valid', input: { row: med({ registration_expires_at: '2027-02-30' }) } },
      { description: 'merek bukan teks', input: { row: med({ brand_names: ['A', 2] }) } },
      { description: 'tanpa registrasi', input: { row: med({ bpom_registration_number: '  ' }) } },
      { description: 'id bukan angka', input: { row: med({ id: '7' }) } },
    ],
  },
};

describe('parity: radar response', () => {
  for (const [feature, { fn, cases }] of Object.entries(FEATURES)) {
    if (RECORD) {
      it(`record ${feature}`, () => recordParityCases(feature, cases, fn as (input: unknown) => unknown));
      continue;
    }
    for (const c of loadParityCases(feature)) {
      it(`${feature}/${c.file}: ${c.description}`, () => expect((fn as (input: unknown) => unknown)(c.input)).toEqual(c.expected));
    }
  }
});
