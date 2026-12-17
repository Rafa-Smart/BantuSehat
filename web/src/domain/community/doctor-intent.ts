import type { CommunityMember } from '@/domain/entities/community';
import { resolveRoleLandingPath } from '@/domain/community/member-roles';

/** Formulir pengajuan dokter; dibuka untuk pengguna yang memilih peran dokter saat masuk. */
export const DOCTOR_APPLY_PATH = '/app/dokter?onboarding=1';

type MemberRole = CommunityMember['role'];

/**
 * Peran server baru berubah menjadi `doctor_applicant` setelah formulir pengajuan dikirim.
 * Sebelum itu, pengguna yang memilih "Dokter" saat masuk diperlakukan sebagai calon dokter
 * agar mendapat portal dokter (bukan persetujuan privasi dan wizard profil medis pasien).
 */
export function resolveEffectiveRole(
  role: MemberRole | null | undefined,
  wantsDoctor: boolean,
): MemberRole | null {
  if (!role) return null;
  return role === 'patient' && wantsDoctor ? 'doctor_applicant' : role;
}

/** Tujuan setelah masuk dengan email: peran server menang, niat dokter hanya untuk pasien. */
export function resolveLoginLandingPath(role: MemberRole | null | undefined, wantsDoctor: boolean): string {
  const effective = resolveEffectiveRole(role, wantsDoctor);
  return effective === 'doctor_applicant' && role === 'patient'
    ? DOCTOR_APPLY_PATH
    : resolveRoleLandingPath(effective);
}

/** Tujuan sebelum peran server diketahui (Google, pendaftaran): hanya mengganti tujuan bawaan `/app`. */
export function resolveLoginRedirect(redirectTo: string, chosenRole: 'patient' | 'doctor'): string {
  return redirectTo === '/app' && chosenRole === 'doctor' ? DOCTOR_APPLY_PATH : redirectTo;
}
