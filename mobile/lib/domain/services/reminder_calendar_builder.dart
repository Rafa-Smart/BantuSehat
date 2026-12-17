import '../entities/reminder_entity.dart';

/// Membangun isi berkas iCalendar (.ics) untuk pengingat aktif.
///
/// Port dari `web/src/domain/entities/reminder-calendar.ts` agar format
/// berkas sama di web dan mobile. Setiap jam minum/perawatan menjadi satu
/// VEVENT berulang harian (RRULE) sampai tanggal selesai, dengan durasi 15 menit.
String buildReminderCalendar(
  List<ReminderEntity> reminders, {
  DateTime Function()? now,
}) {
  final clock = now ?? DateTime.now;
  final events = <String>[];

  for (final reminder in reminders) {
    if (!reminder.isActive) continue;
    final description = _descriptionFor(reminder);
    final endDate = reminder.endDate;
    final until = endDate == null ? '' : ';UNTIL=${_dateOnly(endDate)}T235959Z';

    for (final time in reminder.scheduledTimes) {
      if (!ReminderEntity.isValidScheduledTime(time)) continue;
      final parts = time.split(':');
      final start = DateTime(
        reminder.startDate.year,
        reminder.startDate.month,
        reminder.startDate.day,
        int.parse(parts[0]),
        int.parse(parts[1]),
      );
      final end = start.add(const Duration(minutes: 15));

      events.add(
        [
          'BEGIN:VEVENT',
          'UID:${reminder.id}-$time@healty',
          'DTSTAMP:${_stamp(clock())}',
          'DTSTART:${_stamp(start)}',
          'DTEND:${_stamp(end)}',
          'RRULE:FREQ=DAILY$until',
          'SUMMARY:${_escape(reminder.title)}',
          'DESCRIPTION:${_escape(description)}',
          'END:VEVENT',
        ].join('\r\n'),
      );
    }
  }

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BantuSehat//Reminders//ID',
    ...events,
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

String _descriptionFor(ReminderEntity reminder) {
  final instructions = reminder.dosageInstructions?.trim() ?? '';
  return instructions.isEmpty ? 'Pengingat dari BantuSehat' : instructions;
}

/// Escape sesuai RFC 5545 untuk nilai teks (SUMMARY, DESCRIPTION).
String _escape(String value) => value
    .replaceAll('\\', '\\\\')
    .replaceAll('\n', '\\n')
    .replaceAll(',', '\\,')
    .replaceAll(';', '\\;');

/// Format UTC `yyyyMMddTHHmmssZ` seperti `toISOString()` di web.
String _stamp(DateTime local) {
  final utc = local.toUtc();
  return '${_pad(utc.year, 4)}${_pad(utc.month)}${_pad(utc.day)}'
      'T${_pad(utc.hour)}${_pad(utc.minute)}${_pad(utc.second)}Z';
}

String _dateOnly(DateTime value) =>
    '${_pad(value.year, 4)}${_pad(value.month)}${_pad(value.day)}';

String _pad(int value, [int width = 2]) => value.toString().padLeft(width, '0');
