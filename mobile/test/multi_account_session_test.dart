import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/multi_account_session.dart';

void main() {
  group('StoredAccountSession & MultiAccountRegistry', () {
    test('serialization round-trip succeeds', () {
      final session = StoredAccountSession(
        userId: 'uuid-123',
        email: 'budi@gmail.com',
        displayName: 'Budi Santoso',
        avatarUrl: 'https://example.com/avatar.jpg',
        provider: 'google',
        refreshToken: 'refresh-token-xyz',
        lastActiveAt: DateTime.parse('2026-11-24T10:00:00.000Z'),
      );

      final json = session.toJson();
      final revived = StoredAccountSession.fromJson(json);

      expect(revived.userId, 'uuid-123');
      expect(revived.email, 'budi@gmail.com');
      expect(revived.displayName, 'Budi Santoso');
      expect(revived.avatarUrl, 'https://example.com/avatar.jpg');
      expect(revived.provider, 'google');
      expect(revived.refreshToken, 'refresh-token-xyz');
      expect(revived.lastActiveAt, DateTime.parse('2026-11-24T10:00:00.000Z'));
    });

    test('upsert adds and enforces max 5 accounts', () {
      var registry = MultiAccountRegistry.empty();
      for (var i = 1; i <= 6; i++) {
        registry = registry.upsertAccount(
          StoredAccountSession(
            userId: 'user-$i',
            email: 'user$i@gmail.com',
            displayName: 'User $i',
            provider: 'google',
            refreshToken: 'token-$i',
            lastActiveAt: DateTime(2026, 11, i),
          ),
          setActive: true,
        );
      }

      expect(registry.accounts.length, 5);
      expect(registry.activeUserId, 'user-6');
      expect(registry.accounts.any((a) => a.userId == 'user-1'), isFalse);
    });

    test('removeAccount switches active user if removed was active', () {
      final acc1 = StoredAccountSession(
        userId: 'user-1',
        email: 'user1@gmail.com',
        displayName: 'User 1',
        provider: 'google',
        refreshToken: 'token-1',
        lastActiveAt: DateTime(2026, 11, 1),
      );
      final acc2 = StoredAccountSession(
        userId: 'user-2',
        email: 'user2@gmail.com',
        displayName: 'User 2',
        provider: 'google',
        refreshToken: 'token-2',
        lastActiveAt: DateTime(2026, 11, 2),
      );

      var registry = MultiAccountRegistry.empty();
      registry = registry.upsertAccount(acc1, setActive: true);
      registry = registry.upsertAccount(acc2, setActive: false);

      final updated = registry.removeAccount('user-1');
      expect(updated.accounts.length, 1);
      expect(updated.activeUserId, 'user-2');
    });
  });
}
