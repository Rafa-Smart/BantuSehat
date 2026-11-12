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
    final today = DateTime(now.year, now.month, now.day);
    final days = daysRange > 0 ? daysRange : 7;
    final startDate = today.subtract(Duration(days: days - 1));

    final dailyPoints = <DailyAdherencePoint>[];
    final activeReminders = reminders.where((r) => r.isActive).toList();
    final expectedDailyDoses = activeReminders.fold<int>(
      0,
      (sum, r) => sum + r.scheduledTimes.length,
    );

    for (var i = 0; i < days; i++) {
      final currentDay = startDate.add(Duration(days: i));
      final dayLogs = logs.where((l) {
        final logDate = DateTime(l.recordedAt.year, l.recordedAt.month, l.recordedAt.day);
        return logDate.isAtSameMomentAs(currentDay);
      }).toList();

      final takenCount = dayLogs.where((l) => l.action == AdherenceAction.taken).length;
      final skippedCount = dayLogs.where((l) => l.action == AdherenceAction.skipped).length;
      final loggedTotal = takenCount + skippedCount;

      final scheduledForDay = loggedTotal > expectedDailyDoses
          ? loggedTotal
          : (expectedDailyDoses > 0 ? expectedDailyDoses : loggedTotal);

      dailyPoints.add(
        DailyAdherencePoint(
          date: currentDay,
          dayLabel: _getIndonesianDayLabel(currentDay.weekday),
          totalScheduled: scheduledForDay,
          totalTaken: takenCount,
          totalSkipped: skippedCount,
        ),
      );
    }

    final totalTaken = dailyPoints.fold<int>(0, (sum, p) => sum + p.totalTaken);
    final totalSkipped = dailyPoints.fold<int>(0, (sum, p) => sum + p.totalSkipped);
    final totalScheduled = dailyPoints.fold<int>(0, (sum, p) => sum + p.totalScheduled);

    final adherenceRate = totalScheduled > 0
        ? ((totalTaken / totalScheduled) * 100.0).clamp(0.0, 100.0)
        : 0.0;

    // Calculate streak: consecutive days with taken doses ending at current day (up to 90 days across full logs)
    var streak = 0;
    for (var d = 0; d < 90; d++) {
      final targetDay = today.subtract(Duration(days: d));
      final hasTaken = logs.any((l) {
        if (l.action != AdherenceAction.taken) return false;
        final logDate = DateTime(l.recordedAt.year, l.recordedAt.month, l.recordedAt.day);
        return logDate.isAtSameMomentAs(targetDay);
      });

      if (hasTaken) {
        streak++;
      } else if (targetDay.isBefore(today)) {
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
      gradeLabel = 'Sangat Baik (Patuh)';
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
