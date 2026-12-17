import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/presentation/screens/motor_screening_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets(
    'MotorScreeningScreen renders Spiral, Finger Tapping, and Romberg tabs',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final appState = HealtyAppState(
        accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
      );

      await tester.pumpWidget(
        MaterialApp(home: MotorScreeningScreen(appState: appState)),
      );
      await tester.pumpAndSettle();

      expect(find.textContaining('Gambar Spiral Archimedes'), findsOneWidget);

      await tester.tap(find.text('Finger Tapping'));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('Finger Tapping Test (10 Detik'),
        findsOneWidget,
      );

      await tester.tap(find.text('Keseimbangan (Romberg)'));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('Keseimbangan Statis (Modified Romberg'),
        findsOneWidget,
      );
    },
  );
  testWidgets('a vertical stroke belongs to the spiral instead of the page', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(360, 740));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final state = HealtyAppState(
      accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
    );
    addTearDown(state.dispose);
    await tester.pumpWidget(
      MaterialApp(home: MotorScreeningScreen(appState: state)),
    );
    await tester.pumpAndSettle();

    final canvas = find.byKey(const Key('motor-spiral-canvas'));
    await tester.ensureVisible(canvas);
    await tester.pumpAndSettle();
    final scroll = tester.state<ScrollableState>(find.byType(Scrollable).first);
    final initial = scroll.position.pixels;
    final gesture = await tester.startGesture(tester.getCenter(canvas));
    for (var i = 0; i < 14; i++) {
      await gesture.moveBy(const Offset(0, 4));
      await tester.pump(const Duration(milliseconds: 20));
    }
    await gesture.up();
    await tester.pumpAndSettle();

    expect(scroll.position.pixels, initial);
    final analyze = find.widgetWithText(FilledButton, 'Analisis & Simpan');
    expect(tester.widget<FilledButton>(analyze).onPressed, isNotNull);
    expect(tester.takeException(), isNull);
  });
}
