import type { CommunityMember } from '@/domain/entities/community';

export function resolveRoleLandingPath(role?: CommunityMember['role'] | null): string {
  if (role === 'admin') return '/app/admin';
  if (role === 'doctor' || role === 'doctor_applicant') return '/app/dokter';
  return '/app';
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
