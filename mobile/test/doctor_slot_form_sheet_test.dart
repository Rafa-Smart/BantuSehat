import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/presentation/widgets/community/doctor_slot_form_sheet.dart';

Future<ValueNotifier<SlotBatch?>> _open(WidgetTester tester) async {
  final result = ValueNotifier<SlotBatch?>(null);
  tester.view.physicalSize = const Size(800, 2400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      home: Builder(
        builder: (context) => Scaffold(
          body: TextButton(
            onPressed: () async => result.value = await showDoctorSlotForm(
              context,
              initialDay: DateTime(2026, 12, 16),
              now: DateTime(2026, 12, 10, 8),
            ),
            child: const Text('open'),
          ),
        ),
      ),
    ),
  );
  await tester.tap(find.text('open'));
  await tester.pumpAndSettle();
  return result;
}

void main() {
  testWidgets('titles the form with the chosen date and counts its slots', (
    tester,
  ) async {
    await _open(tester);

    expect(find.textContaining('Rabu, 16 Desember 2026'), findsOneWidget);
    expect(find.text('Akan dibuat 1 sesi @ 20 menit.'), findsOneWidget);
    expect(find.text('Sampai tanggal'), findsNothing);
  });

  testWidgets('weekly repeat reveals the end date picker', (tester) async {
    await _open(tester);

    await tester.tap(find.byType(SwitchListTile));
    await tester.pump();

    expect(find.textContaining('Sampai tanggal'), findsOneWidget);
  });

  testWidgets('saving returns a single-day batch by default', (tester) async {
    final result = await _open(tester);

    await tester.tap(find.text('Simpan jadwal'));
    await tester.pumpAndSettle();

    final batch = result.value!;
    expect(batch.starts, hasLength(1));
    expect(batch.starts.every((s) => s.day == 16 && s.month == 12), isTrue);
    expect(batch.durationMinutes, 20);
    expect(batch.kind, DoctorSlotEntity.kindVideo);
  });
}
