import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/presentation/screens/vision_suite_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets(
    'VisionSuiteScreen renders all 5 subtests and saves duochrome result',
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

      expect(find.text('Lima Tes Penglihatan Lainnya'), findsOneWidget);
      expect(find.text('Kontras Huruf'), findsOneWidget);

      await tester.tap(find.text('Garis Kisi (Amsler)'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Garis Kisi (Amsler)'), findsWidgets);

      await tester.tap(find.text('Baca Dekat (Jaeger)'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Baca Dekat'), findsWidgets);

      await tester.tap(find.text('Luas Pandangan'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Luas Pandangan'), findsWidgets);

      await tester.tap(find.text('Merah–Hijau (Duokrom)'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Merah–Hijau (Duokrom)'), findsWidgets);

      await tester.tap(find.text('Merah Lebih Jelas').first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Simpan & Lihat Hasil'));
      await tester.pumpAndSettle();

      expect(
        find.text('Hasil Tes Merah–Hijau (Duokrom)'),
        findsOneWidget,
      );
      await tester.tap(find.text('Konsultasikan Hasil Ini ke Chat AI'));
      await tester.pumpAndSettle();

      expect(appState.activeJourney, isNotNull);
      expect(appState.currentTabIndex, 1);
    },
  );
}
