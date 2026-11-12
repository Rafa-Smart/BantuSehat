import '../entities/reminder_entity.dart';
import '../repositories/i_reminder_repository.dart';

class ScheduleWoundCareReminderUseCase {
  final IReminderRepository _repository;

  ScheduleWoundCareReminderUseCase(this._repository);

  Future<ReminderEntity> execute({
    required String id,
    required String patientId,
    required String woundTitle,
    String? instructions,
    required List<String> scheduledTimes,
    DateTime? startDate,
    DateTime? endDate,
    ReminderSource source = ReminderSource.woundScan,
  }) async {
    final start = startDate ?? DateTime.now();
    final reminder = ReminderEntity(
      id: id,
      patientId: patientId,
      title: woundTitle.trim(),
      type: ReminderType.woundCare,
      dosageInstructions: instructions,
      scheduledTimes: scheduledTimes,
      startDate: start,
      endDate: endDate,
      isActive: true,
      source: source,
      updatedAt: DateTime.now(),
      synced: false,
    );

    await _repository.saveReminder(reminder);
    return reminder;
  }
}
