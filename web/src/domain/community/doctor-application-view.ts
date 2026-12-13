/** Kartu status pengajuan dokter yang ditampilkan di dashboard dokter. */
export type DoctorApplicationView = 'form' | 'pending' | 'rejected' | 'suspended' | 'none';

export type DoctorApplicationFilter = 'pending' | 'rejected';

export const REJECTED_NOTE_FALLBACK = 'Periksa kembali dokumen STR/SIP Anda.';
export const SUSPENDED_NOTE_FALLBACK = 'Hubungi admin BantuSehat untuk informasi lebih lanjut.';

export interface DoctorApplicationState {
  view: DoctorApplicationView;
  note?: string;
}

export function resolveDoctorApplicationView(input: {
  role: string;
  doctorStatus: string | null | undefined;
  reapplying: boolean;
  note?: string | null;
}): DoctorApplicationState {
  const { role, doctorStatus, reapplying, note } = input;
  if (role !== 'doctor' && role !== 'admin' && (doctorStatus === 'none' || !doctorStatus || reapplying)) {
    return { view: 'form' };
  }
  if (role !== 'doctor_applicant') return { view: 'none' };
  if (doctorStatus === 'pending') return { view: 'pending' };
  if (doctorStatus === 'rejected') return { view: 'rejected', note: note || REJECTED_NOTE_FALLBACK };
  if (doctorStatus === 'suspended') return { view: 'suspended', note: note || SUSPENDED_NOTE_FALLBACK };
  return { view: 'none' };
}

export function filterDoctorApplications<T extends { doctor_status?: string | null }>(
  apps: T[],
  filter: DoctorApplicationFilter,
): T[] {
  return apps.filter((a) => a.doctor_status === filter);
}

export function countApplicationsByStatus<T extends { doctor_status?: string | null }>(
  apps: T[],
  status: string,
): number {
  return apps.filter((a) => a.doctor_status === status).length;
}
