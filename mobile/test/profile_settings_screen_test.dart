import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/domain/entities/multi_account_session.dart';
import 'package:healty_mobile/presentation/screens/profile_settings_screen.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  testWidgets('ProfileSettingsScreen renders profile info and multi-account switcher', (tester) async {
    final mockVault = MultiAccountVault(storage: InMemoryVaultStorage());
    final appState = HealtyAppState(accountVault: mockVault);

    final dummySession = StoredAccountSession(
      userId: 'user-primary',
      email: 'budi.santoso@gmail.com',
      displayName: 'Budi Santoso',
      provider: 'google',
      refreshToken: 'tok-xyz',
      lastActiveAt: DateTime.now(),
    );

    await appState.addAccountToVault(dummySession, setActive: true);

    tester.view.physicalSize = const Size(800, 1600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });

    await tester.pumpWidget(
      MaterialApp(
        home: ProfileSettingsScreen(appState: appState),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Budi Santoso'), findsNWidgets(2));
    expect(find.text('budi.santoso@gmail.com'), findsNWidgets(2));
    expect(find.textContaining('Tambahkan Akun Google'), findsOneWidget);
    expect(find.byKey(const Key('settings-tab-medical')), findsOneWidget);

    await tester.tap(find.byKey(const Key('settings-tab-privacy')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Mode Kontras Tinggi'), findsOneWidget);
    expect(find.textContaining('Hak Data Pasien'), findsOneWidget);

    await tester.tap(find.byKey(const Key('settings-tab-notifications')));
    await tester.pumpAndSettle();
    expect(find.textContaining('Notifikasi In-App Sistem'), findsOneWidget);
    expect(find.text('Analisis'), findsNothing);
  });
}
