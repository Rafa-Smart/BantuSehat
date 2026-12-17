import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/reminder_entity.dart';
import 'package:healty_mobile/domain/services/reminder_calendar_builder.dart';

ReminderEntity _reminder({
  String id = 'r1',
  String title = 'Metformin, 500 mg; sesudah makan',
  List<String> times = const ['07:00', '19:00'],
  DateTime? endDate,
  bool isActive = true,
  String? dosageInstructions,
}) {
  return ReminderEntity(
    id: id,
    patientId: 'p1',
    title: title,
    type: ReminderType.medication,
    dosageInstructions: dosageInstructions,
    scheduledTimes: times,
    startDate: DateTime(2026, 3, 1),
    endDate: endDate,
    isActive: isActive,
    updatedAt: DateTime.utc(2026, 3, 1),
  );
}

void main() {
  final fixedNow = DateTime.utc(2026, 3, 1, 0, 0, 0);

  test('emits one daily VEVENT per scheduled time for active reminders', () {
    final ics = buildReminderCalendar([_reminder()], now: () => fixedNow);

    expect(ics, startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
    expect(ics, endsWith('END:VCALENDAR\r\n'));
    expect('BEGIN:VEVENT'.allMatches(ics).length, 2);
    expect(ics, contains('UID:r1-07:00@healty'));
    expect(ics, contains('UID:r1-19:00@healty'));
    expect(ics, contains('RRULE:FREQ=DAILY\r\n'));
  });

  test('stamps use UTC and start at the local scheduled time', () {
    final ics = buildReminderCalendar([
      _reminder(times: const ['07:30']),
    ], now: () => fixedNow);

    expect(ics, contains('DTSTAMP:20260301T000000Z'));
    final local = DateTime(2026, 3, 1, 7, 30);
    final expectedStart = local.toUtc();
    final expected =
        '${expectedStart.year.toString().padLeft(4, '0')}'
        '${expectedStart.month.toString().padLeft(2, '0')}'
        '${expectedStart.day.toString().padLeft(2, '0')}'
        'T${expectedStart.hour.toString().padLeft(2, '0')}'
        '${expectedStart.minute.toString().padLeft(2, '0')}00Z';
    expect(ics, contains('DTSTART:$expected'));
  });

  test('escapes summary text per RFC 5545', () {
    final ics = buildReminderCalendar([
      _reminder(title: 'A,B;C\\D'),
    ], now: () => fixedNow);

    expect(ics, contains(r'SUMMARY:A\,B\;C\\D'));
  });

  test('uses dosage instructions as description and a fallback when empty', () {
    final withInstructions = buildReminderCalendar([
      _reminder(dosageInstructions: ' 1 tablet '),
    ], now: () => fixedNow);
    final withoutInstructions = buildReminderCalendar([
      _reminder(dosageInstructions: '   '),
    ], now: () => fixedNow);

    expect(withInstructions, contains('DESCRIPTION:1 tablet'));
    expect(
      withoutInstructions,
      contains('DESCRIPTION:Pengingat dari BantuSehat'),
    );
  });

  test('adds UNTIL for reminders with an end date', () {
    final ics = buildReminderCalendar([
      _reminder(endDate: DateTime(2026, 3, 14)),
    ], now: () => fixedNow);

    expect(ics, contains('RRULE:FREQ=DAILY;UNTIL=20260314T235959Z'));
  });

  test('skips inactive reminders and invalid times', () {
    final ics = buildReminderCalendar([
      _reminder(id: 'off', isActive: false),
      _reminder(id: 'bad', times: const ['25:00', 'xx']),
    ], now: () => fixedNow);

    expect(ics.contains('BEGIN:VEVENT'), isFalse);
    expect(ics, contains('BEGIN:VCALENDAR'));
    expect(ics, contains('END:VCALENDAR'));
  });
}
