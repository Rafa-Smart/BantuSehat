import '../../domain/entities/reminder_entity.dart';
import '../../domain/entities/adherence_log_entity.dart';
import '../../domain/repositories/i_reminder_repository.dart';
import '../datasources/local_reminder_datasource.dart';
import '../datasources/medical_remote_datasource.dart';
import '../services/reminder_notification_service.dart';

class ReminderRepositoryImpl implements IReminderRepository {
  final LocalReminderDataSource _localDataSource;
  final ReminderNotificationService _alarmService;
  final MedicalRemoteDataSource _remoteDataSource;
  final Future<String?> Function()? currentPatientIdProvider;
  bool _nativeNotificationsEnabled = true;

  ReminderRepositoryImpl({
    LocalReminderDataSource? localDataSource,
    ReminderNotificationService? alarmService,
    MedicalRemoteDataSource? remoteDataSource,
    this.currentPatientIdProvider,
  }) : _localDataSource = localDataSource ?? LocalReminderDataSource(),
       _alarmService = alarmService ?? const ReminderNotificationService(),
       _remoteDataSource = remoteDataSource ?? MedicalRemoteDataSource();

  @override
  Future<List<ReminderEntity>> getReminders() async {
    final reminders = await _localDataSource.getAllReminders();
    final provider = currentPatientIdProvider;
    if (provider == null) return reminders;
    final patientId = await provider();
    if (patientId == null) return const [];
    return reminders.where((item) => item.patientId == patientId).toList();
  }

  @override
  Future<void> saveReminder(ReminderEntity reminder) async {
    final patientId = await currentPatientIdProvider?.call();
    if (currentPatientIdProvider != null && patientId != reminder.patientId) {
      throw StateError('Pengingat tidak cocok dengan akun yang sedang masuk.');
    }
    if (reminder.isActive && _nativeNotificationsEnabled) {
      if (reminder.scheduledTimes.isEmpty) {
        throw ArgumentError('Minimal satu waktu pengingat harus dipilih.');
      }
      final allowed = await _alarmService.requestNotificationPermission();
      if (!allowed) {
        throw StateError(
          'Aktifkan izin notifikasi dan alarm BantuSehat di pengaturan, lalu coba lagi.',
        );
      }
      final scheduledIds = <String>[];
      for (final time in reminder.scheduledTimes) {
        final alarmId = '${reminder.id}_$time';
        final scheduled = await _alarmService.scheduleExactAlarm(
          reminderId: alarmId,
          title: 'Pengingat BantuSehat',
          time: time,
          message: 'Buka aplikasi untuk melihat jadwal Anda.',
          startDate: reminder.startDate,
          endDate: reminder.endDate,
        );
        if (!scheduled) {
          for (final id in scheduledIds) {
            await _alarmService.cancelAlarm(id);
          }
          throw StateError(
            'Alarm $time gagal dijadwalkan. Periksa izin notifikasi/alarm dan rentang tanggal.',
          );
        }
        scheduledIds.add(alarmId);
      }
    } else if (!reminder.isActive) {
      for (final time in reminder.scheduledTimes) {
        final cancelled = await _alarmService.cancelAlarm(
          '${reminder.id}_$time',
        );
        if (!cancelled) {
          throw StateError(
            'Alarm $time gagal dibatalkan. Pengingat tetap aktif.',
          );
        }
      }
    }
    await _localDataSource.upsertReminder(reminder);
  }

  @override
  Future<void> updateReminder(ReminderEntity reminder) async {
    final existing = await _localDataSource.getReminderById(reminder.id);
    if (existing == null) throw StateError('Pengingat tidak ditemukan.');
    final patientId = await currentPatientIdProvider?.call();
    if (currentPatientIdProvider != null &&
        (existing.patientId != patientId || reminder.patientId != patientId)) {
      throw StateError('Pengingat tidak cocok dengan akun yang sedang masuk.');
    }
    if (existing.patientId != reminder.patientId ||
        existing.type != reminder.type) {
      throw StateError('Identitas pengingat tidak dapat diubah.');
    }

    try {
      await saveReminder(reminder);
    } catch (_) {
      // Scheduling a shared reminder/time replaces its pending Android alarm.
      // Reapply the old schedule if any new alarm fails partway through.
      try {
        await saveReminder(existing);
      } catch (_) {
        // Preserve the original scheduling error for the caller.
      }
      rethrow;
    }
    for (final time in existing.scheduledTimes.toSet().difference(
      reminder.scheduledTimes.toSet(),
    )) {
      final cancelled = await _alarmService.cancelAlarm('${existing.id}_$time');
      if (!cancelled) {
        // Restore the prior reminder and its alarms before reporting failure.
        await saveReminder(existing);
        for (final newTime in reminder.scheduledTimes.toSet().difference(
          existing.scheduledTimes.toSet(),
        )) {
          await _alarmService.cancelAlarm('${reminder.id}_$newTime');
        }
        throw StateError('Jadwal lama belum dapat diperbarui. Coba lagi.');
      }
    }
  }

