import '../entities/reminder_entity.dart';
import '../repositories/i_reminder_repository.dart';

class ScheduleMedicationReminderUseCase {
  final IReminderRepository _repository;

  ScheduleMedicationReminderUseCase(this._repository);

  Future<ReminderEntity> execute({
    required String id,
    required String patientId,
    required String medicineName,
    String? dosageInstructions,
    required List<String> scheduledTimes,
    DateTime? startDate,
    DateTime? endDate,
    ReminderSource source = ReminderSource.manual,
  }) async {
    final start = startDate ?? DateTime.now();
    final reminder = ReminderEntity(
      id: id,
      patientId: patientId,
      title: medicineName.trim(),
      type: ReminderType.medication,
      dosageInstructions: dosageInstructions,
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
