// @vitest-environment happy-dom
import { vi } from 'vitest';
import type { HomeDashboardProps } from '@/presentation/home/home-dashboard';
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

defineScreenSuite<HomeDashboardProps>({
  area: 'home-dashboard',
  title: 'characterization HomeDashboard',
  loadScreen: async () => (await import('@/presentation/home/home-dashboard')).HomeDashboard,
  calls,
  reset: resetData,
  scenarios: [
    { name: 'kosong: ringkasan gagal dimuat, semua tombol', props: { initialSummary: EMPTY_SUMMARY }, play: (d) => clickEveryButton(d, 25) },
    {
      name: 'penuh: ringkasan dimuat ulang, event pengingat, semua tombol',
      props: { initialSummary: FULL_SUMMARY, className: 'x-test' },
      setup: fillData,
      play: async (d) => {
        data.summary = { ...FULL_SUMMARY, activeRemindersCount: 5 } as DashboardSummary;
        await d.emit('event pengingat', () => window.dispatchEvent(new Event('healty:reminders-updated')));
        await d.advance(0, 'muat ulang selesai');
        await clickEveryButton(d, 25);
      },
      afterUnmount: async () => {
        window.dispatchEvent(new Event('storage'));
        await vi.advanceTimersByTimeAsync(0);
      },
    },
  ],
});
