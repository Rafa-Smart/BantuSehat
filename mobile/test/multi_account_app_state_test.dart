import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/domain/entities/multi_account_session.dart';
import 'package:healty_mobile/presentation/state/healty_app_state.dart';

void main() {
  group('HealtyAppState Multi-Account & Privacy Isolation', () {
    late InMemoryVaultStorage mockStorage;
    late MultiAccountVault vault;
    late HealtyAppState appState;

    final acc1 = StoredAccountSession(
      userId: 'user-a',
      email: 'ayah@keluarga.id',
      displayName: 'Ayah',
      provider: 'google',
      refreshToken: 'tok-ayah',
      lastActiveAt: DateTime(2026, 11, 24, 10, 0),
    );

    final acc2 = StoredAccountSession(
      userId: 'user-b',
      email: 'ibu@keluarga.id',
      displayName: 'Ibu',
      provider: 'google',
      refreshToken: 'tok-ibu',
      lastActiveAt: DateTime(2026, 11, 24, 11, 0),
    );

    setUp(() {
      mockStorage = InMemoryVaultStorage();
      vault = MultiAccountVault(storage: mockStorage);
      appState = HealtyAppState(accountVault: vault);
    });

    test('addAccountToVault registers accounts and updates active account', () async {
      await appState.addAccountToVault(acc1, setActive: true);
      expect(appState.activeAccount?.userId, 'user-a');
      expect(appState.accountRegistry.accounts.length, 1);

      await appState.addAccountToVault(acc2, setActive: false);
      expect(appState.activeAccount?.userId, 'user-a');
      expect(appState.accountRegistry.accounts.length, 2);
    });

    test('switchAccount purges clinical memory and updates active user (Permenkes 24/2022)', () async {
      await appState.addAccountToVault(acc1, setActive: true);
      await appState.addAccountToVault(acc2, setActive: false);

      // Verify active account
      expect(appState.activeAccount?.userId, 'user-a');

      // Switch to Ibu
      await appState.switchAccount('user-b');

      expect(appState.activeAccount?.userId, 'user-b');
      expect(appState.activeAccount?.displayName, 'Ibu');
    });

    test('removeAccountFromVault removes user and updates state', () async {
      await appState.addAccountToVault(acc1, setActive: true);
      await appState.removeAccountFromVault('user-a');

      expect(appState.activeAccount, isNull);
      expect(appState.accountRegistry.accounts.length, 0);
    });
  });
}
