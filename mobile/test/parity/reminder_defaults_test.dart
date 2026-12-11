import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/reminder_entity.dart';
import 'package:healty_mobile/domain/repositories/i_reminder_repository.dart';
import 'package:healty_mobile/domain/usecases/schedule_medication_reminder_usecase.dart';

import 'parity_fixtures.dart';

class _RecordingReminderRepository implements IReminderRepository {
  ReminderEntity? saved;

  @override
  Future<void> saveReminder(ReminderEntity reminder) async {
    saved = reminder;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

String _sourceName(ReminderSource s) => switch (s) {
  ReminderSource.triageChat => 'triage_chat',
  ReminderSource.woundScan => 'wound_scan',
  ReminderSource.manual => 'manual',
};

void main() {
  group('paritas reminder_defaults', () {
    for (final c in loadParityCases('reminder_defaults')) {
      test('${c.file}: ${c.description}', () async {
        final i = c.input as Map<String, dynamic>;
        final expected = c.expected as Map<String, dynamic>;
        final repo = _RecordingReminderRepository();
        final uc = ScheduleMedicationReminderUseCase(repo);
        final start = i['start_date'] == null
            ? null
            : DateTime.parse(i['start_date'] as String);
        final source = switch (i['source']) {
          'manual' => ReminderSource.manual,
          'wound_scan' => ReminderSource.woundScan,
          'triage_chat' => ReminderSource.triageChat,
          _ => null,
        };

        await uc.execute(
          id: 'uji',
          patientId: 'p1',
          medicineName: 'Obat uji',
          scheduledTimes: (i['times'] as List).cast<String>(),
          startDate: start,
          source: source,
        );

        final r = repo.saved!;
        expect(r.scheduledTimes, expected['times']);
        expect(_sourceName(r.source), expected['source']);
        final today = DateTime.now();
        final expectedDate = expected['start_date'] == 'today'
            ? '${today.year.toString().padLeft(4, '0')}-${today.month.toString().padLeft(2, '0')}-${today.day.toString().padLeft(2, '0')}'
            : expected['start_date'];
        expect(r.startDate.toIso8601String().substring(0, 10), expectedDate);
      });
    }
  });
}
