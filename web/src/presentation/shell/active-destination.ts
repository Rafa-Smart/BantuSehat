const CONSULTATION_ROOT = '/app/konsultasi';
const DOCTOR_REQUESTS_PATH = '/app/dokter/permintaan';

/** Dokter tidak punya menu "Konsultasi"; ruang video yang ia buka dihitung sebagai bagian dari Permintaan Konsultasi. */
export function resolveNavPath(currentPath: string, isDoctorRole: boolean): string {
  const inConsultation = currentPath === CONSULTATION_ROOT || currentPath.startsWith(`${CONSULTATION_ROOT}/`);
  return isDoctorRole && inConsultation ? DOCTOR_REQUESTS_PATH : currentPath;
}

/** Menu aktif: cocok persis lebih dulu, lalu awalan terpanjang (agar /app/dokter tidak menutupi /app/dokter/permintaan). */
export function findActiveDestinationIndex(paths: ReadonlyArray<string | undefined>, currentPath: string): number {
  const exact = paths.indexOf(currentPath);
  if (exact >= 0) return exact;
  let best = 0;
  let bestLength = -1;
  paths.forEach((path, index) => {
    if (path && currentPath.startsWith(`${path}/`) && path.length > bestLength) {
      best = index;
      bestLength = path.length;
    }
  });
  return best;
}
