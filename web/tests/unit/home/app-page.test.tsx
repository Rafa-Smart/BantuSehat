import { describe, expect, it, vi } from 'vitest';
import AppPage from '@/app/app/page';
import { render } from '../helpers/render';

const { entry } = vi.hoisted(() => ({ entry: { ready: false } }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/composition/home', () => ({
  HomeDashboardRepositoryImpl: class {
    async getSummary() {
      return { activeRemindersCount: 0 };
    }
  },
}));
vi.mock('@/presentation/shell/use-shell-session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/presentation/shell/use-shell-session')>();
  return {
    ...actual,
    useShellRole: () => ({
      isEntryReady: entry.ready,
      isRoleLoading: !entry.ready,
      isPatientRole: entry.ready,
    }),
  };
});

describe('AppPage (/app)', () => {
  it('menampilkan skeleton dan menahan Beranda saat profil belum siap', async () => {
    entry.ready = false;
    const res = render(await AppPage());

    expect(res.html).toContain('Menyiapkan halaman Anda');
    expect(res.html).toContain('Memuat navigasi');
    expect(res.html).not.toContain('data-workspace-header');
  });

  it('menampilkan satu header Beranda dan satu agenda saat profil siap', async () => {
    entry.ready = true;
    const res = render(await AppPage());

    expect(res.html.match(/<h1(?:\s|>)/g)).toHaveLength(1);
    expect(res.html.match(/data-workspace-header/g)).toHaveLength(1);
    expect(res.html.match(/id="hc-agenda-panel"/g)).toHaveLength(1);
    expect(res.hasText('Mulai skrining')).toBe(true);
    expect(res.hasText('Fitur BantuSehat lainnya')).toBe(false);
    expect(res.hasText('RUANG KESEHATAN ANDA')).toBe(false);
  });
});
