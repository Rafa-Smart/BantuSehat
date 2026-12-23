import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { RadarScreen } from '@/presentation/radar/radar-screen';
import type { IRadarRepository } from '@/domain/repositories/radar-repository';

describe('RadarScreen Component', () => {
  const createMockRepo = (): IRadarRepository => ({
    getNearbyFacilities: vi.fn().mockResolvedValue({
      userLatitude: -6.175,
      userLongitude: 106.827,
      radiusKm: 5.0,
      totalFound: 1,
      facilities: [
        {
          id: 'faskes-001',
          name: 'RSUD Gambir Pusat',
          type: 'hospital',
          address: 'Jl. Medan Merdeka Barat No.1',
          city: 'Jakarta Pusat',
          latitude: -6.175,
          longitude: 106.827,
          distanceKm: 0.8,
          isOpen24h: true,
          hasEmergency: true,
          phoneNumber: '021-3841122',
          googleMapsUrl: 'https://maps.google.com/?q=-6.175,106.827',
          emergencyPhoneUrl: 'tel:0213841122',
          source: 'kemkes',
        },
      ],
      emergencyFacility: {
        id: 'faskes-001',
        name: 'RSUD Gambir Pusat',
        type: 'hospital',
        address: 'Jl. Medan Merdeka Barat No.1',
        city: 'Jakarta Pusat',
        latitude: -6.175,
        longitude: 106.827,
        distanceKm: 0.8,
        isOpen24h: true,
        hasEmergency: true,
        phoneNumber: '021-3841122',
        googleMapsUrl: 'https://maps.google.com/?q=-6.175,106.827',
        emergencyPhoneUrl: 'tel:0213841122',
        source: 'kemkes',
      },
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
      query: 'amoxicillin',
      totalFound: 1,
      items: [
        {
          id: 55,
          genericName: 'Amoxicillin 500 mg',
          brandNames: ['Amoxsan'],
          drugClass: 'keras',
          indication: 'Antibiotik spektrum luas.',
          standardDosage: 'Dewasa: 500 mg tiap 8 jam.',
          warnings: 'Harus dihabiskan.',
          canPurchaseOnline: false,
          onlineSearchQuery: 'Amoxicillin 500mg',
          isPrescriptionRequired: true,
          bpomRegistrationNumber: 'DKL9804512301A1',
          sourceUrl: 'https://pionas.pom.go.id',
          verifiedAt: '2026-01-01',
          registrationExpiresAt: '2029-01-01',
        },
      ],
    }),
  });

  it('renders Radar Faskes tab by default with header and segmented tabs', () => {
    const repo = createMockRepo();
    const html = renderToString(<RadarScreen repository={repo} initialTab={0} />);

    expect(html).toContain('RADAR KESEHATAN');
    expect(html).toContain('Fasilitas &amp; Apotek Terdekat');
    expect(html).toContain('Radar Faskes');
    expect(html).toContain('Direktori Obat BPOM');
    expect(html).toContain('Kategori Fasilitas');
    expect(html).toContain('Gunakan GPS atau cari kota/alamat.');
  });

  it('renders BPOM Medicine Directory when initialTab=1 is passed', () => {
    const repo = createMockRepo();
    const html = renderToString(<RadarScreen repository={repo} initialTab={1} />);

    expect(html).toContain('Cari obat resmi BPOM');
    expect(html).toContain('Golongan Obat Resmi BPOM');
    expect(html).toContain('Pencarian Katalog Obat Resmi BPOM');
  });

  it('renders with custom initial coordinates', () => {
    const repo = createMockRepo();
    const html = renderToString(
      <RadarScreen
        repository={repo}
        initialCoords={{ latitude: -6.9175, longitude: 107.6191 }}
      />,
    );

    expect(html).toContain('-6.9175, 107.6191');
  });
});
