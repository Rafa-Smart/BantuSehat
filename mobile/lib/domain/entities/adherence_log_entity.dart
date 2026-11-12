enum AdherenceAction { taken, snoozed, skipped }

class AdherenceLogEntity {
  final String id;
  final String reminderId;
  final String scheduledTime;
  final DateTime recordedAt;
  final AdherenceAction action;
  final bool synced;

  const AdherenceLogEntity({
    required this.id,
    required this.reminderId,
    required this.scheduledTime,
    required this.recordedAt,
    required this.action,
    this.synced = false,
  });

  Map<String, dynamic> toJson() => {
    'id': id,
    'reminder_id': reminderId,
    'scheduled_time': scheduledTime,
    'recorded_at': recordedAt.toIso8601String(),
    'action': action == AdherenceAction.taken
        ? 'taken'
        : action == AdherenceAction.snoozed
            ? 'snoozed'
            : 'skipped',
    'synced': synced,
  };

  factory AdherenceLogEntity.fromJson(Map<String, dynamic> json) {
    return AdherenceLogEntity(
      id: json['id'] as String,
      reminderId: json['reminder_id'] as String,
      scheduledTime: json['scheduled_time'] as String,
      recordedAt: DateTime.tryParse(json['recorded_at'] as String? ?? '') ??
          DateTime.now(),
      action: (json['action'] as String?) == 'snoozed'
          ? AdherenceAction.snoozed
          : (json['action'] as String?) == 'skipped'
              ? AdherenceAction.skipped
              : AdherenceAction.taken,
      synced: json['synced'] as bool? ?? false,
    );
  }
}
