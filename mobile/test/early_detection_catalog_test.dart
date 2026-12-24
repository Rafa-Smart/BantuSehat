import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/presentation/screens/early_detection_hub_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets('Semua includes every category; PPG camera lives in Pindai', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(360, 760);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final state = HealtyAppState(
      accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
    );
    addTearDown(state.dispose);

    await tester.pumpWidget(
      MaterialApp(home: EarlyDetectionHubScreen(appState: state)),
    );
    await tester.pumpAndSettle();
    expect(
      tester
          .widget<ChoiceChip>(find.widgetWithText(ChoiceChip, 'Semua'))
          .selected,
      isTrue,
    );
    expect(
      find.text('Tes Ketajaman Mata'),
      findsOneWidget,
    );
    await tester.scrollUntilVisible(
      find.text('Tes Daya Ingat & Berpikir (8 Tes)'),
      250,
    );
    await tester.scrollUntilVisible(
      find.text('Rekam Getaran Tangan (Sensor Ponsel)'),
      250,
    );

    // PPG kamera kini hanya di halaman Pindai (tab Detak Jantung).
    await tester.scrollUntilVisible(
      find.text('Catat Tekanan Darah (Tensi)'),
      250,
    );
    expect(find.text('Detak jantung (kamera PPG)'), findsNothing);
  });
}
