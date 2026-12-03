import '../entities/notification_entities.dart';

class NotificationCenterSnapshot {
  final List<InAppNotificationEntity> items;
  final NotificationPreferencesEntity prefs;
  final FeatureActivitySnapshot activity;

  const NotificationCenterSnapshot({
    required this.items,
    required this.prefs,
    required this.activity,
  });
}

abstract interface class INotificationCenterRepository {
  Future<NotificationCenterSnapshot> load();
  Future<void> save(NotificationCenterSnapshot snapshot);
  NotificationCenterSnapshot mergeInactivitySuggestions(
    NotificationCenterSnapshot current, {
    DateTime? now,
  });
}
