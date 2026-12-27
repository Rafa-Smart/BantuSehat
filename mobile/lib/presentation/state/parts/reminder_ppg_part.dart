part of '../healty_app_state.dart';

extension HealtyAppStateReminderPpg on HealtyAppState {
  List<ReminderEntity> get reminders => List.unmodifiable(_reminders);
  bool get isLoadingReminders => _isLoadingReminders;
  String? get remindersLoadError => _remindersLoadError;
  List<ReminderEntity> get activeReminders =>
      _reminders.where((r) => r.isActive).toList();
  bool get isSyncingReminders => _isSyncingReminders;
  List<AdherenceLogEntity> get adherenceLogs =>
      List.unmodifiable(_adherenceLogs);

  /// Minta peluncur menambahkan widget pengingat; false bila peluncur tidak mendukung.
  Future<bool> requestHomeWidget() => _alarmService.requestPinWidget();

  void _updateNativeWidgetWithNextReminder() {
    if (_disposed) return;
    final now = DateTime.now();
    ReminderEntity? closestReminder;
    DateTime? closestOccurrence;
    for (final reminder in activeReminders) {
      final occurrence = reminder.nextOccurrence(now);
      if (occurrence != null &&
          (closestOccurrence == null ||
              occurrence.isBefore(closestOccurrence))) {
        closestReminder = reminder;
        closestOccurrence = occurrence;
      }
    }

    if (closestReminder == null || closestOccurrence == null) {
      _alarmService.updateWidget(
        title: 'Semua jadwal selesai',
        time: '--:--',
        dosage: 'Tetap jaga kesehatan Anda',
        type: 'completed',
      );
      return;
    }

    final time =
        '${closestOccurrence.hour.toString().padLeft(2, '0')}:'
        '${closestOccurrence.minute.toString().padLeft(2, '0')}';
    final isToday =
        closestOccurrence.year == now.year &&
        closestOccurrence.month == now.month &&
        closestOccurrence.day == now.day;
    final widgetTime = isToday
        ? time
        : '${closestOccurrence.day.toString().padLeft(2, '0')}/'
              '${closestOccurrence.month.toString().padLeft(2, '0')} $time';

    _alarmService.updateWidget(
      title: closestReminder.title,
      time: widgetTime,
      dosage:
          closestReminder.dosageInstructions ??
          (closestReminder.type == ReminderType.medication
              ? 'Sesuai anjuran resep/dokter'
              : 'Rawat & bersihkan luka'),
      type: closestReminder.type.name,
    );
  }

  Future<void> loadReminders() async {
    if (_disposed) return;
    final requestId = ++_remindersLoadRequestId;
    _isLoadingReminders = true;
    _remindersLoadError = null;
    notifyListeners();
    try {
      final list = await _getActiveRemindersUseCase.execute();
      final logs = await _getAdherenceLogsUseCase.execute();
      if (_disposed || requestId != _remindersLoadRequestId) return;
      _reminders = list;
      _adherenceLogs = logs;
      _updateNativeWidgetWithNextReminder();
    } catch (_) {
      if (!_disposed && requestId == _remindersLoadRequestId) {
        _remindersLoadError =
            'Jadwal belum dapat dimuat. Periksa koneksi dan coba lagi.';
      }
    } finally {
      if (!_disposed && requestId == _remindersLoadRequestId) {
        _isLoadingReminders = false;
        notifyListeners();
      }
    }
  }

  Future<ReminderEntity> addMedicationReminder({
    required String id,
    required String medicineName,
    String? dosageInstructions,
    required List<String> scheduledTimes,
    DateTime? startDate,
    DateTime? endDate,
    ReminderSource? source,
  }) async {
    final patientId = await _requireCurrentPatientId();
    final reminder = await _scheduleMedicationUseCase.execute(
      id: id,
      patientId: patientId,
      medicineName: medicineName,
      dosageInstructions: dosageInstructions,
      scheduledTimes: scheduledTimes,
      startDate: startDate,
      endDate: endDate,
      source: source,
    );
    await loadReminders();
    _syncRemindersInBackground();
    return reminder;
  }

  Future<ReminderEntity> addWoundCareReminder({
    required String id,
    required String woundTitle,
    String? instructions,
    required List<String> scheduledTimes,
    DateTime? startDate,
    DateTime? endDate,
    ReminderSource source = ReminderSource.woundScan,
  }) async {
    final patientId = await _requireCurrentPatientId();
    final reminder = await _scheduleWoundCareUseCase.execute(
      id: id,
      patientId: patientId,
      woundTitle: woundTitle,
      instructions: instructions,
      scheduledTimes: scheduledTimes,
      startDate: startDate,
      endDate: endDate,
      source: source,
    );
    await loadReminders();
    _syncRemindersInBackground();
    return reminder;
  }

