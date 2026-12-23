// @vitest-environment happy-dom
import { vi } from 'vitest';
import type { AppShellProps } from '@/presentation/shell/app-shell';
import { writeActiveJourney } from '@/composition/journey';
import { ACTIVE_JOURNEY, ADMIN, DOCTOR, PATIENT, calls, installLocation, resetShell, shellState } from './app-shell.harness';
import { clickEveryButton } from './home-screens.harness';
import { defineScreenSuite, type SuiteDriver, type SuiteScenario } from './support/screen-suite';

vi.mock('@/composition/community', async (orig) => ({ ...(await orig<object>()), ...(await import('./app-shell.harness')).communityFake.exports }));
vi.mock('@/composition/shell', async (orig) => ({ ...(await orig<object>()), loadSessionGate: (await import('./app-shell.harness')).fakeLoadSessionGate }));
vi.mock('@/composition/consent', async (orig) => ({ ...(await orig<object>()), PatientConsentRepositoryImpl: (await import('./app-shell.harness')).FakeConsentRepository }));
vi.mock('@/composition/profile', async (orig) => {
  const { appFake } = await import('./app-shell.harness');
  return { ...(await orig<object>()), getMedicalProfile: appFake.exports.getMedicalProfile };
});
vi.mock('@/composition/reminders', async (orig) => {
  const { appFake } = await import('./app-shell.harness');
  return { ...(await orig<object>()), syncRemindersWithCloud: appFake.exports.syncRemindersWithCloud };
});
vi.mock('@/composition/notifications', async (orig) => {
  const { appFake } = await import('./app-shell.harness');
  return { ...(await orig<object>()), recordFeatureVisit: appFake.exports.recordFeatureVisit };
});
vi.mock('@/composition/sos', async (orig) => {
  const { appFake } = await import('./app-shell.harness');
  return { ...(await orig<object>()), getSosConfig: appFake.exports.getSosConfig, triggerSosAlert: appFake.exports.triggerSosAlert };
});
vi.mock('@/composition/soap', async (orig) => {
  const h = await import('./app-shell.harness');
  return { ...(await orig<object>()), DefaultSoapClient: h.FakeSoapClient, recordLastSoapDate: h.appFake.exports.recordLastSoapDate };
});
vi.mock('next/navigation', async () => {
  const { routerFake } = await import('./app-shell.harness');
  return { useRouter: () => routerFake.exports, usePathname: () => '/app', useSearchParams: () => new URLSearchParams() };
});

const child = <p>Konten halaman</p>;
const props = (extra: Partial<AppShellProps> = {}): AppShellProps => ({ children: child, currentPath: '/app/chat', title: 'Chat', userEmail: 'budi@contoh.id', ...extra });

async function clickButtonText(d: SuiteDriver, text: string, label: string): Promise<void> {
  const index = [...d.root.querySelectorAll('button')].findIndex((b) => (b.textContent ?? '').trim().startsWith(text));
  if (index < 0) throw new Error(`tombol "${text}" tidak ditemukan`);
  await d.clickSelector('button', label, index);
}

const scenarios: SuiteScenario<AppShellProps>[] = [
  {
    name: 'pasien: peran, kunjungan, sinkron berkala, kontras, semua tombol',
    props: props(),
    setup: () => { shellState.me = PATIENT; },
    play: async (d) => {
      await d.advance(0, 'peran dimuat');
      await d.emit('kontras diubah', () => window.dispatchEvent(new CustomEvent('healty:contrast-changed', { detail: true })));
      await d.advance(60_000, 'sinkron 60 detik');
      await d.emit('fokus jendela', () => window.dispatchEvent(new Event('focus')));
      await clickEveryButton(d, 24);
    },
    afterUnmount: async () => {
      await vi.advanceTimersByTimeAsync(120_000);
      window.dispatchEvent(new Event('focus'));
    },
  },
  { name: 'tamu: /me gagal → ke halaman masuk', props: props(), play: async (d) => { await d.advance(0, 'peran gagal'); } },
  { name: 'dokter di rute pasien → dialihkan', props: props({ currentPath: '/app/pengingat' }), setup: () => { shellState.me = DOCTOR; }, play: async (d) => { await d.advance(0, 'peran dokter'); await clickEveryButton(d, 12); } },
  { name: 'admin di panel admin', props: props({ currentPath: '/admin' }), setup: () => { shellState.me = ADMIN; }, play: async (d) => { await d.advance(0, 'peran admin'); await clickEveryButton(d, 12); } },
  { name: 'pasien belum setuju → ke consent', props: props(), setup: () => { shellState.me = PATIENT; shellState.consentAccepted = false; }, play: async (d) => { await d.advance(0, 'cek persetujuan'); } },
  { name: 'pasien perlu onboarding profil', props: props({ currentPath: '/app' }), setup: () => { shellState.me = PATIENT; shellState.needsOnboarding = true; }, play: async (d) => { await d.advance(0, 'cek profil'); } },
  { name: 'tanpa navigasi dan kontras dari prop', props: props({ showNav: false, highContrast: true, className: 'x-test' }), play: async (d) => { await d.advance(0, 'selesai'); await clickEveryButton(d, 8); } },
  {
    name: 'journey aktif: penjaga navigasi, simpan SOAP gagal, batal, lanjut konteks',
    props: props({ currentPath: '/app/skrining' }),
    setup: () => { shellState.me = PATIENT; shellState.soapFails = true; writeActiveJourney(ACTIVE_JOURNEY); },
    play: async (d) => {
      await d.advance(0, 'peran dimuat');
      await clickEveryButton(d, 28);
    },
  },
  {
    // Cakupan SOS manual dipisah dari klik-per-indeks agar tidak bergantung pada urutan tombol lain.
    name: 'pasien: SOS manual dari shell terkirim',
    props: props(),
    setup: () => { shellState.me = PATIENT; },
    play: async (d) => {
      await d.advance(0, 'peran dimuat');
      await clickButtonText(d, '119 SOS', 'buka SOS');
      await clickButtonText(d, 'Kirim Sekarang', 'kirim SOS');
    },
  },
  {
    name: 'journey aktif: simpan SOAP berhasil lalu navigasi',
    props: props({ currentPath: '/app/skrining', onNavigate: undefined }),
    setup: () => { shellState.me = PATIENT; writeActiveJourney(ACTIVE_JOURNEY); },
    play: async (d) => {
      await d.advance(0, 'peran dimuat');
      await clickEveryButton(d, 28);
    },
  },
];

defineScreenSuite<AppShellProps>({
  area: 'app-shell',
  title: 'characterization AppShell',
  // Modul SOAP diimpor dinamis oleh layar; dimuat lebih dulu agar waktu resolusinya deterministik.
  loadScreen: async () => {
    await import('@/composition/soap');
    return (await import('@/presentation/shell/app-shell')).AppShell;
  },
  calls,
  reset: resetShell,
  install: installLocation,
  scenarios,
});
