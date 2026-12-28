import '../entities/community_entities.dart';

/// Kategori janji di menu Permintaan dokter (sama dengan tab di web).
enum DoctorAppointmentTab { requested, confirmed, history }

const _historyStatuses = {'completed', 'declined', 'cancelled', 'no_show'};

bool appointmentInTab(AppointmentEntity a, DoctorAppointmentTab tab) =>
    switch (tab) {
      DoctorAppointmentTab.requested => a.status == 'requested',
      DoctorAppointmentTab.confirmed => a.status == 'confirmed',
      DoctorAppointmentTab.history => _historyStatuses.contains(a.status),
    };

List<AppointmentEntity> filterDoctorAppointments(
  List<AppointmentEntity> all,
  DoctorAppointmentTab tab,
) => [
  for (final a in all)
    if (appointmentInTab(a, tab)) a,
];

int countDoctorAppointments(
  List<AppointmentEntity> all,
  DoctorAppointmentTab tab,
) => all.where((a) => appointmentInTab(a, tab)).length;

/// Tab tempat janji berada setelah tindakan, agar kartunya tidak "hilang" dari tab yang dibuka.
DoctorAppointmentTab tabAfterDoctorAction(String action) => action == 'confirm'
    ? DoctorAppointmentTab.confirmed
    : DoctorAppointmentTab.history;
