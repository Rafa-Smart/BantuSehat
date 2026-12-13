import { communityRequest } from '@/data/community/api/shared';
import type { CommunityMember } from '@/domain/entities/community';

export type { CommunityMember } from '@/domain/entities/community';
export { inferPathRoleHint, isPathAllowedForRole, resolveRoleLandingPath } from '@/domain/community/member-roles';

const ROLE_CACHE_KEY = 'healty_member_role_v1';

export function readCachedMemberRole(): CommunityMember['role'] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(ROLE_CACHE_KEY);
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
    window.sessionStorage.setItem(ROLE_CACHE_KEY, role);
  } catch {
    // Abaikan jika sessionStorage diblokir.
  }
}

export function clearCachedMemberRole(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(ROLE_CACHE_KEY);
  } catch {
    // Abaikan jika sessionStorage diblokir.
  }
}

export function getCommunityMember(memberId: string): Promise<CommunityMember> {
  return communityRequest<CommunityMember>(`/members/${encodeURIComponent(memberId)}`);
}
