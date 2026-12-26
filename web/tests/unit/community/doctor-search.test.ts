import { describe, expect, it } from 'vitest';
import type { CommunityMember } from '@/domain/entities/community';
import { searchDoctors } from '@/domain/community/doctor-search';
import { tabAfterAction } from '@/domain/community/doctor-appointments';

const doc = (name: string, specialty: string | null, next: string | null = null): CommunityMember => ({
  user_id: name, display_name: name, role: 'doctor', doctor_status: 'approved', specialty, next_slot_at: next,
}) as CommunityMember;

describe('searchDoctors', () => {
  const list = [doc('dr. Budi', 'Penyakit Dalam'), doc('dr. Laras', 'Umum', '2026-12-26T09:00:00Z'), doc('dr. Adi', 'Anak', '2026-12-25T09:00:00Z')];

  it('mengurutkan jadwal terdekat lebih dulu', () => {
    expect(searchDoctors(list, '').map((d) => d.display_name)).toEqual(['dr. Adi', 'dr. Laras', 'dr. Budi']);
  });

  it('menyaring nama atau spesialisasi tanpa membedakan huruf besar', () => {
    expect(searchDoctors(list, 'DALAM').map((d) => d.display_name)).toEqual(['dr. Budi']);
    expect(searchDoctors(list, 'laras')).toHaveLength(1);
  });
});

describe('tabAfterAction', () => {
  it('janji diterima pindah ke Terkonfirmasi, lainnya ke Riwayat', () => {
    expect(tabAfterAction('confirm')).toBe('confirmed');
    expect(tabAfterAction('decline')).toBe('history');
    expect(tabAfterAction('complete')).toBe('history');
  });
});

describe('searchDoctors by username', () => {
  it('menemukan dokter lewat username', () => {
    const list = [{ ...doc('Anggota 75d1d1ef', 'wertyui'), username: 'udin1' }, doc('dr. Budi', 'Umum')];
    expect(searchDoctors(list, 'udin1').map((d) => d.display_name)).toEqual(['Anggota 75d1d1ef']);
  });
});