  @override
  Future<void> toggleReminderActive(String id, bool isActive) async {
    final existing = await _localDataSource.getReminderById(id);
    if (existing == null) return;
    final patientId = await currentPatientIdProvider?.call();
    if (currentPatientIdProvider != null && existing.patientId != patientId) {
      return;
    }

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
    final patientId = await currentPatientIdProvider?.call();
    if (currentPatientIdProvider != null && existing?.patientId != patientId) {
      return;
    }
    if (existing != null) {
      for (final time in existing.scheduledTimes) {
        final cancelled = await _alarmService.cancelAlarm(
          '${existing.id}_$time',
        );
        if (!cancelled) {
          throw StateError(
            'Alarm $time gagal dibatalkan. Pengingat belum dihapus.',
          );
        }
      }
      await _localDataSource.upsertReminder(
        existing.copyWith(
          isActive: false,
          updatedAt: DateTime.now(),
          synced: false,
        ),
      );
    }
  }

  @override
  Future<void> recordAdherence(AdherenceLogEntity log) async {
    final ownedIds = await _ownedReminderIds();
    if (ownedIds != null && !ownedIds.contains(log.reminderId)) {
      throw StateError(
        'Pengingat tidak ditemukan untuk akun yang sedang masuk.',
      );
    }
    final date = log.scheduledDate ?? log.recordedAt;
    final existing = await _localDataSource.getAdherenceLogs(
      reminderId: log.reminderId,
    );
    if (existing.any((item) {
      final itemDate = item.scheduledDate ?? item.recordedAt;
      return item.scheduledTime == log.scheduledTime &&
          item.action == log.action &&
          itemDate.year == date.year &&
          itemDate.month == date.month &&
          itemDate.day == date.day;
    })) {
      throw StateError('Jadwal ini sudah dicatat hari ini.');
    }
    await _localDataSource.addAdherenceLog(log);
  }

  @override
  Future<void> correctDose(
    String reminderId,
    String scheduledTime,
    DateTime scheduledDate,
  ) async {
    final ownedIds = await _ownedReminderIds();
    if (ownedIds != null && !ownedIds.contains(reminderId)) {
      throw StateError('Pengingat tidak ditemukan untuk akun ini.');
    }
    final date =
        '${scheduledDate.year.toString().padLeft(4, '0')}-${scheduledDate.month.toString().padLeft(2, '0')}-${scheduledDate.day.toString().padLeft(2, '0')}';
    final state = await _remoteDataSource.correctDose(
      reminderId: reminderId,
      scheduledDate: date,
      scheduledTime: scheduledTime,
    );
    await _localDataSource.reconcileDoseStates([state]);
  }

  @override
  Future<List<AdherenceLogEntity>> getAdherenceLogs({
    String? reminderId,
  }) async {
    final logs = await _localDataSource.getAdherenceLogs(
      reminderId: reminderId,
    );
    final ownedIds = await _ownedReminderIds();
    if (ownedIds == null) return logs;
    return logs.where((log) => ownedIds.contains(log.reminderId)).toList();
  }

