import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/domain/services/cognitive_screening_service.dart';
import 'package:healty_mobile/presentation/screens/cognitive_screening_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  test('computeMedianMs and countReactionLapses compute deterministic results', () {
    expect(computeMedianMs([240, 310, 520, 290]), 300);
    expect(countReactionLapses([240, 500, 520, 290]), 2);
  });

  testWidgets('CognitiveScreeningScreen enforces non-diagnostic disclaimer and runs recall task', (tester) async {
    await tester.binding.setSurfaceSize(const Size(800, 1200));
    addTearDown(() => tester.binding.setSurfaceSize(null));

    final appState = HealtyAppState(
      accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
    );

    await tester.pumpWidget(MaterialApp(home: CognitiveScreeningScreen(appState: appState)));
    await tester.pumpAndSettle();

    expect(find.textContaining('Bukan instrumen Mini-Cog'), findsOneWidget);

    await tester.tap(find.text('Saya berusia ≥18 tahun dan memahami ini bukan alat diagnosis'));
    await tester.tap(find.text('Ingat 3 Kata'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Mulai Tugas Ingat Kata'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sudah Hafal, Lanjut'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('13'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Meja'));
    await tester.tap(find.text('Melati'));
    await tester.tap(find.text('Sepeda'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Simpan Jawaban Kata'));
    await tester.pumpAndSettle();

    expect(find.text('Ringkasan Tugas Kognitif'), findsOneWidget);
    expect(find.textContaining('Mengingat 3 dari 3 kata'), findsOneWidget);

    await tester.tap(find.text('TMT-B (1-A-2-B)'));
    await tester.pumpAndSettle();
    expect(find.text('Trail Making Part B (1-A-2-B-3-C-4-D)'), findsOneWidget);

    await tester.tap(find.text('Stroop'));
    await tester.pumpAndSettle();
    expect(find.text('Tes Stroop (Warna Tinta, Bukan Teks)'), findsOneWidget);

    await tester.tap(find.text('Digit Span'));
    await tester.pumpAndSettle();
    expect(find.text('Digit Span (Maju & Mundur)'), findsOneWidget);

    await tester.tap(find.text('SDMT (60s)'));
    await tester.pumpAndSettle();
    expect(find.text('Symbol-Digit Modalities Test (60s)'), findsOneWidget);

    await tester.tap(find.text('Gambar Jam'));
    await tester.pumpAndSettle();
    expect(find.text('Menggambar Jam (Pukul 11:10)'), findsOneWidget);
  });

  test('summarizeStroop computes congruent/incongruent medians and accuracy', () {
    final s = summarizeStroop(
      congruentRtsMs: [300, 400, 500],
      incongruentRtsMs: [600, 700, 800],
      correctCount: 7,
      totalTrials: 8,
    );
    expect(s.congruentMedianMs, 400);
    expect(s.incongruentMedianMs, 700);
    expect(s.interferenceMs, 300);
    expect(s.accuracyPct, 88);
  });
}
