import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/chat_reminder_draft.dart';
import 'package:healty_mobile/presentation/widgets/reminder_form/chat_reminder_launcher.dart';

void main() {
  test('besok selama 3 hari: selesai inklusif', () {
    final dates = resolveDraftDates(
      const ChatReminderDraft(
        name: 'paracetamol',
        startOffsetDays: 1,
        durationDays: 3,
      ),
      DateTime(2026, 12, 25, 9),
    );
    expect(dates.start, DateTime(2026, 12, 26));
    expect(dates.end, DateTime(2026, 12, 28));
  });

  test('tanpa durasi: selesai null dan mulai hari ini', () {
    final dates = resolveDraftDates(
      const ChatReminderDraft(name: 'paracetamol'),
      DateTime(2026, 12, 25, 9),
    );
    expect(dates.start, DateTime(2026, 12, 25));
    expect(dates.end, isNull);
  });
}
