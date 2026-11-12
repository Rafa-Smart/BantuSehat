import '../../domain/entities/reminder_entity.dart';
import '../../domain/entities/adherence_log_entity.dart';

class LocalReminderDataSource {
  final Map<String, ReminderEntity> _reminders = {};
  final List<AdherenceLogEntity> _logs = [];

  LocalReminderDataSource({
    List<ReminderEntity>? initialReminders,
    List<AdherenceLogEntity>? initialLogs,
  }) {
    if (initialReminders != null) {
      for (final r in initialReminders) {
        _reminders[r.id] = r;
      }
    }
    if (initialLogs != null) {
      _logs.addAll(initialLogs);
    }
  }

  Future<List<ReminderEntity>> getAllReminders() async {
    return _reminders.values.toList();
  }

  Future<ReminderEntity?> getReminderById(String id) async {
    return _reminders[id];
  }

  Future<void> upsertReminder(ReminderEntity reminder) async {
    _reminders[reminder.id] = reminder;
  }

  Future<void> deleteReminder(String id) async {
    _reminders.remove(id);
  }

  Future<void> addAdherenceLog(AdherenceLogEntity log) async {
    _logs.add(log);
  }

  Future<List<AdherenceLogEntity>> getAdherenceLogs({String? reminderId}) async {
    if (reminderId == null) {
      return List.unmodifiable(_logs);
    }
    return _logs.where((l) => l.reminderId == reminderId).toList();
  }

  Future<List<ReminderEntity>> getUnsyncedReminders() async {
    return _reminders.values.where((r) => !r.synced).toList();
  }

  Future<List<AdherenceLogEntity>> getUnsyncedLogs() async {
    return _logs.where((l) => !l.synced).toList();
  }

  Future<void> markRemindersSynced(List<String> ids) async {
    for (final id in ids) {
      final existing = _reminders[id];
      if (existing != null) {
        _reminders[id] = existing.copyWith(synced: true);
      }
    }
  }

  Future<void> markLogsSynced(List<String> ids) async {
    for (var i = 0; i < _logs.length; i++) {
      if (ids.contains(_logs[i].id)) {
        _logs[i] = AdherenceLogEntity(
          id: _logs[i].id,
          reminderId: _logs[i].reminderId,
          scheduledTime: _logs[i].scheduledTime,
          recordedAt: _logs[i].recordedAt,
          action: _logs[i].action,
          synced: true,
        );
      }
    }
  }
}
