enum AdherenceAction { taken, snoozed, skipped }

class AdherenceLogEntity {
  final String id;
  final String reminderId;
  final String scheduledTime;
  final DateTime recordedAt;
  final DateTime? scheduledDate;
  final AdherenceAction action;
  final bool synced;

  const AdherenceLogEntity({
    required this.id,
    required this.reminderId,
    required this.scheduledTime,
    required this.recordedAt,
    this.scheduledDate,
    required this.action,
    this.synced = false,
  });

  Map<String, dynamic> toJson() => {
    'id': id,
    'reminder_id': reminderId,
    'scheduled_time': scheduledTime,
    'recorded_at': recordedAt.toUtc().toIso8601String(),
    'scheduled_date':
        '${(scheduledDate ?? recordedAt).year.toString().padLeft(4, '0')}-${(scheduledDate ?? recordedAt).month.toString().padLeft(2, '0')}-${(scheduledDate ?? recordedAt).day.toString().padLeft(2, '0')}',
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
      recordedAt:
          DateTime.tryParse(json['recorded_at'] as String? ?? '') ??
          DateTime.now(),
      scheduledDate: DateTime.tryParse(json['scheduled_date'] as String? ?? ''),
      action: (json['action'] as String?) == 'snoozed'
          ? AdherenceAction.snoozed
          : (json['action'] as String?) == 'skipped'
          ? AdherenceAction.skipped
          : AdherenceAction.taken,
      synced: json['synced'] as bool? ?? false,
    );
  }
}
