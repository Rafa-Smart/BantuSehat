// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CommunityMember } from '@/domain/entities/community';
import { CommunityDoctorDirectory } from '@/presentation/community/community-doctor-directory';
import type { CommunityScreenState } from '@/presentation/community/use-community-screen';

function doctor(id: string, name: string, nextSlotAt: string | null): CommunityMember {
  return { user_id: id, display_name: name, role: 'doctor', specialty: 'Dokter Umum', next_slot_at: nextSlotAt };
}

function renderDirectory(doctors: CommunityMember[]) {
  const screenState = {
    feed: { me: null, doctors },
    rail: { openDoctor: vi.fn(), followDoctor: vi.fn() },
  } as unknown as CommunityScreenState;
  return render(<CommunityDoctorDirectory screen={screenState} />);
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 14, 10), toFake: ['Date'] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('shows the nearest free slot or "Belum ada jadwal" for each doctor', () => {
  renderDirectory([
    doctor('a', 'dr. Aulia', new Date(2026, 11, 15, 9).toISOString()),
    doctor('b', 'dr. Bayu', null),
  ]);

  expect(screen.getByText('Terdekat: Besok 09:00')).toBeTruthy();
  expect(screen.getByText('Belum ada jadwal')).toBeTruthy();
});
