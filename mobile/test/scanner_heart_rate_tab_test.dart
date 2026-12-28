import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/presentation/screens/heart_rate_screen.dart';
import 'package:healty_mobile/presentation/screens/scanner_hub_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets(
    'Pindai: tab Detak Jantung menampilkan pengukuran PPG di halaman yang sama',
    (tester) async {
      tester.view.physicalSize = const Size(390, 1600);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final state = HealtyAppState(
        accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
      );
      addTearDown(state.dispose);
      state.setTabIndex(2);

      await tester.pumpWidget(
        MaterialApp(home: ScannerHubScreen(appState: state)),
      );
      await tester.pumpAndSettle();

      expect(find.text('Detak Jantung'), findsOneWidget);
      expect(find.byType(HeartRateScreen), findsNothing);

      await tester.ensureVisible(find.text('Detak Jantung'));
      await tester.tap(find.text('Detak Jantung'));
      await tester.pumpAndSettle();

      expect(state.scannerTab, heartRateScannerTab);
      expect(find.byType(HeartRateScreen), findsOneWidget);
      expect(find.text('Mulai Ukur Detak Jantung'), findsOneWidget);

      // Kembali ke tab lain: panel (dan kamera) dilepas.
      await tester.ensureVisible(find.text('Hasil Lab'));
      await tester.tap(find.text('Hasil Lab'));
      await tester.pumpAndSettle();
      expect(find.byType(HeartRateScreen), findsNothing);
    },
  );
}
