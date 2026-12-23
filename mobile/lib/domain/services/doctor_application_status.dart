/// Kartu status pengajuan dokter (port `resolveDoctorApplicationView` web).
enum DoctorApplicationView { form, pending, rejected, suspended, none }

const rejectedNoteFallback = 'Periksa kembali dokumen STR/SIP Anda.';
const suspendedNoteFallback =
    'Hubungi admin BantuSehat untuk informasi lebih lanjut.';

class DoctorApplicationState {
  const DoctorApplicationState(this.view, {this.note});
  final DoctorApplicationView view;
  final String? note;

  Map<String, dynamic> toParityJson() => {'view': view.name, 'note': ?note};
}

String _orFallback(String? note, String fallback) =>
    note == null || note.isEmpty ? fallback : note;

DoctorApplicationState resolveDoctorApplicationView({
  required String role,
  String? doctorStatus,
  required bool reapplying,
  String? note,
}) {
  final noStatus =
      doctorStatus == null || doctorStatus.isEmpty || doctorStatus == 'none';
  if (role != 'doctor' && role != 'admin' && (noStatus || reapplying)) {
    return const DoctorApplicationState(DoctorApplicationView.form);
  }
  if (role != 'doctor_applicant') {
    return const DoctorApplicationState(DoctorApplicationView.none);
  }
  return switch (doctorStatus) {
    'pending' => const DoctorApplicationState(DoctorApplicationView.pending),
    'rejected' => DoctorApplicationState(
      DoctorApplicationView.rejected,
      note: _orFallback(note, rejectedNoteFallback),
    ),
    'suspended' => DoctorApplicationState(
      DoctorApplicationView.suspended,
      note: _orFallback(note, suspendedNoteFallback),
    ),
    _ => const DoctorApplicationState(DoctorApplicationView.none),
  };
}

/// Filter tab pengajuan admin: 'pending' | 'rejected'.
List<T> filterDoctorApplications<T>(
  List<T> apps,
  String filter,
  String Function(T) statusOf,
) => apps.where((a) => statusOf(a) == filter).toList();

int countApplicationsByStatus<T>(
  List<T> apps,
  String status,
  String Function(T) statusOf,
) => apps.where((a) => statusOf(a) == status).length;
