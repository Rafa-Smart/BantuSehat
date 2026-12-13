// @vitest-environment happy-dom
import { fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import type { DashboardSummary } from '@/domain/entities/home-dashboard';
import { EMPTY_SUMMARY, FULL_SUMMARY, calls, clickEveryButton, data, fillData, resetData } from './home-screens.harness';
import { defineScreenSuite } from './support/screen-suite';

vi.mock('@/composition/home', async () => (await import('./home-screens.harness')).homeModule);
vi.mock('@/composition/screening', async () => (await import('./home-screens.harness')).screeningModule);
vi.mock('@/composition/soap', async (orig) => ({ ...(await orig<object>()), ...(await import('./home-screens.harness')).soapFake.exports }));
vi.mock('@/composition/reminders', async (orig) => ({ ...(await orig<object>()), ...(await import('./home-screens.harness')).remindersFake.exports }));
vi.mock('@/composition/community', async (orig) => ({ ...(await orig<object>()), ...(await import('./home-screens.harness')).communityFake.exports }));
vi.mock('next/navigation', async () => {
  const { routerFake } = await import('./home-screens.harness');
  return { useRouter: () => routerFake.exports, usePathname: () => '/app', useSearchParams: () => new URLSearchParams() };
});

defineScreenSuite<{ initialSummary: DashboardSummary }>({
  area: 'home-clone',
  title: 'characterization PatientDashboardClone',
  loadScreen: async () => (await import('@/presentation/home/patient-dashboard-clone')).PatientDashboardClone,
  calls,
  reset: resetData,
  scenarios: [
    {
      name: 'kosong: semua sumber kosong, semua tombol',
      props: { initialSummary: EMPTY_SUMMARY },
      // getSummary tanpa .catch di layar lama (bug lama: penolakan tak tertangani) → fake selalu berhasil di sini.
      setup: () => { data.summary = EMPTY_SUMMARY; },
      play: (d) => clickEveryButton(d, 28) },
    {
      name: 'penuh: agenda, kunjungan, SOAP, skrining, semua tombol',
      props: { initialSummary: FULL_SUMMARY },
      setup: fillData,
      play: async (d) => {
        await d.advance(0, 'data dimuat');
        await clickEveryButton(d, 28);
      },
    },
    {
      name: 'pencarian: ketik, Enter, Ctrl+K, pilih hasil',
      props: { initialSummary: FULL_SUMMARY },
      setup: fillData,
      play: async (d) => {
        await d.advance(0, 'data dimuat');
        await d.emit('ctrl+k', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'K', ctrlKey: true })));
        await d.fill('input[type="search"], input[placeholder^="Cari"]', 'tes', 'ketik tes');
        await d.act(() => fireEvent.keyDown(d.root.querySelector('input[placeholder^="Cari"]')!, { key: 'Enter' }), 'enter');
        await d.fill('input[placeholder^="Cari"]', 'zzz', 'tanpa hasil');
        await d.fill('input[placeholder^="Cari"]', 'chat', 'ketik chat');
        await d.clickSelector('[aria-label="Hasil pencarian"] a, [aria-label="Hasil pencarian"] button', 'pilih hasil');
      },
      afterUnmount: async () => {
        window.dispatchEvent(new Event('healty:reminders-updated'));
        await vi.advanceTimersByTimeAsync(0);
      },
    },
  ],
});
