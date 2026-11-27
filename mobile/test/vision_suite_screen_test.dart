import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/presentation/screens/vision_suite_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets('VisionSuiteScreen renders all 5 subtests and saves duochrome result',
      (tester) async {
    await tester.binding.setSurfaceSize(const Size(800, 1200));
    addTearDown(() => tester.binding.setSurfaceSize(null));

    final appState = HealtyAppState(
      accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
    );

    await tester.pumpWidget(
      MaterialApp(home: VisionSuiteScreen(appState: appState)),
    );
    await tester.pumpAndSettle();

    expect(find.textContaining('Sensitivitas Kontras'), findsOneWidget);

    await tester.tap(find.text('Amsler Grid'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Amsler Grid (Makula Sentral)'), findsOneWidget);

    await tester.tap(find.text('Baca Dekat (Jaeger)'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Tes Baca Dekat (Jaeger)'), findsOneWidget);

    await tester.tap(find.text('Lapang Pandang'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Skrining Lapang Pandang Sentral'), findsOneWidget);

    await tester.tap(find.text('Duokrom'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Tes Duokrom'), findsOneWidget);

    await tester.tap(find.text('Merah Lebih Jelas').first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Simpan Hasil Duokrom'));
    await tester.pumpAndSettle();

    expect(appState.activeJourney, isNotNull);
  });
}
