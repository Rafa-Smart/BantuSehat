// Paritas kepatuhan minum obat terhadap kontrak web (web/tests/contract/parity/adherence.test.ts).
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/adherence_log_entity.dart';
import 'package:healty_mobile/domain/entities/reminder_entity.dart';
import 'package:healty_mobile/domain/usecases/calculate_adherence_analytics_usecase.dart';

import 'parity_fixtures.dart';

DateTime _local(String date, [String time = '00:00']) {
  final d = date.split('-').map(int.parse).toList();
  final t = time.split(':').map(int.parse).toList();
  return DateTime(d[0], d[1], d[2], t[0], t[1]);
}

String _day(DateTime d) =>
    '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

void main() {
  group('paritas adherence_analytics', () {
    for (final c in loadParityCases('adherence_analytics')) {
      test('${c.file}: ${c.description}', () {
        final i = c.input as Map<String, dynamic>;
        final nowParts = (i['now'] as String).split('T');
        final reminders = [
          for (final r in i['reminders'] as List)
            ReminderEntity(
              id: r['id'] as String,
              patientId: 'p',
              title: r['id'] as String,
              type: ReminderType.medication,
              scheduledTimes: (r['times'] as List).cast<String>(),
              startDate: _local(r['start_date'] as String),
              endDate: r['end_date'] == null
                  ? null
                  : _local(r['end_date'] as String),
              isActive: r['active'] as bool,
              updatedAt: DateTime(2026),
            ),
        ];
        final logs = [
          for (final (n, l) in (i['logs'] as List).indexed)
            AdherenceLogEntity(
              id: 'l$n',
              reminderId: l['reminder_id'] as String,
              scheduledTime: l['scheduled_time'] as String,
              recordedAt: _local(l['date'] as String, l['time'] as String),
              action: l['action'] == 'taken'
                  ? AdherenceAction.taken
                  : AdherenceAction.skipped,
            ),
        ];
        final a = const CalculateAdherenceAnalyticsUseCase().execute(
          reminders: reminders,
          logs: logs,
          daysRange: i['days'] as int,
          referenceDate: _local(nowParts[0], nowParts[1]),
        );
        expect({
          'total_scheduled': a.totalScheduled,
          'total_taken': a.totalTaken,
          'total_skipped': a.totalSkipped,
          'adherence_rate': a.adherenceRate,
          'streak_days': a.streakDays,
          'grade': a.grade.name,
          'grade_label': a.gradeLabel,
          'daily': [
            for (final p in a.dailyPoints)
              {
                'date': _day(p.date),
                'label': p.dayLabel,
                'scheduled': p.totalScheduled,
                'taken': p.totalTaken,
                'skipped': p.totalSkipped,
              },
          ],
        }, c.expected);
      });
    }
  });
}
