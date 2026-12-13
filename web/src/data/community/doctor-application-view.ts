// Re-export kompatibilitas: logika murni pindah ke domain.
export {
  countApplicationsByStatus,
  filterDoctorApplications,
  REJECTED_NOTE_FALLBACK,
  resolveDoctorApplicationView,
  SUSPENDED_NOTE_FALLBACK,
  type DoctorApplicationFilter,
  type DoctorApplicationState,
  type DoctorApplicationView,
} from '@/domain/community/doctor-application-view';
