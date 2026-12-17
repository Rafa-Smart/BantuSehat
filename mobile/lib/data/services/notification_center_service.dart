import 'dart:convert';
import 'dart:io';

import 'package:path_provider/path_provider.dart';

import '../../domain/entities/notification_entities.dart';
import '../../domain/repositories/i_notification_center_repository.dart';

/// Persistensi lokal feed notifikasi, preferensi, dan aktivitas fitur.
/// Bentuk data mengikuti web (`healty_notification_prefs_v1`, `healty_feature_activity_v1`,
/// `healty_system_notifications_v1`) agar aturan yang sama berlaku di kedua platform.
class NotificationCenterService implements INotificationCenterRepository {
  final Future<Directory> Function()? directoryProvider;

  /// Id akun aktif. Feed, preferensi, dan aktivitas disimpan per akun agar
  /// akun lain di perangkat yang sama tidak melihat notifikasi akun ini.
  final String? Function()? accountIdProvider;

  const NotificationCenterService({
    this.directoryProvider,
    this.accountIdProvider,
  });

  Future<File> _storageFile() async {
    final dir =
        await (directoryProvider?.call() ?? getApplicationDocumentsDirectory());
    final accountId = accountIdProvider?.call()?.trim();
    final scope = (accountId == null || accountId.isEmpty)
        ? 'guest'
        : accountId.replaceAll(RegExp(r'[^A-Za-z0-9_-]'), '_');
    return File('${dir.path}/bantusehat_notifications_${scope}_v1.json');
  }

  @override
  Future<NotificationCenterSnapshot> load() async {
    try {
      final file = await _storageFile();
      if (!await file.exists()) return NotificationCenterSnapshot.empty;
      final json = jsonDecode(await file.readAsString());
      if (json is! Map) return NotificationCenterSnapshot.empty;
      final rawItems = json['items'];
      final items = rawItems is List
          ? rawItems
                .whereType<Map>()
                .map(
                  (e) => InAppNotificationEntity.tryFromJson(
                    Map<String, dynamic>.from(e),
                  ),
                )
                .whereType<InAppNotificationEntity>()
                .take(notificationFeedLimit)
                .toList(growable: false)
          : const <InAppNotificationEntity>[];
      final prefsJson = json['prefs'] is Map
          ? Map<String, dynamic>.from(json['prefs'] as Map)
          : const <String, dynamic>{};
      final activityJson = json['activity'] is Map
          ? Map<String, dynamic>.from(json['activity'] as Map)
          : const <String, dynamic>{};
      return NotificationCenterSnapshot(
        items: items,
        prefs: NotificationPreferencesEntity.fromJson(prefsJson),
        activity: FeatureActivityState.fromJson(activityJson),
      );
    } catch (_) {
      return NotificationCenterSnapshot.empty;
    }
  }

  @override
  Future<void> save(NotificationCenterSnapshot snapshot) async {
    try {
      final file = await _storageFile();
      final payload = {
        'items': snapshot.items
            .take(notificationFeedLimit)
            .map((e) => e.toJson())
            .toList(),
        'prefs': snapshot.prefs.toJson(),
        'activity': snapshot.activity.toJson(),
      };
      await file.writeAsString(jsonEncode(payload), flush: true);
    } catch (_) {
      // Penyimpanan lokal gagal: tidak fatal, state di memori tetap berlaku.
    }
  }
}
