// @vitest-environment happy-dom
import { fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import type { RadarScreenProps } from '@/presentation/radar/radar-screen';
import { calls, installGeolocation, radarRepository, radarState, reminderFake, resetRadar } from './radar-screen.harness';
import { clickEveryButton } from './home-screens.harness';
import { defineScreenSuite, type SuiteScenario } from './support/screen-suite';

vi.mock('@/composition/reminders', async (orig) => ({ ...(await orig<object>()), scheduleLocalReminder: (await import('./radar-screen.harness')).reminderFake.exports.scheduleLocalReminder }));
vi.mock('@/composition/radar', () => ({ RadarRepositoryImpl: class {} }));
vi.mock('leaflet', async () => {
  // Elemen DOM tidak direkam (sirkular); yang direkam hanya pemanggilan dan koordinatnya.
  const { leafletFake } = await import('./radar-screen.harness');
  const e = leafletFake.exports as unknown as Record<string, (...a: unknown[]) => unknown>;
  const chain = (): Record<string, unknown> => new Proxy({}, { get: (_t, key) => (key === 'setView' ? (...a: unknown[]) => { e.setView!(...a); return chain(); } : () => layer()) });
  const layer = (): Record<string, unknown> => new Proxy({}, { get: (_t, key) => (key === 'addTo' || key === 'remove' || key === 'bindPopup' || key === 'setLatLng' ? () => layer() : () => layer()) });
  const generic = (name: string) => (...a: unknown[]) => { e[name]?.(...a); return layer(); };
  return { map: (_el: unknown, opts: unknown) => { e.map!(opts); return chain(); }, tileLayer: generic('tileLayer'), marker: generic('marker'), circleMarker: generic('circleMarker'), circle: generic('circle'), polyline: generic('polyline'), icon: generic('icon'), divIcon: generic('divIcon'), layerGroup: generic('layerGroup'), latLng: generic('latLng'), default: {} };
});

const base: RadarScreenProps = { repository: radarRepository, initialCoords: undefined };

const scenarios: SuiteScenario<RadarScreenProps>[] = [
  { name: 'izin lokasi ditolak: pesan galat, semua tombol', props: base, setup: () => { radarState.geo = 'denied'; }, play: async (d) => { await d.advance(0, 'gps ditolak'); await clickEveryButton(d, 20); } },
  { name: 'GPS berhasil, fasilitas dan obat, semua tombol', props: base, setup: () => { radarState.geo = 'granted'; }, play: async (d) => { await d.advance(0, 'gps dimuat'); await d.advance(0, 'fasilitas dan peta dimuat'); await clickEveryButton(d, 24); } },
  { name: 'hasil kosong: tanpa fasilitas dan obat', props: base, setup: () => { radarState.nearbyEmpty = true; radarState.medicinesEmpty = true; }, play: async (d) => { await d.advance(0, 'hasil kosong'); await clickEveryButton(d, 20); } },
  {
    name: 'geocode alamat: berhasil lalu gagal',
    props: base,
    play: async (d) => {
      await d.advance(0, 'gps dimuat');
      await d.click('Cari Kota / Alamat', 'buka pencarian alamat');
      await d.fill('form input', 'Menteng', 'ketik alamat');
      await d.submit('form', 'kirim alamat');
      radarState.geocodeFails = true;
      await d.click('Cari Kota / Alamat', 'buka lagi');
      await d.fill('form input', 'zzz', 'ketik alamat gagal');
      await d.submit('form', 'kirim alamat gagal');
    },
  },
  {
    name: 'pengingat obat dari kartu: tautan ke formulir pengingat',
    props: { ...base },
    play: async (d) => {
      await d.advance(0, 'gps dimuat');
      await d.clickSelector('button', 'tab obat', 1);
      await d.advance(0, 'obat dimuat');
      await clickEveryButton(d, 20);
      await d.advance(3500, 'toast hilang');
    },
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    },
  },
];

defineScreenSuite<RadarScreenProps>({
  area: 'radar-screen',
  title: 'characterization RadarScreen',
  loadScreen: async () => (await import('@/presentation/radar/radar-screen')).RadarScreen,
  calls,
  reset: resetRadar,
  install: installGeolocation,
  scenarios,
});

void fireEvent;
void reminderFake;
void calls;
