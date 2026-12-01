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

      expect(find.textContaining('Bukan instrumen Mini-Cog'), findsOneWidget);

      await tester.tap(
        find.text(
          'Saya berusia ≥18 tahun dan memahami ini bukan alat diagnosis',
        ),
      );
      await tester.tap(find.text('Memori 5 Kata'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Mulai Tugas Ingat 5 Kata'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Sudah Hafal, Lanjut Pengalih'));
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
        find.text('Ringkasan Tugas Kognitif · Memori 5 Kata'),
        findsOneWidget,
      );

      await tester.tap(find.text('TMT-A (15)'));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('Trail Making Part A Spasial'),
        findsOneWidget,
      );

      await tester.tap(find.text('TMT-B (16)'));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('Trail Making Part B Spasial'),
        findsOneWidget,
      );

      await tester.tap(find.text('Stroop (24)'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Tes Stroop 24 Trial'), findsOneWidget);

      await tester.tap(find.text('Digit Span'));
      await tester.pumpAndSettle();
      expect(find.text('Mulai Digit Span'), findsOneWidget);

      await tester.tap(find.text('SDMT (90s)'));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('Symbol-Digit Modalities Test'),
        findsOneWidget,
      );

      await tester.tap(find.text('Gambar Jam'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Menggambar Jam Digital'), findsOneWidget);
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
