import 'dart:convert';
import 'dart:io';

import '../../domain/entities/reminder_entity.dart';
import '../../domain/entities/adherence_log_entity.dart';
import '../../core/utils/uuid_v4.dart';

import 'package:path_provider/path_provider.dart';

class LocalReminderDataSource {
  static final RegExp _uuidPattern = RegExp(
    r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$',
  );
  final Map<String, ReminderEntity> _reminders = {};
  final List<AdherenceLogEntity> _logs = [];
  Future<void>? _loading;
  Future<void> _writeQueue = Future<void>.value();
  File? _storageFile;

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
    if (initialReminders != null || initialLogs != null) {
      _loading = Future<void>.value();
    }
  }

  Future<List<ReminderEntity>> getAllReminders() async {
    await _ensureLoaded();
    return _reminders.values.toList();
  }

  Future<Map<String, ReminderEntity>> migrateLegacyIds() async {
    await _ensureLoaded();
    final replacements = <String, ReminderEntity>{};
    var changed = false;
    for (final old in _reminders.values.toList()) {
      if (_uuidPattern.hasMatch(old.id)) continue;
      final next = old.copyWith(id: generateUuidV4(), synced: false);
      replacements[old.id] = next;
      changed = true;
      _reminders.remove(old.id);
      _reminders[next.id] = next;
    }
    for (var i = 0; i < _logs.length; i++) {
      final old = _logs[i];
      if (!replacements.containsKey(old.reminderId) &&
          _uuidPattern.hasMatch(old.id)) {
        continue;
      }
      _logs[i] = AdherenceLogEntity(
        id: _uuidPattern.hasMatch(old.id) ? old.id : generateUuidV4(),
        reminderId: replacements[old.reminderId]?.id ?? old.reminderId,
        scheduledTime: old.scheduledTime,
        recordedAt: old.recordedAt,
        scheduledDate: old.scheduledDate,
        action: old.action,
        synced: false,
      );
      changed = true;
    }
    if (changed) {
      await _persist();
    }
    return replacements;
  }

  Future<ReminderEntity?> getReminderById(String id) async {
    await _ensureLoaded();
    return _reminders[id];
  }

  Future<void> upsertReminder(ReminderEntity reminder) async {
    await _ensureLoaded();
    _reminders[reminder.id] = reminder;
    await _persist();
  }

  Future<void> deleteReminder(String id) async {
    await _ensureLoaded();
    _reminders.remove(id);
    await _persist();
  }

  Future<void> addAdherenceLog(AdherenceLogEntity log) async {
    await _ensureLoaded();
    final date = log.scheduledDate ?? log.recordedAt;
    if (_logs.any((existing) {
      final other = existing.scheduledDate ?? existing.recordedAt;
      return existing.reminderId == log.reminderId &&
          existing.scheduledTime == log.scheduledTime &&
          other.year == date.year &&
          other.month == date.month &&
          other.day == date.day &&
          existing.action == log.action;
    })) {
      return;
    }
    _logs.add(log);
    await _persist();
  }

  Future<void> reconcileDoseStates(List<dynamic> rows) async {
    await _ensureLoaded();
    for (final raw in rows) {
      if (raw is! Map<String, dynamic>) continue;
      final reminderId = raw['reminder_id'] as String?;
      final slot = raw['scheduled_time'] as String?;
      final date = DateTime.tryParse(raw['scheduled_date'] as String? ?? '');
      if (reminderId == null || slot == null || date == null) continue;
      _logs.removeWhere((log) {
        final existingDate = log.scheduledDate ?? log.recordedAt;
        return log.reminderId == reminderId &&
            log.scheduledTime == slot &&
            existingDate.year == date.year &&
            existingDate.month == date.month &&
            existingDate.day == date.day &&
            log.action == AdherenceAction.taken;
      });
      if (raw['status'] == 'taken') {
        _logs.add(
          AdherenceLogEntity(
            id: raw['id'] as String,
            reminderId: reminderId,
            scheduledTime: slot,
            scheduledDate: date,
            recordedAt:
                DateTime.tryParse(raw['taken_at'] as String? ?? '')
                    ?.toLocal() ??
                date,
            action: AdherenceAction.taken,
            synced: true,
          ),
        );
      }
    }
    await _persist();
  }

  Future<List<AdherenceLogEntity>> getAdherenceLogs({
    String? reminderId,
  }) async {
    await _ensureLoaded();
    if (reminderId == null) {
      return List.unmodifiable(_logs);
    }
    return _logs.where((l) => l.reminderId == reminderId).toList();
  }

  Future<List<ReminderEntity>> getUnsyncedReminders() async {
    await _ensureLoaded();
    return _reminders.values.where((r) => !r.synced).toList();
  }

  Future<List<AdherenceLogEntity>> getUnsyncedLogs() async {
    await _ensureLoaded();
    return _logs.where((l) => !l.synced).toList();
  }

  Future<void> markRemindersSynced(List<String> ids) async {
    await _ensureLoaded();
    for (final id in ids) {
      final existing = _reminders[id];
      if (existing != null) {
        _reminders[id] = existing.copyWith(synced: true);
      }
    }
    await _persist();
  }

  Future<void> markLogsSynced(List<String> ids) async {
    await _ensureLoaded();
    for (var i = 0; i < _logs.length; i++) {
      if (ids.contains(_logs[i].id)) {
        _logs[i] = AdherenceLogEntity(
          id: _logs[i].id,
          reminderId: _logs[i].reminderId,
          scheduledTime: _logs[i].scheduledTime,
          recordedAt: _logs[i].recordedAt,
          scheduledDate: _logs[i].scheduledDate,
          action: _logs[i].action,
          synced: true,
        );
      }
    }
    await _persist();
  }

  Future<void> _ensureLoaded() => _loading ??= _loadFromDisk();

  Future<void> _loadFromDisk() async {
    try {
      final directory = await getApplicationSupportDirectory();
      _storageFile = File('${directory.path}/healty_reminders_v1.json');
      if (!await _storageFile!.exists()) return;
      final decoded = jsonDecode(await _storageFile!.readAsString());
      if (decoded is! Map<String, dynamic>) return;
      final reminders = decoded['reminders'];
      if (reminders is List) {
        for (final item in reminders.whereType<Map<String, dynamic>>()) {
          final reminder = ReminderEntity.fromJson(item);
          _reminders[reminder.id] = reminder;
        }
      }
      final logs = decoded['logs'];
      if (logs is List) {
        _logs.addAll(
          logs.whereType<Map<String, dynamic>>().map(
            AdherenceLogEntity.fromJson,
          ),
        );
      }
    } on FileSystemException {
      rethrow;
    } on FormatException {
      // Preserve an invalid file for diagnosis; do not silently overwrite it.
      rethrow;
    }
  }

  Future<void> _persist() {
    final snapshot = jsonEncode({
      'version': 1,
      'reminders': _reminders.values.map((item) => item.toJson()).toList(),
      'logs': _logs.map((item) => item.toJson()).toList(),
    });
    _writeQueue = _writeQueue.then((_) async {
      final file = _storageFile ??= File(
        '${(await getApplicationSupportDirectory()).path}/healty_reminders_v1.json',
      );
      await file.parent.create(recursive: true);
      final temporary = File('${file.path}.tmp');
      await temporary.writeAsString(snapshot, flush: true);
      await temporary.rename(file.path);
    });
    return _writeQueue;
  }
}
