import '../entities/reminder_entity.dart';
import '../repositories/i_reminder_repository.dart';

class GetActiveRemindersUseCase {
  final IReminderRepository _repository;

  GetActiveRemindersUseCase(this._repository);

  Future<List<ReminderEntity>> execute() async {
    final list = await _repository.getReminders();
    return list.where((r) => r.isActive).toList();
  }
}
