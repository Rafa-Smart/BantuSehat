import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/multi_account_vault.dart';
import 'package:healty_mobile/domain/entities/multi_account_session.dart';

void main() {
  group('MultiAccountVault with InMemoryVaultStorage', () {
    late InMemoryVaultStorage mockStorage;
    late MultiAccountVault vault;

    final dummySession = StoredAccountSession(
      userId: 'usr-100',
      email: 'dokter.keluarga@gmail.com',
      displayName: 'Dokter Keluarga',
      provider: 'google',
      refreshToken: 'tok-xyz',
      lastActiveAt: DateTime.parse('2026-11-24T12:00:00.000Z'),
    );

    setUp(() {
      mockStorage = InMemoryVaultStorage();
      vault = MultiAccountVault(storage: mockStorage);
    });

    test('loadRegistry returns empty registry on cold start', () async {
      final reg = await vault.loadRegistry();
      expect(reg.accounts, isEmpty);
      expect(reg.activeUserId, isEmpty);
    });

    test('addAccount persists session and retrieves it as active', () async {
      await vault.addAccount(dummySession, setActive: true);
      final active = await vault.getActiveSession();

      expect(active?.userId, 'usr-100');
      expect(active?.email, 'dokter.keluarga@gmail.com');
      expect(active?.displayName, 'Dokter Keluarga');
    });

    test('removeAccount deletes session from vault', () async {
      await vault.addAccount(dummySession, setActive: true);
      await vault.removeAccount('usr-100');

      final active = await vault.getActiveSession();
      expect(active, isNull);
      final reg = await vault.loadRegistry();
      expect(reg.accounts, isEmpty);
    });

    test('clearAll removes all keys from vault', () async {
      await vault.addAccount(dummySession, setActive: true);
      await vault.clearAll();

      final reg = await vault.loadRegistry();
      expect(reg.accounts, isEmpty);
    });
  });
}
