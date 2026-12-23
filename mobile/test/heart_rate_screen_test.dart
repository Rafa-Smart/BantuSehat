import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/presentation/screens/heart_rate_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets(
    'HeartRateScreen renders PPG instructions, disclaimer, and manual BPM input',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final appState = HealtyAppState(
        accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
      );

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: HeartRateScreen(
                appState: appState,
                autoStartCamera: false,
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(find.text('Cek Detak Jantung (PPG)'), findsOneWidget);
      expect(
        find.text('Pengukuran nadi dengan kamera dan flash'),
        findsOneWidget,
      );
      expect(find.text('Mulai Ukur Detak Jantung'), findsOneWidget);
      expect(find.text('Punya Oximeter / Smartwatch?'), findsOneWidget);

      await tester.enterText(find.byType(TextField), '74');
      await tester.ensureVisible(find.text('Simpan'));
      await tester.tap(find.text('Simpan'));
      await tester.pumpAndSettle();

      expect(find.text('74 BPM'), findsOneWidget);
      expect(find.text('Hasil indikatif'), findsOneWidget);
      expect(find.text('Konsultasikan ke Dokter AI'), findsOneWidget);
      expect(appState.latestHeartRate?.bpm, 74);
    },
  );
}
