import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/presentation/screens/hearing_screening_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets(
    'HearingScreeningScreen supports Hughson-Westlake with stereo check, Digits-in-Noise, and THI-25',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1200));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      const channel = MethodChannel('id.healty.mobile/audio_tone');
      final calls = <String>[];
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, (call) async {
        calls.add(call.method);
        return true;
      });
      addTearDown(
        () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, null),
      );

      final appState = HealtyAppState(
        accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
      );

      await tester.pumpWidget(MaterialApp(home: HearingScreeningScreen(appState: appState)));
      await tester.pumpAndSettle();

      expect(find.textContaining('bukan dB HL'), findsOneWidget);
      expect(find.text('Cek Suara Telinga Kanan (1000 Hz)'), findsOneWidget);

      await tester.tap(find.text('Terdengar di Kanan'));
      await tester.tap(find.text('Saya memakai earphone/headphone kiri & kanan dengan benar'));
      await tester.tap(find.text('Saya berada di ruangan yang cukup tenang'));
      await tester.pumpAndSettle();

      await tester.tap(find.text('Mulai Tes Telinga Kanan'));
      await tester.pumpAndSettle();

      expect(find.text('Langkah 1/2 · Telinga Kanan'), findsOneWidget);

      // Drive Hughson-Westlake adaptive staircase to completion for both ears
      var guard = 0;
      while (find.text('Terdengar').evaluate().isNotEmpty && guard < 120) {
        await tester.tap(find.text('Terdengar'));
        await tester.pumpAndSettle();
        guard++;
      }

      expect(find.text('Hasil Tes Nada Pendengaran (Perkiraan Awal)'), findsOneWidget);
      expect(find.text('Batas Dengar per Nada (Perkiraan)'), findsOneWidget);
      expect(calls, contains('stopTone'));

      // Switch to Digits-in-Noise tab
      await tester.tap(find.text('Angka dalam Bising'));
      await tester.pumpAndSettle();
      expect(find.text('Tes Angka dalam Bising (Digits-in-Noise)'), findsOneWidget);
      expect(find.text('Mulai Tes Angka dalam Bising (12 Set)'), findsOneWidget);

      // Switch to Tinnitus THI-25 tab
      await tester.tap(find.text('Telinga Berdenging'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Kuesioner Dampak (THI-25)'), findsOneWidget);
    },
  );
}
