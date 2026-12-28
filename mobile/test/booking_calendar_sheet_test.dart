import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/presentation/widgets/community/booking_calendar_sheet.dart';

final _now = DateTime(2026, 12, 14, 10);
const _doctor = CommunityMemberEntity(
  userId: 'doc-1',
  displayName: 'dr. Fajar',
);

DoctorSlotEntity _slot(String id, DateTime start, {int minutes = 20}) =>
    DoctorSlotEntity(
      id: id,
      startsAt: start.toUtc().toIso8601String(),
      endsAt: start.add(Duration(minutes: minutes)).toUtc().toIso8601String(),
    );

final _slots = [
  _slot('s1', DateTime(2026, 12, 15, 9)),
  _slot('s2', DateTime(2026, 12, 15, 14)),
  _slot('s3', DateTime(2026, 12, 22, 9)),
];

Future<List<(DoctorSlotEntity, String)>> _pump(
  WidgetTester tester,
  List<DoctorSlotEntity> slots,
) async {
  final booked = <(DoctorSlotEntity, String)>[];
  tester.view.physicalSize = const Size(800, 2400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: BookingCalendarSheet(
          doctor: _doctor,
          slots: slots,
          now: _now,
          onBook: (slot, note) => booked.add((slot, note)),
        ),
      ),
    ),
  );
  return booked;
}

bool _submitEnabled(WidgetTester tester) =>
    tester
        .widget<FilledButton>(
          find.widgetWithText(FilledButton, 'Kirim permintaan'),
        )
        .onPressed !=
    null;

void main() {
  testWidgets('shows nearest slots and groups the nearest day by period', (
    tester,
  ) async {
    await _pump(tester, _slots);

    expect(find.text('Besok 09:00'), findsOneWidget);
    expect(find.text('Besok 14:00'), findsOneWidget);
    expect(find.text('Pagi'), findsOneWidget);
    expect(find.text('Siang'), findsOneWidget);
    expect(find.text('Malam'), findsNothing);
  });

  testWidgets('requires a chosen slot, shows a summary, then books with note', (
    tester,
  ) async {
    final booked = await _pump(tester, _slots);
    expect(_submitEnabled(tester), isFalse);

    await tester.tap(find.byKey(const ValueKey('slot-s2')));
    await tester.pump();
    expect(_submitEnabled(tester), isTrue);
    expect(find.text('Pilih tanggal dan jam'), findsNothing);
    expect(find.textContaining('14:00–14:20'), findsWidgets);

    await tester.enterText(find.byType(TextField), 'Demam tiga hari');
    await tester.tap(find.text('Kirim permintaan'));
    await tester.pump();

    expect(booked.single.$1.id, 's2');
    expect(booked.single.$2, 'Demam tiga hari');
  });

  testWidgets('picking another day swaps the slot list and clears selection', (
    tester,
  ) async {
    await _pump(tester, _slots);
    await tester.tap(find.byKey(const ValueKey('slot-s1')));
    await tester.pump();

    await tester.tap(find.byKey(const ValueKey('day-2026-12-22')));
    await tester.pump();

    expect(find.byKey(const ValueKey('slot-s3')), findsOneWidget);
    expect(find.byKey(const ValueKey('slot-s1')), findsNothing);
    expect(_submitEnabled(tester), isFalse);
  });

  testWidgets('shows an empty state without slots', (tester) async {
    await _pump(tester, const []);

    expect(find.text('Belum ada jadwal tersedia.'), findsOneWidget);
  });
}
