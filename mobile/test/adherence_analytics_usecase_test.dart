import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/adherence_analytics_entity.dart';
import 'package:healty_mobile/domain/entities/adherence_log_entity.dart';
import 'package:healty_mobile/domain/entities/reminder_entity.dart';
import 'package:healty_mobile/domain/usecases/calculate_adherence_analytics_usecase.dart';

void main() {
  const useCase = CalculateAdherenceAnalyticsUseCase();

  test('returns empty analytics when no reminders and no logs exist', () {
    final result = useCase.execute(reminders: [], logs: []);
    expect(result.totalScheduled, 0);
    expect(result.totalTaken, 0);
    expect(result.adherenceRate, 0.0);
    expect(result.grade, AdherenceGrade.noData);
    expect(result.streakDays, 0);
  });

  test('calculates 100% adherence rate and streak for perfect compliance', () {
    final refDate = DateTime(2026, 11, 12, 12, 0); // Thursday
    final reminders = [
      ReminderEntity(
        id: 'rem_1',
        patientId: 'patient_1',
        title: 'Amoxicillin 500mg',
        type: ReminderType.medication,
        scheduledTimes: ['08:00', '20:00'],
        source: ReminderSource.triageChat,
        isActive: true,
        startDate: refDate.subtract(const Duration(days: 5)),
        updatedAt: refDate,
      ),
    ];

    // Logs for 3 consecutive days, 2 doses taken per day
    final logs = <AdherenceLogEntity>[];
    for (var i = 2; i >= 0; i--) {
      final date = refDate.subtract(Duration(days: i));
      logs.add(
        AdherenceLogEntity(
          id: 'log_${i}_1',
          reminderId: 'rem_1',
          scheduledTime: '08:00',
          action: AdherenceAction.taken,
          recordedAt: DateTime(date.year, date.month, date.day, 8, 5),
        ),
      );
      logs.add(
        AdherenceLogEntity(
          id: 'log_${i}_2',
          reminderId: 'rem_1',
          scheduledTime: '20:00',
          action: AdherenceAction.taken,
          recordedAt: DateTime(date.year, date.month, date.day, 20, 2),
        ),
      );
    }

    final result = useCase.execute(
      reminders: reminders,
      logs: logs,
      daysRange: 7,
      referenceDate: refDate,
    );

    expect(result.dailyPoints.length, 7);
    expect(result.totalTaken, 5);
    expect(result.streakDays, 3);
    // The reminder starts 5 days ago and today's evening dose is not yet due.
    // 11 doses were due in the period, 5 were taken = ~45.5%.
    expect(result.totalScheduled, 11);
    expect(result.adherenceRate, closeTo(45.5, 0.1));
  });

  test('calculates correct rating for 100% adherence over active period', () {
    final refDate = DateTime(2026, 11, 12, 12, 0);
    final reminders = [
      ReminderEntity(
        id: 'rem_1',
        patientId: 'patient_1',
        title: 'Paracetamol',
        type: ReminderType.medication,
        scheduledTimes: ['08:00'],
        source: ReminderSource.manual,
        isActive: true,
        startDate: refDate.subtract(const Duration(days: 6)),
        updatedAt: refDate,
      ),
    ];

    // 7 days perfect logs
    final logs = <AdherenceLogEntity>[];
    for (var i = 6; i >= 0; i--) {
      final date = refDate.subtract(Duration(days: i));
      logs.add(
        AdherenceLogEntity(
          id: 'log_$i',
          reminderId: 'rem_1',
          scheduledTime: '08:00',
          action: AdherenceAction.taken,
          recordedAt: DateTime(date.year, date.month, date.day, 8, 1),
        ),
      );
    }

    final result = useCase.execute(
      reminders: reminders,
      logs: logs,
      daysRange: 7,
      referenceDate: refDate,
    );

    expect(result.totalTaken, 7);
    expect(result.totalScheduled, 7);
    expect(result.adherenceRate, 100.0);
    expect(result.streakDays, 7);
    expect(result.grade, AdherenceGrade.excellent);
    expect(result.gradeLabel, contains('Sangat Baik'));
  });

  test(
    'calculates streak across full history independent of daysRange view',
    () {
      final refDate = DateTime(2026, 11, 12, 12, 0);
      final reminders = [
        ReminderEntity(
          id: 'rem_1',
          patientId: 'patient_1',
          title: 'Metformin',
          type: ReminderType.medication,
          scheduledTimes: ['08:00'],
          source: ReminderSource.manual,
          isActive: true,
          startDate: refDate.subtract(const Duration(days: 20)),
          updatedAt: refDate,
        ),
      ];

      // 14 consecutive days of logs
      final logs = <AdherenceLogEntity>[];
      for (var i = 13; i >= 0; i--) {
        final date = refDate.subtract(Duration(days: i));
        logs.add(
          AdherenceLogEntity(
            id: 'log_$i',
            reminderId: 'rem_1',
            scheduledTime: '08:00',
            action: AdherenceAction.taken,
            recordedAt: DateTime(date.year, date.month, date.day, 8, 0),
          ),
        );
      }

      // View in 7-day mode
      final result7Days = useCase.execute(
        reminders: reminders,
        logs: logs,
        daysRange: 7,
        referenceDate: refDate,
      );

      expect(result7Days.dailyPoints.length, 7);
      expect(result7Days.streakDays, 14);
    },
  );
}
