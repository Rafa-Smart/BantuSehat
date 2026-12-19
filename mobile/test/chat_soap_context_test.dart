import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/soap_group_entity.dart';
import 'package:healty_mobile/domain/services/soap_group_rules.dart';
import 'package:healty_mobile/presentation/widgets/chat_soap_context_sheet.dart';

const _record = SoapGroupRecordEntity(
  recordId: 'r-1',
  recordNumber: 'RM-1',
  createdAt: '2026-12-17T08:00:00Z',
  title: 'Hari 1',
);
const _loose = SoapGroupRecordEntity(
  recordId: 'r-2',
  recordNumber: 'RM-2',
  createdAt: '2026-12-18T08:00:00Z',
  title: 'Tanpa grup',
);
const _groups = [
  SoapGroupEntity(
    id: 'g-1',
    name: 'Luka jatuh',
    createdAt: '2026-12-17T08:00:00Z',
    records: [_record],
  ),
];

void main() {
  group('soap chat selection rules', () {
    test('caps single records at soapRecordsChatLimit and toggles off', () {
      var picked = <String>[];
      for (var i = 0; i < soapRecordsChatLimit + 5; i++) {
        picked = toggleSoapRecordSelection(picked, 'x-$i');
      }
      expect(picked, hasLength(soapRecordsChatLimit));
      expect(toggleSoapRecordSelection(['a'], 'a'), isEmpty);
    });

    test('covered records count a group member once alongside single picks', () {
      final covered = coveredSoapRecordIds(
        groups: _groups,
        groupIds: const ['g-1'],
        recordIds: const ['r-1', 'r-2'],
      );
      expect(covered, {'r-1', 'r-2'});
      expect(
        isSoapRecordInSelectedGroup(
          groups: _groups,
          groupIds: const ['g-1'],
          recordId: 'r-1',
        ),
        isTrue,
      );
      expect(
        isSoapRecordInSelectedGroup(
          groups: _groups,
          groupIds: const [],
          recordId: 'r-1',
        ),
        isFalse,
      );
    });
  });

  group('ChatSoapContextSheet', () {
    Future<void> pump(
      WidgetTester tester, {
      List<String> groupIds = const [],
      List<String> recordIds = const [],
      void Function(String)? onToggleGroup,
      void Function(String)? onToggleRecord,
    }) {
      return tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ChatSoapContextSheet(
              groups: _groups,
              ungrouped: const [_loose],
              selectedGroupIds: groupIds,
              selectedRecordIds: recordIds,
              loading: false,
              error: null,
              onToggleGroup: onToggleGroup ?? (_) {},
              onToggleRecord: onToggleRecord ?? (_) {},
              onClear: () {},
              onDone: () {},
            ),
          ),
        ),
      );
    }

    testWidgets('shows groups collapsed and expands to per-record checkboxes', (tester) async {
      await pump(tester);
      expect(find.text('Hari 1'), findsNothing);
      await tester.tap(find.text('Luka jatuh'));
      await tester.pumpAndSettle();
      expect(find.text('Hari 1'), findsOneWidget);
      expect(find.text('Tanpa grup'), findsOneWidget);
    });

    testWidgets('a selected group locks its records as following the group', (tester) async {
      await pump(tester, groupIds: const ['g-1']);
      await tester.tap(find.text('Luka jatuh'));
      await tester.pumpAndSettle();
      expect(find.textContaining('ikut grup'), findsOneWidget);
      final tile = tester.widget<CheckboxListTile>(
        find.byKey(const Key('chat-soap-context-record-r-1')),
      );
      expect(tile.value, isTrue);
      expect(tile.onChanged, isNull);
    });

    testWidgets('reports group and loose record toggles through callbacks', (tester) async {
      final toggledGroups = <String>[];
      final toggledRecords = <String>[];
      await pump(
        tester,
        onToggleGroup: toggledGroups.add,
        onToggleRecord: toggledRecords.add,
      );
      await tester.tap(find.byType(Checkbox).first);
      await tester.pump();
      expect(toggledGroups, ['g-1']);

      await tester.tap(find.byKey(const Key('chat-soap-context-record-r-2')));
      await tester.pump();
      expect(toggledRecords, ['r-2']);
    });
  });
}
