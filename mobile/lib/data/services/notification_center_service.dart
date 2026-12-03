import 'dart:convert';
import 'dart:io';

import 'package:path_provider/path_provider.dart';

import '../../domain/entities/notification_entities.dart';
import '../../domain/repositories/i_notification_center_repository.dart';

/// Pure local persistence + smart inactivity evaluation without external dependencies.
class NotificationCenterService implements INotificationCenterRepository {
  final InactivityAnalyzer analyzer;
  final Future<Directory> Function()? directoryProvider;

  const NotificationCenterService({
    this.analyzer = const InactivityAnalyzer(),
    this.directoryProvider,
  });

  Future<File> _storageFile() async {
    final dir =
        await (directoryProvider?.call() ?? getApplicationDocumentsDirectory());
    return File('${dir.path}/bantusehat_notifications_v1.json');
  }

  @override
  Future<NotificationCenterSnapshot> load() async {
    try {
      final file = await _storageFile();
      if (!await file.exists()) {
        return const NotificationCenterSnapshot(
          items: [],
          prefs: NotificationPreferencesEntity(),
          activity: FeatureActivitySnapshot(),
        );
      }
      final raw = await file.readAsString();
      final decoded = jsonDecode(raw);
      if (decoded is! Map) {
        return const NotificationCenterSnapshot(
          items: [],
          prefs: NotificationPreferencesEntity(),
          activity: FeatureActivitySnapshot(),
        );
      }
      final json = Map<String, dynamic>.from(decoded);
      final rawItems = json['items'] as List? ?? const [];
      final items = rawItems
          .whereType<Map>()
          .map((e) => InAppNotificationEntity.fromJson(Map<String, dynamic>.from(e)))
          .toList(growable: false);
      final prefsJson = json['prefs'] is Map
          ? Map<String, dynamic>.from(json['prefs'] as Map)
          : const <String, dynamic>{};
      final actJson = json['activity'] is Map
          ? Map<String, dynamic>.from(json['activity'] as Map)
          : const <String, dynamic>{};
      return NotificationCenterSnapshot(
        items: items,
        prefs: NotificationPreferencesEntity.fromJson(prefsJson),
        activity: FeatureActivitySnapshot(
          lastScreeningAt: DateTime.tryParse(
            actJson['last_screening_at']?.toString() ?? '',
          ),
          lastEarlyDetectionAt: DateTime.tryParse(
            actJson['last_early_detection_at']?.toString() ?? '',
          ),
          lastSoapAt: DateTime.tryParse(
            actJson['last_soap_at']?.toString() ?? '',
          ),
          lastReminderSyncAt: DateTime.tryParse(
            actJson['last_reminder_sync_at']?.toString() ?? '',
          ),
        ),
      );
    } catch (_) {
      return const NotificationCenterSnapshot(
        items: [],
        prefs: NotificationPreferencesEntity(),
        activity: FeatureActivitySnapshot(),
      );
    }
  }

  @override
  Future<void> save(NotificationCenterSnapshot snapshot) async {
    try {
      final file = await _storageFile();
      final payload = {
        'items': snapshot.items.take(40).map((e) => e.toJson()).toList(),
        'prefs': snapshot.prefs.toJson(),
        'activity': {
          if (snapshot.activity.lastScreeningAt != null)
            'last_screening_at':
                snapshot.activity.lastScreeningAt!.toUtc().toIso8601String(),
          if (snapshot.activity.lastEarlyDetectionAt != null)
            'last_early_detection_at': snapshot.activity.lastEarlyDetectionAt!
                .toUtc()
                .toIso8601String(),
          if (snapshot.activity.lastSoapAt != null)
            'last_soap_at':
                snapshot.activity.lastSoapAt!.toUtc().toIso8601String(),
          if (snapshot.activity.lastReminderSyncAt != null)
            'last_reminder_sync_at': snapshot.activity.lastReminderSyncAt!
                .toUtc()
                .toIso8601String(),
        },
      };
      await file.writeAsString(jsonEncode(payload), flush: true);
    } catch (_) {
      // Non-fatal storage error
    }
  }

  @override
  NotificationCenterSnapshot mergeInactivitySuggestions(
    NotificationCenterSnapshot current, {
    DateTime? now,
  }) {
    final generated = analyzer.analyze(
      activity: current.activity,
      prefs: current.prefs,
      now: now,
    );
    if (generated.isEmpty) return current;
    final existingIds = current.items.map((e) => e.id).toSet();
    final fresh = generated.where((g) => !existingIds.contains(g.id)).toList();
    if (fresh.isEmpty) return current;
    return NotificationCenterSnapshot(
      items: [...fresh, ...current.items].take(40).toList(),
      prefs: current.prefs,
      activity: current.activity,
    );
  }
}
