import '../entities/notification_entities.dart';

class NotificationCenterSnapshot {
  final List<InAppNotificationEntity> items;
  final NotificationPreferencesEntity prefs;
  final FeatureActivityState activity;

  const NotificationCenterSnapshot({
    required this.items,
    required this.prefs,
    required this.activity,
  });

  static const empty = NotificationCenterSnapshot(
    items: [],
    prefs: NotificationPreferencesEntity(),
    activity: FeatureActivityState(),
  );
}

abstract interface class INotificationCenterRepository {
  Future<NotificationCenterSnapshot> load();
  Future<void> save(NotificationCenterSnapshot snapshot);
}
