// Pure Dart domain entities and Smart Inactivity Analyzer for Mobile Notifications.
// Mirrors Web NotificationCenterStore & NotificationPreferencesCard without external packages.

class InAppNotificationEntity {
  final String id;
  final String title;
  final String message;
  final String category; // 'reminder' | 'clinical' | 'inactivity' | 'system'
  final DateTime createdAt;
  final bool read;
  final String? actionRoute; // e.g. 'chat', 'screening', 'early_detection', 'soap'

  const InAppNotificationEntity({
    required this.id,
    required this.title,
    required this.message,
    this.category = 'system',
    required this.createdAt,
    this.read = false,
    this.actionRoute,
  });

  InAppNotificationEntity copyWith({bool? read}) => InAppNotificationEntity(
    id: id,
    title: title,
    message: message,
    category: category,
    createdAt: createdAt,
    read: read ?? this.read,
    actionRoute: actionRoute,
  );

  Map<String, dynamic> toJson() => {
    'id': id,
    'title': title,
    'message': message,
    'category': category,
    'created_at': createdAt.toUtc().toIso8601String(),
    'read': read,
    if (actionRoute != null) 'action_route': actionRoute,
  };

  factory InAppNotificationEntity.fromJson(Map<String, dynamic> json) =>
      InAppNotificationEntity(
        id: json['id']?.toString() ?? '',
        title: json['title']?.toString() ?? 'Notifikasi',
        message: json['message']?.toString() ?? '',
        category: json['category']?.toString() ?? 'system',
        createdAt:
            DateTime.tryParse(json['created_at']?.toString() ?? '') ??
            DateTime.now().toUtc(),
        read: json['read'] == true,
        actionRoute: json['action_route']?.toString(),
      );
}

class NotificationPreferencesEntity {
  final bool systemNotificationsEnabled;
  final bool telegramNotificationsEnabled;
  final bool inactivityRemindersEnabled;
  final int inactivityThresholdDays;

  const NotificationPreferencesEntity({
    this.systemNotificationsEnabled = true,
    this.telegramNotificationsEnabled = true,
    this.inactivityRemindersEnabled = true,
    this.inactivityThresholdDays = 7,
  });

  NotificationPreferencesEntity copyWith({
    bool? systemNotificationsEnabled,
    bool? telegramNotificationsEnabled,
    bool? inactivityRemindersEnabled,
    int? inactivityThresholdDays,
  }) => NotificationPreferencesEntity(
    systemNotificationsEnabled:
        systemNotificationsEnabled ?? this.systemNotificationsEnabled,
    telegramNotificationsEnabled:
        telegramNotificationsEnabled ?? this.telegramNotificationsEnabled,
    inactivityRemindersEnabled:
        inactivityRemindersEnabled ?? this.inactivityRemindersEnabled,
    inactivityThresholdDays:
        inactivityThresholdDays ?? this.inactivityThresholdDays,
  );

  Map<String, dynamic> toJson() => {
    'system_notifications_enabled': systemNotificationsEnabled,
    'telegram_notifications_enabled': telegramNotificationsEnabled,
    'inactivity_reminders_enabled': inactivityRemindersEnabled,
    'inactivity_threshold_days': inactivityThresholdDays,
  };

  factory NotificationPreferencesEntity.fromJson(Map<String, dynamic> json) =>
      NotificationPreferencesEntity(
        systemNotificationsEnabled:
            json['system_notifications_enabled'] as bool? ?? true,
        telegramNotificationsEnabled:
            json['telegram_notifications_enabled'] as bool? ?? true,
        inactivityRemindersEnabled:
            json['inactivity_reminders_enabled'] as bool? ?? true,
        inactivityThresholdDays:
            (json['inactivity_threshold_days'] as int?)?.clamp(1, 30) ?? 7,
      );
}

class FeatureActivitySnapshot {
  final DateTime? lastScreeningAt;
  final DateTime? lastEarlyDetectionAt;
  final DateTime? lastSoapAt;
  final DateTime? lastReminderSyncAt;

  const FeatureActivitySnapshot({
    this.lastScreeningAt,
    this.lastEarlyDetectionAt,
    this.lastSoapAt,
    this.lastReminderSyncAt,
  });
}

/// Pure Dart Smart Feature & Inactivity Analyzer (mirrors Web inactivity analyzer).
class InactivityAnalyzer {
  const InactivityAnalyzer();

  List<InAppNotificationEntity> analyze({
    required FeatureActivitySnapshot activity,
    required NotificationPreferencesEntity prefs,
    DateTime? now,
  }) {
    if (!prefs.inactivityRemindersEnabled || !prefs.systemNotificationsEnabled) {
      return const [];
    }
    final current = (now ?? DateTime.now()).toUtc();
    final threshold = Duration(days: prefs.inactivityThresholdDays);
    final suggestions = <InAppNotificationEntity>[];

    void check(
      String id,
      DateTime? lastAt,
      String title,
      String message,
      String route,
    ) {
      if (lastAt == null || current.difference(lastAt.toUtc()) >= threshold) {
        suggestions.add(
          InAppNotificationEntity(
            id: 'inactivity-$id-${current.year}-${current.month}-${current.day}',
            title: title,
            message: message,
            category: 'inactivity',
            createdAt: current,
            actionRoute: route,
          ),
        );
      }
    }

    check(
      'early-detection',
      activity.lastEarlyDetectionAt,
      'Waktunya Cek Deteksi Dini Mandiri',
      'Sudah lebih dari ${prefs.inactivityThresholdDays} hari sejak uji mata, pendengaran, kognitif, atau motorik terakhir Anda.',
      'early_detection',
    );
    check(
      'screening',
      activity.lastScreeningAt,
      'Periksa Gejala via Skrining Terpandu',
      'Pantau kondisi kesehatan Anda secara berkala dengan kuesioner skrining klinis Kemenkes.',
      'screening',
    );
    check(
      'soap',
      activity.lastSoapAt,
      'Perbarui Ringkasan RME & SOAP',
      'Simpan dan sinkronkan catatan RME terbaru agar siap dibaca dokter saat kunjungan.',
      'soap',
    );
    return suggestions;
  }
}
