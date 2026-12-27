import { activeAccountId } from '@/data/storage/account-scope';
import { communityRequest } from '@/data/community/api/shared';
import type { CommunityMember } from '@/domain/entities/community';
import { clearSessionGate } from '@/data/session/session-gate';

export type { CommunityMember } from '@/domain/entities/community';
export { inferPathRoleHint, isPathAllowedForRole, resolveRoleLandingPath } from '@/domain/community/member-roles';

const ROLE_CACHE_KEY = 'healty_member_role_v1';
const DOCTOR_INTENT_KEY = 'healty_doctor_intent_v1';

/** Peran disimpan per akun aktif: pindah akun tidak membawa peran akun sebelumnya. */
function roleCacheKey(): string {
  const userId = activeAccountId();
  return userId ? `${ROLE_CACHE_KEY}:${userId}` : ROLE_CACHE_KEY;
}

export function readCachedMemberRole(): CommunityMember['role'] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(roleCacheKey());
    if (raw === 'patient' || raw === 'doctor' || raw === 'doctor_applicant' || raw === 'admin') {
      return raw;
    }
  } catch {
    // Abaikan jika sessionStorage tidak tersedia.
  }
  return null;
}

export function writeCachedMemberRole(role: CommunityMember['role']): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(roleCacheKey(), role);
  } catch {
    // Abaikan jika sessionStorage diblokir.
  }
}

export function clearCachedMemberRole(): void {
  // Ganti akun / keluar: gerbang sesi ikut kedaluwarsa.
  clearSessionGate();
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(roleCacheKey());
  } catch {
    // Abaikan jika sessionStorage diblokir.
  }
}

/** Niat menjadi dokter dipilih saat masuk; bertahan selama tab terbuka sampai pengajuan dikirim atau keluar. */
export function readDoctorIntent(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(DOCTOR_INTENT_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeDoctorIntent(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(DOCTOR_INTENT_KEY, '1');
  } catch {
    // Abaikan jika sessionStorage diblokir.
  }
}

export function clearDoctorIntent(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(DOCTOR_INTENT_KEY);
  } catch {
    // Abaikan jika sessionStorage diblokir.
  }
}

export function getCommunityMember(memberId: string): Promise<CommunityMember> {
  return communityRequest<CommunityMember>(`/members/${encodeURIComponent(memberId)}`);
}

/** Ganti foto profil sendiri; server menyimpan dan menggantikan foto lama. */
export function uploadAvatar(photo: File): Promise<{ avatar_url: string }> {
  const form = new FormData();
  form.append('photo', photo);
  return communityRequest<{ avatar_url: string }>('/me/avatar', { method: 'POST', body: form });
}
