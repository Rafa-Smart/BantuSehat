import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/presentation/screens/astigmatism_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets(
    'AstigmatismScreen runs per-eye dial flow and shows non-diagnostic result',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final appState = HealtyAppState(
        accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
      );

      await tester.pumpWidget(
        MaterialApp(home: AstigmatismScreen(appState: appState)),
      );
      await tester.pumpAndSettle();

      expect(find.text('Astigmatic Clock Dial'), findsOneWidget);
      await tester.tap(find.text('Mulai Tes Mata Kanan'));
      await tester.pumpAndSettle();

      expect(
        find.text('Langkah 1/2 · Tutup Mata Kiri (Uji Mata Kanan)'),
        findsOneWidget,
      );
      await tester.tap(find.text('Ada garis lebih gelap'));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(FilterChip, '3'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Lanjut ke Mata Kiri'));
      await tester.pumpAndSettle();

      expect(
        find.text('Langkah 2/2 · Tutup Mata Kanan (Uji Mata Kiri)'),
        findsOneWidget,
      );
      await tester.tap(find.text('Lihat Hasil Indikatif'));
      await tester.pumpAndSettle();

      expect(find.text('Hasil Tugas Persepsi Garis Radial'), findsOneWidget);
      expect(find.textContaining('Pemeriksaan refraksi'), findsWidgets);
      expect(
        find.textContaining('Mata kanan: garis jam 3 ditandai lebih tegas'),
        findsOneWidget,
      );
      expect(
        find.textContaining('Mata kiri: tidak ada garis dominan yang ditandai'),
        findsOneWidget,
      );
    },
  );
}
