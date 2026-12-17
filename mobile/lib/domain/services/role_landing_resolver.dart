/// Tujuan layar setelah masuk, mengikuti web (`resolveRoleLandingPath`).
enum RoleLanding { patient, doctor, admin }

/// Memetakan peran komunitas ke tujuan awal:
/// admin → dashboard admin, doctor/doctor_applicant → dashboard dokter,
/// selain itu → beranda pasien.
RoleLanding resolveRoleLanding(String? role) {
  switch (role) {
    case 'admin':
      return RoleLanding.admin;
    case 'doctor':
    case 'doctor_applicant':
      return RoleLanding.doctor;
    default:
      return RoleLanding.patient;
  }
}

/// Peran server baru menjadi `doctor_applicant` setelah formulir pengajuan dikirim.
/// Sebelum itu, pasien yang memilih "Dokter" saat masuk diperlakukan sebagai calon dokter
/// agar mendapat portal dokter, bukan wizard profil medis pasien (setara web).
String resolveEffectiveRole(String role, {required bool wantsDoctor}) =>
    role == 'patient' && wantsDoctor ? 'doctor_applicant' : role;
