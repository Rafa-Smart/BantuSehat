import '../entities/adherence_log_entity.dart';
import '../repositories/i_reminder_repository.dart';

class RecordAdherenceUseCase {
  final IReminderRepository _repository;

  RecordAdherenceUseCase(this._repository);

  Future<AdherenceLogEntity> execute({
    required String id,
    required String reminderId,
    required String scheduledTime,
    required AdherenceAction action,
    DateTime? recordedAt,
  }) async {
    final log = AdherenceLogEntity(
      id: id,
      reminderId: reminderId,
      scheduledTime: scheduledTime,
      recordedAt: recordedAt ?? DateTime.now(),
      scheduledDate: recordedAt ?? DateTime.now(),
      action: action,
      synced: false,
    );

    await _repository.recordAdherence(log);
    return log;
  }
}
