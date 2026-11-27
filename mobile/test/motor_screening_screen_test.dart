import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/presentation/screens/motor_screening_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets('MotorScreeningScreen renders Spiral, Finger Tapping, and Romberg tabs',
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
    expect(find.textContaining('Finger Tapping Test (10 Detik)'), findsOneWidget);

    await tester.tap(find.text('Keseimbangan (Romberg)'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Keseimbangan Statis (Modified Romberg)'),
        findsOneWidget);
  });
}
