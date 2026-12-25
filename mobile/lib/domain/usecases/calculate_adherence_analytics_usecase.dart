import '../entities/adherence_analytics_entity.dart';
import '../entities/adherence_log_entity.dart';
import '../entities/reminder_entity.dart';

class CalculateAdherenceAnalyticsUseCase {
  const CalculateAdherenceAnalyticsUseCase();

  AdherenceAnalyticsEntity execute({
    required List<ReminderEntity> reminders,
    required List<AdherenceLogEntity> logs,
    int daysRange = 7,
    DateTime? referenceDate,
  }) {
    if (reminders.isEmpty && logs.isEmpty) {
      return AdherenceAnalyticsEntity.empty();
    }

    final now = referenceDate ?? DateTime.now();
    final today = _dateOnly(now);
    final days = daysRange > 0 ? daysRange : 7;
    final startDate = today.subtract(Duration(days: days - 1));
    final activeReminders = reminders.where((item) => item.isActive).toList();
    final dailyPoints = <DailyAdherencePoint>[];

    for (var offset = 0; offset < days; offset++) {
      final day = startDate.add(Duration(days: offset));
      final expectedSlots = _expectedSlots(activeReminders, day, now);
      final actions = _latestActionsForDay(logs, day, expectedSlots);
      final taken = actions.values
          .where((action) => action == AdherenceAction.taken)
          .length;
      final skipped = actions.values
          .where((action) => action == AdherenceAction.skipped)
          .length;

      dailyPoints.add(
        DailyAdherencePoint(
          date: day,
          dayLabel: _getIndonesianDayLabel(day.weekday),
          totalScheduled: expectedSlots.length,
          totalTaken: taken,
          totalSkipped: skipped,
        ),
      );
    }

    final totalTaken = dailyPoints.fold<int>(
      0,
      (sum, point) => sum + point.totalTaken,
    );
    final totalSkipped = dailyPoints.fold<int>(
      0,
      (sum, point) => sum + point.totalSkipped,
    );
    final totalScheduled = dailyPoints.fold<int>(
      0,
      (sum, point) => sum + point.totalScheduled,
    );
    final adherenceRate = totalScheduled > 0
        ? ((totalTaken / totalScheduled) * 100.0).clamp(0.0, 100.0)
        : 0.0;

    // A streak day requires every dose due that day to be recorded as taken.
    // Future doses today do not break an ongoing streak before they are due.
    var streak = 0;
    final dueToday = _expectedSlots(activeReminders, today, now);
    final firstOffset = dueToday.isEmpty ? 1 : 0;
    for (var offset = firstOffset; offset < 90; offset++) {
      final day = today.subtract(Duration(days: offset));
      final expected = _expectedSlots(activeReminders, day, now);
      if (expected.isEmpty) break;
      final actions = _latestActionsForDay(logs, day, expected);
      if (expected.every((slot) => actions[slot] == AdherenceAction.taken)) {
        streak++;
      } else {
        break;
      }
    }

    final AdherenceGrade grade;
    final String gradeLabel;
    if (totalScheduled == 0) {
      grade = AdherenceGrade.noData;
      gradeLabel = 'Belum Ada Jadwal';
    } else if (adherenceRate >= 80.0) {
      grade = AdherenceGrade.excellent;
      gradeLabel = 'Sangat Baik, Selalu Tepat Jadwal';
    } else if (adherenceRate >= 60.0) {
      grade = AdherenceGrade.good;
      gradeLabel = 'Cukup Baik';
    } else {
      grade = AdherenceGrade.needsAttention;
      gradeLabel = 'Perlu Ditingkatkan';
    }

    return AdherenceAnalyticsEntity(
      totalScheduled: totalScheduled,
      totalTaken: totalTaken,
      totalSkipped: totalSkipped,
      adherenceRate: double.parse(adherenceRate.toStringAsFixed(1)),
      streakDays: streak,
      grade: grade,
      gradeLabel: gradeLabel,
      dailyPoints: dailyPoints,
    );
  }

  Set<String> _expectedSlots(
    List<ReminderEntity> reminders,
    DateTime day,
    DateTime now,
  ) {
    final slots = <String>{};
    final today = _dateOnly(now);
    for (final reminder in reminders) {
      final start = _dateOnly(reminder.startDate);
      final end = reminder.endDate == null
          ? null
          : _dateOnly(reminder.endDate!);
      if (day.isBefore(start) || (end != null && day.isAfter(end))) continue;
      for (final time in reminder.scheduledTimes) {
        if (!ReminderEntity.isValidScheduledTime(time)) continue;
        if (!day.isAtSameMomentAs(today) || _timeHasPassed(time, now)) {
          slots.add('${reminder.id}|$time');
        }
      }
    }
    return slots;
  }

  Map<String, AdherenceAction> _latestActionsForDay(
    List<AdherenceLogEntity> logs,
    DateTime day,
    Set<String> expectedSlots,
  ) {
    final latestTimes = <String, DateTime>{};
    final actions = <String, AdherenceAction>{};
    for (final log in logs) {
      if (!_dateOnly(log.recordedAt).isAtSameMomentAs(day)) continue;
      final slot = '${log.reminderId}|${log.scheduledTime}';
      if (!expectedSlots.contains(slot)) continue;
      final previous = latestTimes[slot];
      if (previous == null || log.recordedAt.isAfter(previous)) {
        latestTimes[slot] = log.recordedAt;
        actions[slot] = log.action;
      }
    }
    return actions;
  }

  DateTime _dateOnly(DateTime value) =>
      DateTime(value.year, value.month, value.day);

  bool _timeHasPassed(String value, DateTime now) {
    final parts = value.split(':');
    if (parts.length != 2) return false;
    final hour = int.tryParse(parts[0]);
    final minute = int.tryParse(parts[1]);
    if (hour == null ||
        minute == null ||
        hour < 0 ||
        hour > 23 ||
        minute < 0 ||
        minute > 59) {
      return false;
    }
    return hour * 60 + minute <= now.hour * 60 + now.minute;
  }

  String _getIndonesianDayLabel(int weekday) {
    switch (weekday) {
      case DateTime.monday:
        return 'Sen';
      case DateTime.tuesday:
        return 'Sel';
      case DateTime.wednesday:
        return 'Rab';
      case DateTime.thursday:
        return 'Kam';
      case DateTime.friday:
        return 'Jum';
      case DateTime.saturday:
        return 'Sab';
      case DateTime.sunday:
        return 'Min';
      default:
        return '';
    }
  }
}
