import '../entities/reminder_entity.dart';
import '../entities/adherence_log_entity.dart';

abstract class IReminderRepository {
  Future<List<ReminderEntity>> getReminders();
  Future<void> saveReminder(ReminderEntity reminder);
  Future<void> updateReminder(ReminderEntity reminder);
  Future<void> toggleReminderActive(String id, bool isActive);
  Future<void> deleteReminder(String id);
  Future<void> recordAdherence(AdherenceLogEntity log);
  Future<void> correctDose(
    String reminderId,
    String scheduledTime,
    DateTime scheduledDate,
  );
  Future<List<AdherenceLogEntity>> getAdherenceLogs({String? reminderId});
  Future<int> syncWithCloud();
}
