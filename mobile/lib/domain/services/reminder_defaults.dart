/// Bawaan pengingat obat setara `scheduleLocalReminder` web
/// (`web/src/data/reminders/local-reminder-store.ts`).
const defaultReminderTime = '08:00';

/// Jam kosong jadi 08:00, seperti web.
List<String> resolveReminderTimes(List<String> times) =>
    times.isEmpty ? const [defaultReminderTime] : List.unmodifiable(times);

/// Tanggal mulai bawaan adalah hari ini (tanggal lokal, tanpa jam).
DateTime resolveReminderStartDate(DateTime? startDate, DateTime now) =>
    startDate ?? DateTime(now.year, now.month, now.day);
