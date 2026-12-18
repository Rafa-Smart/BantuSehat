import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/clinical_journey.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';
import 'package:healty_mobile/presentation/widgets/journey/journey_context_overlay.dart';

Future<void> _pump(WidgetTester tester, HealtyAppState state) =>
    tester.pumpWidget(
      MaterialApp(
        home: Scaffold(body: JourneyContextOverlay(appState: state)),
      ),
    );

void main() {
  testWidgets('kartu konteks tidak tampil tanpa perjalanan aktif', (
    tester,
  ) async {
    final state = HealtyAppState();
    addTearDown(state.dispose);
    await _pump(tester, state);
    expect(find.text('Konteks klinis aktif'), findsNothing);
  });

  testWidgets(
    'ketuk kartu menampilkan detail dan tombol SOAP bila rekam tersimpan',
    (tester) async {
      final state = HealtyAppState();
      addTearDown(state.dispose);
      state.attachScanToJourney(
        tab: 'lab',
        label: 'Hb rendah',
        recordId: 'lab-1',
      );
      await _pump(tester, state);

      expect(find.text('Konteks klinis aktif'), findsOneWidget);
      await tester.tap(find.text('Konteks klinis aktif'));
      await tester.pumpAndSettle();

      expect(find.text('LAB: Hb rendah'), findsOneWidget);
      expect(find.text('Simpan konteks ke SOAP'), findsOneWidget);
      expect(find.text('Lanjutkan ke Chat AI'), findsOneWidget);
    },
  );

  testWidgets('hasil tanpa rekam tersimpan tidak menawarkan SOAP', (
    tester,
  ) async {
    final state = HealtyAppState();
    addTearDown(state.dispose);
    state.attachScanToJourney(tab: 'lab', label: 'Ringkasan lokal');
    await _pump(tester, state);

    await tester.tap(find.text('Konteks klinis aktif'));
    await tester.pumpAndSettle();

    expect(find.text('Simpan konteks ke SOAP'), findsNothing);
    expect(find.textContaining('belum punya rekam tersimpan'), findsOneWidget);
  });

  test('sumber SOAP hanya berisi rekam asli yang punya id', () {
    final journey = ClinicalJourney(
      id: 'j',
      updatedAt: DateTime(2026, 12, 17),
      scans: [
        JourneyScanItem(
          tab: 'lab',
          label: 'a',
          recordedAt: DateTime(2026),
          recordId: 'lab-1',
        ),
        JourneyScanItem(tab: 'derma', label: 'b', recordedAt: DateTime(2026)),
        JourneyScanItem(
          tab: 'wound',
          label: 'c',
          recordedAt: DateTime(2026),
          recordId: 'w-1',
        ),
      ],
    );
    final sources = journey.toSoapSources();
    expect(sources.labRecordIds, ['lab-1']);
    expect(sources.skinRecordIds, isEmpty);
    expect(sources.woundRecordIds, ['w-1']);
  });
}
