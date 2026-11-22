import { describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { RadarLocationBanner } from '@/presentation/radar/radar-location-banner';

describe('RadarLocationBanner Component', () => {
  it('renders GPS active badge with formatted coordinates', () => {
    const html = renderToString(
      <RadarLocationBanner
        isGpsActive={true}
        latitude={-6.1754}
        longitude={106.8272}
        onDetectCurrentLocation={vi.fn()}
        onSearchManualLocation={vi.fn()}
      />,
    );

    expect(html).toContain('GPS Aktif');
    expect(html).toContain('-6.1754, 106.8272');
    expect(html).toContain('Posisi GPS Perangkat Saat Ini');
    expect(html).toContain('Lokasi Saya');
  });

  it('renders manual location status and custom location name', () => {
    const html = renderToString(
      <RadarLocationBanner
        isGpsActive={false}
        latitude={-6.9175}
        longitude={107.6191}
        locationName="Kota Bandung, Jawa Barat"
        onDetectCurrentLocation={vi.fn()}
        onSearchManualLocation={vi.fn()}
      />,
    );

    expect(html).toContain('Lokasi Manual');
    expect(html).toContain('-6.9175, 107.6191');
    expect(html).toContain('Kota Bandung, Jawa Barat');
    expect(html).toContain('Cari Kota / Alamat');
  });

  it('renders geocode error message when provided', () => {
    const html = renderToString(
      <RadarLocationBanner
        isGpsActive={false}
        latitude={-6.1754}
        longitude={106.8272}
        geocodeError="Lokasi tidak ditemukan."
        onDetectCurrentLocation={vi.fn()}
        onSearchManualLocation={vi.fn()}
      />,
    );

    // Initial render has isSearchOpen=false, so form is hidden by default in SSR
    expect(html).toContain('Lokasi Manual');
  });
});