  Future<void> toggleReminderActive(String id, bool isActive) async {
    final index = _reminders.indexWhere((r) => r.id == id);
    if (index != -1) {
      await _reminderRepository.toggleReminderActive(id, isActive);
      _reminders[index] = _reminders[index].copyWith(isActive: isActive);
      notifyListeners();
      _updateNativeWidgetWithNextReminder();
      _syncRemindersInBackground();
    }
  }

  Future<void> updateReminder(ReminderEntity reminder) async {
    await _reminderRepository.updateReminder(reminder);
    final index = _reminders.indexWhere((item) => item.id == reminder.id);
    if (index != -1) _reminders[index] = reminder;
    notifyListeners();
    _updateNativeWidgetWithNextReminder();
    _syncRemindersInBackground();
  }

  Future<void> deleteReminder(String id) async {
    await _reminderRepository.deleteReminder(id);
    _reminders.removeWhere((r) => r.id == id);
    notifyListeners();
    _updateNativeWidgetWithNextReminder();
    _syncRemindersInBackground();
  }

  Future<void> recordAdherence({
    required String id,
    required String reminderId,
    required String scheduledTime,
    required AdherenceAction action,
  }) async {
    final log = await _recordAdherenceUseCase.execute(
      id: id,
      reminderId: reminderId,
      scheduledTime: scheduledTime,
      action: action,
    );
    _adherenceLogs = [..._adherenceLogs, log];
    notifyListeners();
    _syncRemindersInBackground();
  }

  Future<void> correctDose(
    String reminderId,
    String scheduledTime,
    DateTime scheduledDate,
  ) async {
    await _reminderRepository.correctDose(
      reminderId,
      scheduledTime,
      scheduledDate,
    );
    await loadReminders();
    notifyListeners();
  }

  void _syncRemindersInBackground() {
    unawaited(syncReminders().then<void>((_) {}).catchError((Object _) {}));
  }

  Future<int> syncReminders() async {
    _isSyncingReminders = true;
    notifyListeners();
    try {
      final count = await _syncRemindersUseCase.execute();
      await loadReminders();
      return count;
    } finally {
      _isSyncingReminders = false;
      notifyListeners();
    }
  }

  Future<String> _requireCurrentPatientId() async {
    final provider = accessTokenProvider;
    if (provider == null) {
      throw StateError('Login diperlukan untuk membuat pengingat pasien.');
    }
    final token = await provider();
    final parts = token.split('.');
    if (parts.length != 3) {
      throw StateError('Sesi login tidak valid. Silakan masuk kembali.');
    }
    try {
      final normalized = base64Url.normalize(parts[1]);
      final claims = jsonDecode(utf8.decode(base64Url.decode(normalized)));
      final subject = claims is Map<String, dynamic> ? claims['sub'] : null;
      if (subject is String && subject.isNotEmpty) return subject;
    } catch (_) {}
    throw StateError(
      'ID pasien tidak tersedia pada sesi login. Silakan masuk kembali.',
    );
  }

  Future<String?> _tryGetCurrentPatientId() async {
    try {
      return await _requireCurrentPatientId();
    } catch (_) {
      return null;
    }
  }

  HeartRateResult? get latestHeartRate => _latestHeartRate;
  void recordHeartRateResult(HeartRateResult result) {
    final contextGeneration = _patientContextGeneration;
    _latestHeartRate = result;
    _heartRateHistoryError = null;
    attachScanToJourney(
      tab: 'ppg',
      label:
          '${result.bpm} BPM (${result.isManualEntry ? 'input manual' : 'kamera PPG'})',
    );
    notifyListeners();
    unawaited(_persistHeartRateResult(result, contextGeneration));
  }

  Future<void> _persistHeartRateResult(
    HeartRateResult result,
    int contextGeneration,
  ) async {
    try {
      final saved = await _heartRateRepository.save(result);
      if (contextGeneration != _patientContextGeneration) return;
      _latestHeartRate = saved;
      _heartRateHistoryError = null;
      notifyListeners();
    } catch (_) {
      if (contextGeneration != _patientContextGeneration) return;
      _heartRateHistoryError = 'Hasil ditampilkan, tetapi belum tersimpan ke riwayat. Periksa koneksi dan coba lagi.';
      notifyListeners();
    }
  }

  String? get heartRateHistoryError => _heartRateHistoryError;
  Future<List<HeartRateResult>> getHeartRateHistory({int limit = 50}) async {
    return _heartRateRepository.getHistory(limit: limit);
  }

  Future<bool> deleteHeartRateRecord(String id) async {
    return _heartRateRepository.delete(id);
  }

  Future<HealthMeasurementEntity> saveHealthMeasurement(
    HealthMeasurementEntity measurement,
  ) => _healthMeasurementRepository.save(measurement);
  Future<List<HealthMeasurementEntity>> getHealthMeasurementHistory({
    required String instrumentId,
    int limit = 50,
  }) => _healthMeasurementRepository.getHistory(
    instrumentId: instrumentId,
    limit: limit,
  );
  Future<bool> deleteHealthMeasurement(String id) =>
      _healthMeasurementRepository.delete(id);
}
