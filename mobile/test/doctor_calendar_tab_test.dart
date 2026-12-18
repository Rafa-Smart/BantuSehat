import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/community_entities.dart';
import 'package:healty_mobile/presentation/widgets/community/doctor_calendar_tab.dart';

final _now = DateTime(2026, 12, 14, 10);

final _open = DoctorSlotEntity(
  id: 'open',
  startsAt: DateTime(2026, 12, 16, 9).toUtc().toIso8601String(),
  endsAt: DateTime(2026, 12, 16, 9, 20).toUtc().toIso8601String(),
);

Future<List<String>> _pump(
  WidgetTester tester, {
  List<(String, SlotUpdate)>? updates,
}) async {
  final closed = <String>[];
  tester.view.physicalSize = const Size(800, 2400);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: SingleChildScrollView(
          child: DoctorCalendarTab(
            slots: [_open],
            appointments: const [],
            now: _now,
            onCreate: (_) async {},
            onUpdate: (id, update) async => updates?.add((id, update)),
            onClose: (id) async => closed.add(id),
          ),
        ),
      ),
    ),
  );
  return closed;
}

void main() {
  testWidgets('asks to tap a date before offering to add slots', (
    tester,
  ) async {
    await _pump(tester);

    expect(
      find.text('Ketuk tanggal untuk melihat dan menambah jadwal.'),
      findsOneWidget,
    );
    expect(find.text('+ Tambah jadwal'), findsNothing);
  });

  testWidgets('tapping a date opens a sheet with its slots and add button', (
    tester,
  ) async {
    final closed = await _pump(tester);

    await tester.tap(find.byKey(const ValueKey('day-2026-12-16')));
    await tester.pumpAndSettle();

    expect(find.textContaining('Rabu, 16 Desember 2026'), findsWidgets);
    expect(find.text('+ Tambah jadwal'), findsOneWidget);

    await tester.tap(find.byTooltip('Tutup slot'));
    await tester.pumpAndSettle();
    expect(closed, ['open']);
  });

  testWidgets('Ubah jadwal mengirim perubahan jenis dan lokasi', (
    tester,
  ) async {
    final updates = <(String, SlotUpdate)>[];
    await _pump(tester, updates: updates);

    await tester.tap(find.byKey(const ValueKey('day-2026-12-16')));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Ubah jadwal'));
    await tester.pumpAndSettle();

    expect(find.textContaining('Ubah jadwal —'), findsOneWidget);
    await tester.tap(find.text('Tatap muka'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'Klinik Sehat');
    await tester.pump();
    await tester.tap(find.text('Simpan perubahan'));
    await tester.pumpAndSettle();

    expect(updates, hasLength(1));
    expect(updates.single.$1, 'open');
    expect(updates.single.$2.kind, DoctorSlotEntity.kindInPerson);
    expect(updates.single.$2.toJson()['location'], 'Klinik Sehat');
    expect(updates.single.$2.durationMinutes, 20);
    expect(updates.single.$2.startsAt, DateTime(2026, 12, 16, 9));
  });

  testWidgets('Simpan dinonaktifkan sampai lokasi tatap muka diisi', (
    tester,
  ) async {
    await _pump(tester, updates: []);

    await tester.tap(find.byKey(const ValueKey('day-2026-12-16')));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Ubah jadwal'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Tatap muka'));
    await tester.pumpAndSettle();

    final save = tester.widget<FilledButton>(
      find.widgetWithText(FilledButton, 'Simpan perubahan'),
    );
    expect(save.onPressed, isNull);
  });
}
