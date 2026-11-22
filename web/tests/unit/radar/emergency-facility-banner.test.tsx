import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { EmergencyFacilityBanner } from '@/presentation/radar/emergency-facility-banner';
import type { RadarFacility } from '@/domain/entities/radar';

describe('EmergencyFacilityBanner Component', () => {
  const dummyFacility: RadarFacility = {
    id: 'faskes-99',
    name: 'RSUP Fatmawati',
    type: 'hospital',
    address: 'Jl. RS Fatmawati Raya No.4',
    city: 'Jakarta Selatan',
    latitude: -6.294,
    longitude: 106.793,
    distanceKm: 1.8,
    isOpen24h: true,
    hasEmergency: true,
    phoneNumber: '021-7501524',
    googleMapsUrl: 'https://maps.google.com/?q=-6.294,106.793',
    emergencyPhoneUrl: 'tel:0217501524',
    source: 'kemkes',
  };

  it('renders emergency badge, distance, name, and address', () => {
    const html = renderToString(<EmergencyFacilityBanner facility={dummyFacility} />);

    expect(html).toContain('IGD 24 Jam Siaga Terdekat');
    expect(html).toContain('RSUP Fatmawati');
    expect(html).toContain('Jl. RS Fatmawati Raya No.4');
    expect(html).toContain('1.8 km');
  });

  it('renders call button and fast route links', () => {
    const html = renderToString(<EmergencyFacilityBanner facility={dummyFacility} />);

    expect(html).toContain('Hubungi IGD');
    expect(html).toContain('href="tel:0217501524"');
    expect(html).toContain('Rute Cepat');
    expect(html).toContain('href="https://maps.google.com/?q=-6.294,106.793"');
  });
});
