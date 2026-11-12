import '../../domain/entities/reminder_entity.dart';
import '../../domain/entities/adherence_log_entity.dart';
import '../../domain/repositories/i_reminder_repository.dart';
import '../datasources/local_reminder_datasource.dart';
import '../datasources/medical_remote_datasource.dart';
import '../services/android_alarm_service.dart';

class ReminderRepositoryImpl implements IReminderRepository {
  final LocalReminderDataSource _localDataSource;
  final AndroidAlarmService _alarmService;
  final MedicalRemoteDataSource _remoteDataSource;

  ReminderRepositoryImpl({
    LocalReminderDataSource? localDataSource,
    AndroidAlarmService? alarmService,
    MedicalRemoteDataSource? remoteDataSource,
  })  : _localDataSource = localDataSource ?? LocalReminderDataSource(),
        _alarmService = alarmService ?? const AndroidAlarmService(),
        _remoteDataSource = remoteDataSource ?? MedicalRemoteDataSource();

  @override
  Future<List<ReminderEntity>> getReminders() async {
    return await _localDataSource.getAllReminders();
  }

  @override
  Future<void> saveReminder(ReminderEntity reminder) async {
    await _localDataSource.upsertReminder(reminder);

    // Schedule Android native alarm for each time slot
    if (reminder.isActive) {
      for (final time in reminder.scheduledTimes) {
        await _alarmService.scheduleExactAlarm(
          reminderId: '${reminder.id}_$time',
          title: reminder.type == ReminderType.medication
              ? 'Waktunya Minum Obat: ${reminder.title}'
              : 'Jadwal Rawat Luka: ${reminder.title}',
          time: time,
          message: reminder.dosageInstructions ?? 'Buka HEALTY untuk detail instruksi.',
        );
      }
    } else {
      for (final time in reminder.scheduledTimes) {
        await _alarmService.cancelAlarm('${reminder.id}_$time');
      }
    }
  }

  @override
  Future<void> toggleReminderActive(String id, bool isActive) async {
    final existing = await _localDataSource.getReminderById(id);
    if (existing == null) return;

    final updated = existing.copyWith(
      isActive: isActive,
      updatedAt: DateTime.now(),
      synced: false,
    );
    await saveReminder(updated);
  }

  @override
  Future<void> deleteReminder(String id) async {
    final existing = await _localDataSource.getReminderById(id);
    if (existing != null) {
      for (final time in existing.scheduledTimes) {
        await _alarmService.cancelAlarm('${existing.id}_$time');
      }
    }
    await _localDataSource.deleteReminder(id);
  }

  @override
  Future<void> recordAdherence(AdherenceLogEntity log) async {
    await _localDataSource.addAdherenceLog(log);
  }

  @override
  Future<List<AdherenceLogEntity>> getAdherenceLogs({String? reminderId}) async {
    return await _localDataSource.getAdherenceLogs(reminderId: reminderId);
  }

  @override
  Future<int> syncWithCloud() async {
    final unsyncedReminders = await _localDataSource.getUnsyncedReminders();
    final unsyncedLogs = await _localDataSource.getUnsyncedLogs();

    if (unsyncedReminders.isEmpty && unsyncedLogs.isEmpty) {
      return 0;
    }

    try {
      final payloadReminders = unsyncedReminders.map((r) => r.toJson()).toList();
      final payloadLogs = unsyncedLogs.map((l) => l.toJson()).toList();

      final res = await _remoteDataSource.syncReminders(
        reminders: payloadReminders,
        adherenceLogs: payloadLogs,
      );

      if (res['status'] == 'success') {
        await _localDataSource.markRemindersSynced(
          unsyncedReminders.map((r) => r.id).toList(),
        );
        await _localDataSource.markLogsSynced(
          unsyncedLogs.map((l) => l.id).toList(),
        );

        // Merge active reminders returned by server
        final serverActives = res['active_reminders'];
        if (serverActives is List) {
          for (final item in serverActives) {
            if (item is Map<String, dynamic>) {
              final parsed = ReminderEntity.fromJson(item).copyWith(synced: true);
              await _localDataSource.upsertReminder(parsed);
            }
          }
        }
      }

      return unsyncedReminders.length + unsyncedLogs.length;
    } catch (_) {
      // Offline-first graceful fallback: tetap tersimpan di lokal
      return 0;
    }
  }
}
