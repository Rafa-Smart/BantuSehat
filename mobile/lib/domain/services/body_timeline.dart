import '../entities/health_measurement_entity.dart';

/// Linimasa Tubuh: catatan tubuh per hari dengan status harian berbasis aturan
/// (setara `body-timeline.ts` web).
enum DayStatus {
  baik('Baik'),
  perhatian('Perlu perhatian'),
  segera('Segera periksa');

  final String label;
  const DayStatus(this.label);
}

const bodyTimelineInstruments = [
  'blood_pressure_log',
  'glucose_log',
  'anthropometry',
  'body_temperature',
  'spo2_log',
  'sleep_log',
  'heart_rate_ppg',
];

class TimelineEntry {
  final String id;
  final String time;
  final String headline;
  final String meaning;
  final DayStatus status;
  const TimelineEntry(
    this.id,
    this.time,
    this.headline,
    this.meaning,
    this.status,
  );
}

class TimelineDay {
  final String date;
  final DayStatus status;
  final String summary;
  final List<TimelineEntry> entries;
  const TimelineDay(this.date, this.status, this.summary, this.entries);
}

DayStatus _statusOf(String? level) => switch (level) {
  'segera' => DayStatus.segera,
  'perhatian' => DayStatus.perhatian,
  _ => DayStatus.baik,
};

String _two(int n) => n.toString().padLeft(2, '0');

String _summary(DayStatus status, List<TimelineEntry> entries) {
  if (status == DayStatus.baik) {
    return 'Semua ${entries.length} catatan hari ini dalam batas baik.';
  }
  final flagged = entries.where((e) => e.status != DayStatus.baik).toList();
  final names = flagged.take(2).map((e) => e.headline).join('; ');
  return status == DayStatus.segera
      ? 'Ada catatan yang perlu segera diperiksakan: $names.'
      : '${flagged.length} dari ${entries.length} catatan perlu diperhatikan: $names.';
}

List<TimelineDay> buildBodyTimeline(Iterable<HealthMeasurementEntity> records) {
  final byDay = <String, List<TimelineEntry>>{};
  for (final r in records) {
    final t = r.measuredAt.toLocal();
    final key = '${t.year}-${_two(t.month)}-${_two(t.day)}';
    final i = r.interpretation;
    byDay
        .putIfAbsent(key, () => [])
        .add(
          TimelineEntry(
            r.id,
            '${_two(t.hour)}:${_two(t.minute)}',
            i?['result'] ?? r.instrumentId,
            i?['meaning'] ?? '',
            _statusOf(i?['level']),
          ),
        );
  }
  final keys = byDay.keys.toList()..sort((a, b) => b.compareTo(a));
  return [
    for (final k in keys)
      () {
        final entries = [...byDay[k]!]
          ..sort((a, b) => b.time.compareTo(a.time));
        final status = entries.fold<DayStatus>(
          DayStatus.baik,
          (w, e) => e.status.index > w.index ? e.status : w,
        );
        return TimelineDay(k, status, _summary(status, entries), entries);
      }(),
  ];
}
