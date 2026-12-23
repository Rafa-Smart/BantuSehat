import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/chat_reminder_draft_mapper.dart';
import 'package:healty_mobile/domain/entities/chat_reminder_draft.dart';

void main() {
  group('mapChatReminderDraft', () {
    test('verified draft takes the catalog name and derives verified', () {
      final draft = mapChatReminderDraft({
        'name': ' paracetamol ',
        'matched_name': 'PARACETAMOL',
        'bpom_ref': 'EREG1.05',
        'times': ['15:00', '07:00', '15:00'],
        'missing': <String>[],
      });
      expect(draft, isNotNull);
      expect(draft!.name, 'paracetamol');
      expect(draft.verified, isTrue);
      expect(draft.title, 'PARACETAMOL');
      expect(draft.times, ['07:00', '15:00']);
    });

    test('unverified draft keeps the typed name and no times are invented', () {
      final draft = mapChatReminderDraft({
        'name': 'zatxyz',
        'times': <String>[],
        'missing': ['medicine_not_in_catalog', 'times'],
      });
      expect(draft!.verified, isFalse);
      expect(draft.title, 'zatxyz');
      expect(draft.times, isEmpty);
      expect(draft.missing, contains('times'));
    });

    test(
      'malformed times are dropped and a missing name rejects the draft',
      () {
        final draft = mapChatReminderDraft({
          'name': 'x',
          'times': ['25:00', '7:00', '08:30'],
        });
        expect(draft!.times, ['08:30']);
        expect(
          mapChatReminderDraft({
            'times': ['08:00'],
          }),
          isNull,
        );
        expect(mapChatReminderDraft('bukan peta'), isNull);
      },
    );
  });

  test('mapChatReminderDrafts ignores non-list input', () {
    expect(mapChatReminderDrafts('bukan daftar'), isEmpty);
    expect(mapChatReminderDrafts(null), isEmpty);
  });

  test('ChatReminderDraft never exposes a dosage field', () {
    const draft = ChatReminderDraft(name: 'paracetamol', times: ['08:00']);
    expect(draft.toString().toLowerCase().contains('dose'), isFalse);
  });
}
