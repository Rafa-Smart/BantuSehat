import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/services/notification_center_service.dart';
import 'package:healty_mobile/domain/entities/notification_entities.dart';
import 'package:healty_mobile/domain/repositories/i_notification_center_repository.dart';

void main() {
  late Directory dir;
  late String? activeAccount;

  NotificationCenterService service() => NotificationCenterService(
    directoryProvider: () async => dir,
    accountIdProvider: () => activeAccount,
  );

  NotificationCenterSnapshot snapshotWith(String title) =>
      NotificationCenterSnapshot(
        items: [
          InAppNotificationEntity(
            id: title,
            channel: 'in_app',
            category: 'pengingat',
            title: title,
            message: 'pesan $title',
            createdAt: DateTime.utc(2026, 12, 14),
          ),
        ],
        prefs: NotificationPreferencesEntity.fromJson(const {}),
        activity: FeatureActivityState.fromJson(const {}),
      );

  setUp(() {
    dir = Directory.systemTemp.createTempSync('notif_isolation_');
    activeAccount = null;
  });

  tearDown(() {
    if (dir.existsSync()) dir.deleteSync(recursive: true);
  });

  test(
    'feed akun A tidak terlihat oleh akun B di perangkat yang sama',
    () async {
      activeAccount = 'user-a';
      await service().save(snapshotWith('Obat A'));

      activeAccount = 'user-b';
      final forB = await service().load();
      expect(forB.items, isEmpty);

      activeAccount = 'user-a';
      final forA = await service().load();
      expect(forA.items.map((e) => e.title), ['Obat A']);
    },
  );

  test('tanpa akun aktif memakai feed tamu yang terpisah', () async {
    activeAccount = 'user-a';
    await service().save(snapshotWith('Obat A'));

    activeAccount = null;
    final guest = await service().load();
    expect(guest.items, isEmpty);
  });
}
