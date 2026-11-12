import '../entities/adherence_log_entity.dart';
import '../repositories/i_reminder_repository.dart';

class GetAdherenceLogsUseCase {
  final IReminderRepository _repository;

  GetAdherenceLogsUseCase(this._repository);

  Future<List<AdherenceLogEntity>> execute({String? reminderId}) async {
    return await _repository.getAdherenceLogs(reminderId: reminderId);
  }
}
