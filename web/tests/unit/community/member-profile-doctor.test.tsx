// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommunityMember } from '@/domain/entities/community';
import { MemberProfileScreen } from '@/presentation/community/member-profile-screen';

const api = vi.hoisted(() => ({
  getCommunityMember: vi.fn(),
  listCommunityMemberPosts: vi.fn(),
  communityRequest: vi.fn(),
}));

vi.mock('@/composition/community', () => ({
  ...api,
  communityJson: (method: string, body: unknown) => ({ method, body }),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const VIEWER: CommunityMember = { user_id: 'pat-1', display_name: 'Pasien', role: 'patient' };

function member(overrides: Partial<CommunityMember>): CommunityMember {
  return { user_id: 'doc-1', display_name: 'dr. Fajar', role: 'doctor', doctor_status: 'approved', specialty: 'Dokter Umum', ...overrides };
}

function setup(profile: CommunityMember, viewer: CommunityMember | null = VIEWER) {
  api.getCommunityMember.mockResolvedValue(profile);
  api.listCommunityMemberPosts.mockResolvedValue([]);
  api.communityRequest.mockImplementation(async (path: string) => {
    if (path === '/me') {
      if (!viewer) throw new Error('Belum masuk');
      return viewer;
    }
    return [];
  });
  return render(<MemberProfileScreen memberId={profile.user_id} />);
}

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe('MemberProfileScreen for doctors', () => {
  it('offers scheduling, hides Chat and explains why until a consultation is approved', async () => {
    setup(member({ chat_allowed: false }));

    const schedule = await screen.findByRole('link', { name: 'Jadwalkan konsultasi' });
    expect(schedule.getAttribute('href')).toBe('#jadwal-konsultasi');
    expect(screen.queryByRole('link', { name: /chat/i })).toBeNull();
    expect(screen.getByText(/Chat dengan dokter dibuka setelah janji konsultasi disetujui/)).toBeTruthy();
    expect(await screen.findByRole('heading', { name: 'Jadwal tersedia' })).toBeTruthy();
  });

  it('shows Chat once the server allows it', async () => {
    setup(member({ chat_allowed: true }));

    const chat = await screen.findByRole('link', { name: /chat/i });
    expect(chat.getAttribute('href')).toBe('/app/chats?to=doc-1');
    expect(screen.queryByText(/Chat dengan dokter dibuka setelah/)).toBeNull();
  });

  it('asks guests to sign in instead of showing the booking form', async () => {
    setup(member({}), null);

    const login = await screen.findByRole('link', { name: 'Masuk untuk menjadwalkan konsultasi' });
    expect(login.getAttribute('href')).toBe('/masuk?redirect=%2Fkomunitas%2Fanggota%2Fdoc-1');
  });
});

describe('MemberProfileScreen for regular members', () => {
  it('keeps the Chat button and has no scheduling section', async () => {
    setup({ user_id: 'pat-2', display_name: 'Anggota', role: 'patient' });

    expect(await screen.findByRole('link', { name: /chat/i })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Jadwalkan konsultasi' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Jadwal tersedia' })).toBeNull();
  });
});