  @override
  Future<int> syncWithCloud() async {
    final currentPatientId = await currentPatientIdProvider?.call();
    if (currentPatientIdProvider != null && currentPatientId == null) return 0;
    final migrated = await _localDataSource.migrateLegacyIds();
    for (final entry in migrated.entries) {
      for (final time in entry.value.scheduledTimes) {
        await _alarmService.cancelAlarm('${entry.key}_$time');
      }
    }
    final ownedIds = await _ownedReminderIds();
    final unsyncedReminders = (await _localDataSource.getUnsyncedReminders())
        .where((item) => ownedIds == null || ownedIds.contains(item.id))
        .toList();
    final unsyncedLogs = (await _localDataSource.getUnsyncedLogs())
        .where((item) => ownedIds == null || ownedIds.contains(item.reminderId))
        .toList();

    try {
      final payloadReminders = unsyncedReminders
          .map((r) => r.toJson())
          .toList();
      final payloadLogs = unsyncedLogs.map((l) => l.toJson()).toList();

      final res = await _remoteDataSource.syncReminders(
        reminders: payloadReminders,
        adherenceLogs: payloadLogs,
      );

      if (res['status'] != 'success') {
        throw StateError('Sinkronisasi pengingat tidak dikonfirmasi server.');
      }
      try {
        final notificationStatus = await _remoteDataSource
            .getNotificationStatus();
        _nativeNotificationsEnabled =
            notificationStatus['native_enabled'] != false;
      } catch (_) {
        // Retain the last known preference if the settings endpoint is offline.
      }
      {
        await _localDataSource.markRemindersSynced(
          unsyncedReminders.map((r) => r.id).toList(),
        );
        await _localDataSource.markLogsSynced(
          unsyncedLogs.map((l) => l.id).toList(),
        );

        // Merge active reminders returned by server
        final serverActives = res['active_reminders'];
        final patientId = currentPatientId;
        if (serverActives is List) {
          for (final item in serverActives) {
            if (item is Map<String, dynamic>) {
              final parsed = ReminderEntity.fromJson(item)
                  .copyWith(patientId: patientId ?? '', synced: true);
              final previous = await _localDataSource.getReminderById(
                parsed.id,
              );
              if (previous != null) {
                for (final oldTime
                    in previous.scheduledTimes.toSet().difference(
                      parsed.scheduledTimes.toSet(),
                    )) {
                  await _alarmService.cancelAlarm('${parsed.id}_$oldTime');
                }
              }
              if (parsed.isActive && _nativeNotificationsEnabled) {
                for (final time in parsed.scheduledTimes) {
                  await _alarmService.scheduleExactAlarm(
                    reminderId: '${parsed.id}_$time',
                    title: 'Pengingat BantuSehat',
                    time: time,
                    message: 'Buka aplikasi untuk melihat jadwal Anda.',
                    startDate: parsed.startDate,
                    endDate: parsed.endDate,
                  );
                }
              }
              await _localDataSource.upsertReminder(parsed);
            }
          }
          await _retireRemindersRemovedElsewhere(
            serverActives,
            currentPatientId,
          );
        }
        final doseStates = res['dose_states'];
        if (doseStates is List) {
          await _localDataSource.reconcileDoseStates(doseStates);
        }
        final allReminders = await _localDataSource.getAllReminders();
        if (!_nativeNotificationsEnabled) {
          for (final reminder in allReminders) {
            for (final time in reminder.scheduledTimes) {
              await _alarmService.cancelAlarm('${reminder.id}_$time');
            }
          }
        } else if (doseStates is List) {
          final today = DateTime.now();
          final todayString =
              '${today.year.toString().padLeft(4, '0')}-${today.month.toString().padLeft(2, '0')}-${today.day.toString().padLeft(2, '0')}';
          for (final raw in doseStates) {
            if (raw is! Map<String, dynamic> ||
                raw['status'] != 'taken' ||
                raw['scheduled_date'] != todayString) {
              continue;
            }
            final reminderId = raw['reminder_id'] as String?;
            final slot = raw['scheduled_time'] as String?;
            if (reminderId == null || slot == null) continue;
            final reminder = allReminders
                .where((item) => item.id == reminderId)
                .firstOrNull;
            if (reminder == null) continue;
            await _alarmService.cancelAlarm('${reminder.id}_$slot');
            await _alarmService.scheduleExactAlarm(
              reminderId: '${reminder.id}_$slot',
              title: 'Pengingat BantuSehat',
              time: slot,
              message: 'Buka aplikasi untuk melihat jadwal Anda.',
              startDate: DateTime(today.year, today.month, today.day + 1),
              endDate: reminder.endDate,
            );
          }
        }
      }

      return unsyncedReminders.length + unsyncedLogs.length;
    } catch (_) {
      // Offline-first graceful fallback: tetap tersimpan di lokal
      rethrow;
    }
  }

  /// Server mengirim daftar lengkap pengingat aktif. Pengingat lokal yang sudah tersinkron
  /// tetapi tidak ada di daftar itu telah dihapus/dinonaktifkan di perangkat lain (mis. web),
  /// jadi alarm dibatalkan dan salinan lokal dinonaktifkan agar kedua sisi sama.
  Future<void> _retireRemindersRemovedElsewhere(
    List<dynamic> serverActives,
    String? patientId,
  ) async {
    final activeIds = <String>{
      for (final item in serverActives)
        if (item is Map<String, dynamic> && item['id'] is String)
          item['id'] as String,
    };
    for (final local in await _localDataSource.getAllReminders()) {
      final owned = patientId == null || local.patientId == patientId;
      if (!owned || !local.isActive || !local.synced) continue;
      if (activeIds.contains(local.id)) continue;
      for (final time in local.scheduledTimes) {
        await _alarmService.cancelAlarm('${local.id}_$time');
      }
      await _localDataSource.upsertReminder(
        local.copyWith(isActive: false, synced: true),
      );
    }
  }

  /// `null` disables account scoping for injected local/test adapters. An
  /// empty set means the app has no authenticated patient.
  Future<Set<String>?> _ownedReminderIds() async {
    final provider = currentPatientIdProvider;
    if (provider == null) return null;
    final patientId = await provider();
    if (patientId == null) return <String>{};
    final reminders = await _localDataSource.getAllReminders();
    return reminders
        .where((item) => item.patientId == patientId)
        .map((item) => item.id)
        .toSet();
  }
}
