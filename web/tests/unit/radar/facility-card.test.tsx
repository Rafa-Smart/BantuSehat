import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { FacilityCard } from '@/presentation/radar/facility-card';
import type { RadarFacility } from '@/domain/entities/radar';

describe('FacilityCard Component', () => {
  const dummyFacility: RadarFacility = {
    id: 'faskes-10',
    name: 'RSUD Tarakan Jakarta',
    type: 'hospital',
    address: 'Jl. Kyai Caringin No.7',
    city: 'Jakarta Pusat',
    latitude: -6.172,
    longitude: 106.81,
    distanceKm: 1.2,
    isOpen24h: true,
    hasEmergency: true,
    phoneNumber: '021-3842959',
    estimatedDurationMins: 8,
    googleMapsUrl: 'https://maps.google.com/?q=-6.172,106.81',
    emergencyPhoneUrl: 'tel:0213842959',
    source: 'kemkes',
  };

  it('renders facility name, category, address, city, and formatted distance', () => {
    const html = renderToString(<FacilityCard facility={dummyFacility} onSelect={vi.fn()} />);

    expect(html).toContain('RSUD Tarakan Jakarta');
    expect(html).toContain('Rumah Sakit');
    expect(html).toContain('Jl. Kyai Caringin No.7');
    expect(html).toContain('Jakarta Pusat');
    expect(html).toContain('1.2 km');
  });

  it('renders emergency and 24-hour badges when true', () => {
    const html = renderToString(<FacilityCard facility={dummyFacility} />);

    expect(html).toContain('IGD 24 Jam');
    expect(html).toContain('Buka 24 Jam');
    expect(html).toContain('± 8 menit');
  });

  it('renders direction and phone call action links', () => {
    const html = renderToString(<FacilityCard facility={dummyFacility} />);

    expect(html).toContain('Petunjuk Arah');
    expect(html).toContain('href="https://maps.google.com/?q=-6.172,106.81"');
    expect(html).toContain('Hubungi');
    expect(html).toContain('href="tel:0213842959"');
  });

  it('omits phone call link when phone number is missing', () => {
    const facilityWithoutPhone: RadarFacility = {
      ...dummyFacility,
      phoneNumber: null,
      emergencyPhoneUrl: null,
    };

    const html = renderToString(<FacilityCard facility={facilityWithoutPhone} />);
    expect(html).not.toContain('Hubungi');
  });
});
