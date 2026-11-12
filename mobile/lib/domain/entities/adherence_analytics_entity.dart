class DailyAdherencePoint {
  final DateTime date;
  final String dayLabel; // e.g. "Sen", "Sel", "Rab", etc.
  final int totalScheduled;
  final int totalTaken;
  final int totalSkipped;

  const DailyAdherencePoint({
    required this.date,
    required this.dayLabel,
    required this.totalScheduled,
    required this.totalTaken,
    required this.totalSkipped,
  });

  double get rate {
    if (totalScheduled == 0) return 0.0;
    return (totalTaken / totalScheduled).clamp(0.0, 1.0);
  }

  bool get isPerfect => totalScheduled > 0 && totalTaken >= totalScheduled;
}

enum AdherenceGrade {
  excellent, // >= 80%
  good,      // 60% - 79%
  needsAttention, // < 60%
  noData,
}

class AdherenceAnalyticsEntity {
  final int totalScheduled;
  final int totalTaken;
  final int totalSkipped;
  final double adherenceRate; // 0.0 - 100.0
  final int streakDays;
  final AdherenceGrade grade;
  final String gradeLabel;
  final List<DailyAdherencePoint> dailyPoints;

  const AdherenceAnalyticsEntity({
    required this.totalScheduled,
    required this.totalTaken,
    required this.totalSkipped,
    required this.adherenceRate,
    required this.streakDays,
    required this.grade,
    required this.gradeLabel,
    required this.dailyPoints,
  });

  factory AdherenceAnalyticsEntity.empty() {
    return const AdherenceAnalyticsEntity(
      totalScheduled: 0,
      totalTaken: 0,
      totalSkipped: 0,
      adherenceRate: 0.0,
      streakDays: 0,
      grade: AdherenceGrade.noData,
      gradeLabel: 'Belum Ada Jadwal',
      dailyPoints: [],
    );
  }
}
