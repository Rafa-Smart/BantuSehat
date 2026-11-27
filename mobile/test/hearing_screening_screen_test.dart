import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/presentation/screens/hearing_screening_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets('HearingScreeningScreen requires safety checks and runs per-ear pure-tone flow', (tester) async {
    await tester.binding.setSurfaceSize(const Size(800, 1200));
    addTearDown(() => tester.binding.setSurfaceSize(null));

    const channel = MethodChannel('id.healty.mobile/audio_tone');
    final calls = <String>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, (call) async {
      calls.add(call.method);
      return true;
    });
    addTearDown(() => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(channel, null));

    final appState = HealtyAppState(
      accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
    );

    await tester.pumpWidget(MaterialApp(home: HearingScreeningScreen(appState: appState)));
    await tester.pumpAndSettle();

    expect(find.textContaining('bukan dB HL'), findsOneWidget);

    await tester.tap(find.text('Saya memakai earphone/headphone kiri & kanan dengan benar'));
    await tester.tap(find.text('Saya berada di ruangan yang relatif tenang'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Mulai Skrining Telinga Kanan'));
    await tester.pumpAndSettle();

    expect(find.text('Langkah 1/2 · Telinga Kanan'), findsOneWidget);
    for (var i = 0; i < 7; i++) {
      await tester.tap(find.text('Terdengar'));
      await tester.pumpAndSettle();
    }

    expect(find.text('Langkah 2/2 · Telinga Kiri'), findsOneWidget);
    for (var i = 0; i < 7; i++) {
      await tester.tap(find.text('Terdengar'));
      await tester.pumpAndSettle();
    }

    expect(find.text('Hasil Indikatif Skrining Pendengaran'), findsOneWidget);
    expect(find.textContaining('Telinga kanan terdengar: 250, 500, 1000, 2000, 4000, 6000, 8000 Hz'), findsOneWidget);
    expect(find.text('Skrining Tinnitus & THI Singkat'), findsOneWidget);
    expect(calls, contains('stopTone'));
  });
}
