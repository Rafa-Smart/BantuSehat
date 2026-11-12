import '../repositories/i_reminder_repository.dart';

class SyncRemindersUseCase {
  final IReminderRepository _repository;

  SyncRemindersUseCase(this._repository);

  Future<int> execute() async {
    return await _repository.syncWithCloud();
  }
}
