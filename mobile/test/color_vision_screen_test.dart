import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/presentation/screens/color_vision_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets('ColorVisionScreen runs 8 plates and warns non-Ishihara', (tester) async {
    await tester.binding.setSurfaceSize(const Size(800, 1200));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final appState = HealtyAppState(
      accountVault: MultiAccountVault(storage: InMemoryVaultStorage()),
    );

    await tester.pumpWidget(MaterialApp(home: ColorVisionScreen(appState: appState)));
    await tester.pumpAndSettle();

    expect(find.textContaining('bukan plat Ishihara'), findsOneWidget);
    await tester.tap(find.text('Mulai Skrining Warna'));
    await tester.pumpAndSettle();

    for (var i = 1; i <= 8; i++) {
      expect(find.text('Plat $i dari 8'), findsOneWidget);
      await tester.tap(find.text('Tidak terlihat'));
      await tester.pumpAndSettle();
    }

    expect(find.text('Hasil Indikatif Skrining Warna'), findsOneWidget);
    expect(find.text('Tidak disimpan.'), findsOneWidget);
  });
}
