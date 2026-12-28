import '../../../domain/entities/community_entities.dart';
import '../../../domain/entities/reminder_entity.dart';

/// Status satu agenda di beranda. Hanya [overdue] yang diberi tanda kuning.
enum DashboardAgendaStatus { taken, overdue, upcoming, appointment }

/// Satu baris agenda (jadwal obat atau konsultasi) pada tanggal tertentu.
class DashboardAgendaItem {
  const DashboardAgendaItem({
    required this.title,
    required this.time,
    required this.status,
    required this.isToday,
    this.reminderId,
    this.timeReached = true,
  });

  final String title;
  final String time;
  final DashboardAgendaStatus status;
  final bool isToday;

  /// Null untuk konsultasi; dosis selalu punya id pengingat.
  final String? reminderId;

  /// False bila jam minum hari ini belum tiba; tombol "Sudah diminum" terkunci sampai saatnya.
  final bool timeReached;

  bool get isAppointment => status == DashboardAgendaStatus.appointment;
  bool get isTaken => status == DashboardAgendaStatus.taken;
  bool get isOverdue => status == DashboardAgendaStatus.overdue;

  /// Dosis hari ini yang belum dicatat dan bisa ditandai dari beranda.
  bool get canMarkTaken =>
      isToday &&
      reminderId != null &&
      !isTaken &&
      !isAppointment &&
      timeReached;

  /// Dosis hari ini yang belum waktunya: tombol tampil tetapi tidak bisa ditekan.
  bool get isWaiting =>
      isToday &&
      reminderId != null &&
      !isTaken &&
      !isAppointment &&
      !timeReached;
}

/// Menyusun agenda satu tanggal. Fungsi murni: waktu [now] dan pencatatan dosis
/// ([isTaken]) diberikan dari luar agar mudah diuji dan selalu terbaru.
List<DashboardAgendaItem> buildDayAgenda({
  required DateTime date,
  required DateTime now,
  required List<ReminderEntity> reminders,
  required List<AppointmentEntity> appointments,
  required bool Function(String reminderId, String time, DateTime date) isTaken,
}) {
  final isToday = _isSameDay(date, now);
  final rows = <DashboardAgendaItem>[
    ..._doseRows(date, now, isToday, reminders, isTaken),
    ..._appointmentRows(date, appointments),
  ]..sort((a, b) => a.time.compareTo(b.time));
  return rows;
}

/// Jumlah dosis hari ini yang sudah lewat jam minumnya dan belum dicatat.
int countOverdue(List<DashboardAgendaItem> items) =>
    items.where((item) => item.isOverdue).length;

Iterable<DashboardAgendaItem> _doseRows(
  DateTime date,
  DateTime now,
  bool isToday,
  List<ReminderEntity> reminders,
  bool Function(String, String, DateTime) isTaken,
) sync* {
  for (final reminder in reminders) {
    if (!_isActiveOn(reminder, date)) continue;
    for (final time in reminder.scheduledTimes) {
      if (!ReminderEntity.isValidScheduledTime(time)) continue;
      final taken = isTaken(reminder.id, time, date);
      yield DashboardAgendaItem(
        title: reminder.title,
        time: time,
        reminderId: reminder.id,
        isToday: isToday,
        timeReached: !isToday || _minutesOf(time) <= now.hour * 60 + now.minute,
        status: _doseStatus(taken, isToday, time, now),
      );
    }
  }
}

DashboardAgendaStatus _doseStatus(
  bool taken,
  bool isToday,
  String time,
  DateTime now,
) {
  if (taken) return DashboardAgendaStatus.taken;
  if (isToday && _minutesOf(time) < now.hour * 60 + now.minute) {
    return DashboardAgendaStatus.overdue;
  }
  return DashboardAgendaStatus.upcoming;
}

Iterable<DashboardAgendaItem> _appointmentRows(
  DateTime date,
  List<AppointmentEntity> appointments,
) sync* {
  for (final appointment in appointments) {
    final slot = appointment.slot;
    if (appointment.status != 'confirmed' || slot == null) continue;
    final start = DateTime.tryParse(slot.startsAt)?.toLocal();
    if (start == null || !_isSameDay(start, date)) continue;
    yield DashboardAgendaItem(
      title: appointment.doctorName == null
          ? 'Konsultasi Online'
          : 'Konsultasi ${appointment.doctorName}',
      time: _hhmm(start),
      status: DashboardAgendaStatus.appointment,
      isToday: _isSameDay(start, DateTime.now()),
    );
  }
}

bool _isActiveOn(ReminderEntity reminder, DateTime date) {
  final day = _dayOnly(date);
  if (day.isBefore(_dayOnly(reminder.startDate))) return false;
  final end = reminder.endDate;
  return end == null || !day.isAfter(_dayOnly(end));
}

DateTime _dayOnly(DateTime value) =>
    DateTime(value.year, value.month, value.day);

bool _isSameDay(DateTime a, DateTime b) =>
    a.year == b.year && a.month == b.month && a.day == b.day;

int _minutesOf(String hhmm) {
  final parts = hhmm.split(':');
  return int.parse(parts[0]) * 60 + int.parse(parts[1]);
}

String _hhmm(DateTime value) =>
    '${value.hour.toString().padLeft(2, '0')}:${value.minute.toString().padLeft(2, '0')}';
