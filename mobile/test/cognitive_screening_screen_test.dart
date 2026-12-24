import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/domain/services/cognitive_screening_service.dart';
import 'package:healty_mobile/presentation/screens/cognitive_screening_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  test(
    'computeMedianMs and countReactionLapses compute deterministic results',
    () {
      expect(computeMedianMs([240, 310, 520, 290]), 300);
      expect(countReactionLapses([240, 500, 520, 290]), 2);
    },
  );

  testWidgets(
    'CognitiveScreeningScreen enforces non-diagnostic disclaimer and renders all 8 upgraded tasks',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final appState = HealtyAppState(
        accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
      );

      await tester.pumpWidget(
        MaterialApp(home: CognitiveScreeningScreen(appState: appState)),
      );
      await tester.pumpAndSettle();

      expect(find.textContaining('Bukan tes Mini-Cog'), findsOneWidget);

      await tester.tap(
        find.text(
          'Saya berusia 18 tahun ke atas dan paham ini bukan alat diagnosis',
        ),
      );
      await tester.tap(find.text('Ingat 5 Kata'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Mulai Tes Ingat 5 Kata'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Sudah Hafal, Lanjut ke Soal Pengalih'));
      await tester.pumpAndSettle();

      // Answer the 3 math distractors (pick the first choice each time)
      for (var i = 0; i < 3; i++) {
        final buttons = find.byType(FilledButton);
        await tester.tap(buttons.first);
        await tester.pumpAndSettle();
      }

      expect(find.text('Simpan Jawaban Memori'), findsOneWidget);
      await tester.tap(find.text('Simpan Jawaban Memori'));
      await tester.pumpAndSettle();

      expect(
        find.text('Hasil Tes Ingat 5 Kata'),
        findsOneWidget,
      );

      await tester.tap(find.text('Sambung Titik A'));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('Tes Sambung Titik A'),
        findsOneWidget,
      );

      await tester.tap(find.text('Sambung Titik B'));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('Tes Sambung Titik B'),
        findsOneWidget,
      );

      await tester.tap(find.text('Warna & Kata'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Pilih WARNA TULISAN'), findsOneWidget);

      await tester.tap(find.text('Ingat Angka'));
      await tester.pumpAndSettle();
      expect(find.text('Mulai Tes Ingat Angka'), findsOneWidget);

      await tester.tap(find.text('Cocokkan Simbol'));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('Tes Cocokkan Simbol'),
        findsOneWidget,
      );

      await tester.tap(find.text('Menggambar Jam'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Tes Menggambar Jam'), findsOneWidget);
    },
  );

  test(
    'summarizeStroop computes congruent/incongruent medians and accuracy',
    () {
      final s = summarizeStroop(
        neutralRtsMs: [280, 320, 360],
        congruentRtsMs: [300, 400, 500],
        incongruentRtsMs: [600, 700, 800],
        correctCount: 7,
        totalTrials: 8,
      );
      expect(s.neutralMedianMs, 320);
      expect(s.congruentMedianMs, 400);
      expect(s.incongruentMedianMs, 700);
      expect(s.interferenceMs, 300);
      expect(s.accuracyPct, 88);
    },
  );
}
