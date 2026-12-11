import { communityRequest } from '@/data/community/api/shared';

export interface CommunityMember {
  user_id: string;
  display_name: string;
  bio?: string;
  role: 'patient' | 'doctor_applicant' | 'doctor' | 'admin';
  doctor_status?: string;
  specialty?: string;
  verification_note?: string;
  has_proof?: boolean;
  viewer_is_following?: boolean;
  viewer_is_self?: boolean;
}

export function resolveRoleLandingPath(role?: CommunityMember['role'] | null): string {
  if (role === 'admin') return '/app/admin';
  if (role === 'doctor' || role === 'doctor_applicant') return '/app/dokter';
  return '/app';
}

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

export function inferPathRoleHint(path: string): CommunityMember['role'] | null {
  const clean = path.split('?')[0] || '';
  if (clean === '/app/admin' || clean.startsWith('/app/admin/')) return 'admin';
  if (clean === '/app/dokter' || clean.startsWith('/app/dokter/')) return 'doctor';
  return null;
}

/**
 * Strict POV route isolation policy:
 * - admin: only /app/admin, /komunitas, /app/pengaturan
 * - doctor / doctor_applicant: only /app/dokter, /app/chats, /app/konsultasi, /komunitas, /app/pengaturan
 * - patient: all patient routes except /app/admin (may still open /app/dokter?onboarding=1 to apply)
 */
export function isPathAllowedForRole(
  role: CommunityMember['role'] | null | undefined,
  path: string,
): boolean {
  const clean = path.split('?')[0] || '/app';
  if (!role || role === 'patient') {
    return clean !== '/app/admin' && !clean.startsWith('/app/admin/');
  }
  if (role === 'admin') {
    return (
      clean === '/app/admin' ||
      clean.startsWith('/app/admin/') ||
      clean === '/komunitas' ||
      clean.startsWith('/komunitas/') ||
      clean === '/app/pengaturan' ||
      clean.startsWith('/app/pengaturan/')
    );
  }
  // doctor or doctor_applicant
  return (
    clean === '/app/dokter' ||
    clean.startsWith('/app/dokter/') ||
    clean === '/app/chats' ||
    clean.startsWith('/app/chats/') ||
    clean === '/app/konsultasi' ||
    clean.startsWith('/app/konsultasi/') ||
    clean === '/komunitas' ||
    clean.startsWith('/komunitas/') ||
    clean === '/app/pengaturan' ||
    clean.startsWith('/app/pengaturan/')
  );
}

export function getCommunityMember(memberId: string): Promise<CommunityMember> {
  return communityRequest<CommunityMember>(`/members/${encodeURIComponent(memberId)}`);
}
