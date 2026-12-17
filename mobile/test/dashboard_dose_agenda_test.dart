import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/reminder_entity.dart';
import 'package:healty_mobile/presentation/widgets/home/dashboard_dose_agenda.dart';

ReminderEntity _reminder({
  String id = 'r1',
  List<String> times = const ['08:00', '20:00'],
  DateTime? endDate,
}) => ReminderEntity(
  id: id,
  patientId: 'p1',
  title: 'Metformin',
  type: ReminderType.medication,
  scheduledTimes: times,
  startDate: DateTime(2026, 12, 1),
  endDate: endDate,
  updatedAt: DateTime(2026, 12, 1),
  isActive: true,
  source: ReminderSource.manual,
  synced: true,
);

bool _none(String _, String _, DateTime _) => false;

void main() {
  final today = DateTime(2026, 12, 17);
  final noon = DateTime(2026, 12, 17, 12, 30);

  test('dosis hari ini yang sudah lewat jam dan belum diminum terlewat (kuning)', () {
    final rows = buildDayAgenda(
      date: today,
      now: noon,
      reminders: [_reminder()],
      appointments: const [],
      isTaken: _none,
    );
    final morning = rows.firstWhere((row) => row.time == '08:00');
    expect(morning.isOverdue, isTrue);
    expect(morning.canMarkTaken, isTrue);
    expect(rows.firstWhere((row) => row.time == '20:00').isOverdue, isFalse);
    expect(countOverdue(rows), 1);
  });

  test('setelah dicatat diminum, tanda kuning hilang', () {
    final rows = buildDayAgenda(
      date: today,
      now: noon,
      reminders: [_reminder()],
      appointments: const [],
      isTaken: (id, time, _) => time == '08:00',
    );
    expect(countOverdue(rows), 0);
    expect(rows.firstWhere((row) => row.time == '08:00').isTaken, isTrue);
  });

  test('hari lain tidak pernah terlewat, hanya hari ini', () {
    final rows = buildDayAgenda(
      date: today.add(const Duration(days: 1)),
      now: noon,
      reminders: [_reminder()],
      appointments: const [],
      isTaken: _none,
    );
    expect(countOverdue(rows), 0);
    expect(rows.every((row) => row.status == DashboardAgendaStatus.upcoming), isTrue);
  });

  test('pengingat yang sudah berakhir tidak masuk agenda', () {
    final rows = buildDayAgenda(
      date: today,
      now: noon,
      reminders: [_reminder(endDate: DateTime(2026, 12, 10))],
      appointments: const [],
      isTaken: _none,
    );
    expect(rows, isEmpty);
  });

  test('jam yang belum tiba tidak terlewat', () {
    final rows = buildDayAgenda(
      date: today,
      now: DateTime(2026, 12, 17, 7, 0),
      reminders: [_reminder(times: const ['08:00'])],
      appointments: const [],
      isTaken: _none,
    );
    expect(rows.single.status, DashboardAgendaStatus.upcoming);
    expect(countOverdue(rows), 0);
  });
}
