// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { RadarNearbyResult } from '@/domain/entities/radar';
import type { NearbyFacilitiesQuery } from '@/domain/repositories/radar-repository';
import { RadarScreen } from '@/presentation/radar/radar-screen';

vi.mock('@/presentation/radar/facility-map-view', () => ({
  FacilityMapView: ({ radiusKm }: { radiusKm: number }) => <div data-testid="radius-map">{radiusKm}</div>,
}));

const bandung = { latitude: -6.9175, longitude: 107.6191 };

function mockGps() {
  const getCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>();
  vi.stubGlobal('navigator', { userAgent: 'test', geolocation: { getCurrentPosition } });
  return getCurrentPosition;
}

function pendingRadar() {
  const requests: Array<{
    query: NearbyFacilitiesQuery;
    resolve: (result: RadarNearbyResult) => void;
  }> = [];
  const getNearbyFacilities = vi.fn((query: NearbyFacilitiesQuery) =>
    new Promise<RadarNearbyResult>((resolve) => requests.push({ query, resolve })),
  );
  const geocodeAddress = vi.fn().mockResolvedValue({ ...bandung, displayName: 'Bandung' });
  return {
    repository: { getNearbyFacilities, geocodeAddress, searchMedicines: vi.fn(), getMedicineDetail: vi.fn() },
    requests,
  };
}

function resultFor(query: NearbyFacilitiesQuery, name: string, distanceKm: number): RadarNearbyResult {
  return {
    userLatitude: query.latitude,
    userLongitude: query.longitude,
    radiusKm: query.radiusKm ?? 5,
    totalFound: 1,
    facilities: [{
      id: name, name, type: 'hospital', address: 'Bandung', city: 'Bandung',
      longitude: query.longitude, latitude: query.latitude, distanceKm,
      isOpen24h: null, hasEmergency: null, phoneNumber: null, estimatedDurationMins: null,
      googleMapsUrl: null, emergencyPhoneUrl: null, source: 'OpenStreetMap',
    }],
    recommendedMedicines: [], emergencyFacility: null, dataWarnings: [],
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('waits for GPS and ignores a previous radius when its response arrives late', async () => {
  const gps = mockGps();
  const { requests, repository } = pendingRadar();
  render(<RadarScreen repository={repository} />);
  await waitFor(() => expect(gps).toHaveBeenCalledOnce());
  expect(requests).toHaveLength(0);

  const onPosition = gps.mock.calls[0]![0];
  act(() => onPosition({ coords: { ...bandung, accuracy: 25 } } as GeolocationPosition));
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(requests[0]!.query).toMatchObject({ ...bandung, radiusKm: 5 });

  fireEvent.click(screen.getByRole('button', { name: '10 km' }));
  await waitFor(() => expect(requests).toHaveLength(2));
  expect(requests[1]!.query).toMatchObject({ ...bandung, radiusKm: 10 });
  await act(async () => requests[1]!.resolve(resultFor(requests[1]!.query, 'RS dalam 10 km', 7)));
  await act(async () => requests[0]!.resolve(resultFor(requests[0]!.query, 'Hasil lama', 4)));
  expect(screen.getByText('RS dalam 10 km')).toBeTruthy();
  expect(screen.queryByText('Hasil lama')).toBeNull();
  expect(screen.getByTestId('radius-map').textContent).toBe('10');
});

it('offers address search after GPS denial without submitting Jakarta coordinates', async () => {
  const gps = mockGps();
  const { requests, repository } = pendingRadar();
  render(<RadarScreen repository={repository} />);
  await waitFor(() => expect(gps).toHaveBeenCalledOnce());
  const onError = gps.mock.calls[0]![1];
  act(() => onError?.({ code: 1 } as GeolocationPositionError));

  expect(screen.getByRole('alert').textContent).toContain('Izin lokasi');
  expect(requests).toHaveLength(0);
  expect(screen.queryByTestId('radius-map')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Cari Kota / Alamat' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Cari kota atau alamat' }), { target: { value: 'Bandung' } });
  fireEvent.click(screen.getByRole('button', { name: /^Cari$/ }));
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(requests[0]!.query).toMatchObject(bandung);
});
