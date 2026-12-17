import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/presentation/screens/early_detection_hub_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets('Semua includes every category and opens the PPG evidence', (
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
      find.text('Ketajaman Penglihatan (Adaptive Staircase)'),
      findsOneWidget,
    );
    await tester.scrollUntilVisible(
      find.text('Rangkaian Tugas Kognitif Mandiri (8 Tugas)'),
      250,
    );
    await tester.scrollUntilVisible(
      find.text('Analisis Gerakan Tangan IMU (Akselerometer + Giroskop)'),
      250,
    );

    final pulse = find.text('Detak jantung (kamera PPG)');
    await tester.scrollUntilVisible(pulse, 250);
    await tester.tap(pulse);
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Metode dan sumber'));
    await tester.pumpAndSettle();
    expect(find.text('Nadi dari kamera PPG'), findsOneWidget);
    expect(find.text('Data yang dipakai'), findsOneWidget);
    expect(find.text('Batas hasil di BantuSehat'), findsOneWidget);
  });
}
