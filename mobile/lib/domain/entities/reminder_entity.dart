enum ReminderType { medication, woundCare }

enum ReminderSource { triageChat, woundScan, manual }

class ReminderEntity {
  final String id;
  final String patientId;
  final String title;
  final ReminderType type;
  final String? dosageInstructions;
  final List<String> scheduledTimes; // e.g. ["07:00", "13:00", "19:00"]
  final DateTime startDate;
  final DateTime? endDate;
  final bool isActive;
  final ReminderSource source;
  final DateTime updatedAt;
  final bool synced;

  const ReminderEntity({
    required this.id,
    required this.patientId,
    required this.title,
    required this.type,
    this.dosageInstructions,
    required this.scheduledTimes,
    required this.startDate,
    this.endDate,
    this.isActive = true,
    this.source = ReminderSource.manual,
    required this.updatedAt,
    this.synced = false,
  });

  ReminderEntity copyWith({
    String? id,
    String? patientId,
    String? title,
    ReminderType? type,
    String? dosageInstructions,
    List<String>? scheduledTimes,
    DateTime? startDate,
    DateTime? endDate,
    bool? isActive,
    ReminderSource? source,
    DateTime? updatedAt,
    bool? synced,
  }) {
    return ReminderEntity(
      id: id ?? this.id,
      patientId: patientId ?? this.patientId,
      title: title ?? this.title,
      type: type ?? this.type,
      dosageInstructions: dosageInstructions ?? this.dosageInstructions,
      scheduledTimes: scheduledTimes ?? this.scheduledTimes,
      startDate: startDate ?? this.startDate,
      endDate: endDate ?? this.endDate,
      isActive: isActive ?? this.isActive,
      source: source ?? this.source,
      updatedAt: updatedAt ?? this.updatedAt,
      synced: synced ?? this.synced,
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'patient_id': patientId,
    'title': title,
    'reminder_type': type == ReminderType.medication ? 'medication' : 'wound_care',
    'dosage_instructions': dosageInstructions,
    'scheduled_times': scheduledTimes,
    'start_date': startDate.toIso8601String().substring(0, 10),
    'end_date': endDate?.toIso8601String().substring(0, 10),
    'is_active': isActive,
    'source': source == ReminderSource.triageChat
        ? 'triage_chat'
        : source == ReminderSource.woundScan
            ? 'wound_scan'
            : 'manual',
    'updated_at': updatedAt.toIso8601String(),
    'synced': synced,
  };

  factory ReminderEntity.fromJson(Map<String, dynamic> json) {
    return ReminderEntity(
      id: json['id'] as String,
      patientId: json['patient_id'] as String? ?? '',
      title: json['title'] as String? ?? '',
      type: (json['reminder_type'] as String?) == 'wound_care'
          ? ReminderType.woundCare
          : ReminderType.medication,
      dosageInstructions: json['dosage_instructions'] as String?,
      scheduledTimes: (json['scheduled_times'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          const [],
      startDate: DateTime.tryParse(json['start_date'] as String? ?? '') ??
          DateTime.now(),
      endDate: json['end_date'] != null
          ? DateTime.tryParse(json['end_date'] as String)
          : null,
      isActive: json['is_active'] as bool? ?? true,
      source: (json['source'] as String?) == 'triage_chat'
          ? ReminderSource.triageChat
          : (json['source'] as String?) == 'wound_scan'
              ? ReminderSource.woundScan
              : ReminderSource.manual,
      updatedAt: DateTime.tryParse(json['updated_at'] as String? ?? '') ??
          DateTime.now(),
      synced: json['synced'] as bool? ?? false,
    );
  }
}
