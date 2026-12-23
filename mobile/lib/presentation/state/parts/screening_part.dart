part of '../healty_app_state.dart';

extension HealtyAppStateScreening on HealtyAppState {
  IScreeningRepository get screeningRepository => _screeningRepository;
  Future<List<ScreeningModuleEntity>> getScreeningModules() =>
      _getScreeningModulesUseCase.execute();
  Future<ScreeningQuestionEntity?> getNextScreeningQuestion(
    String moduleId,
    Map<String, dynamic> answers,
  ) => _getNextScreeningQuestionUseCase.execute(moduleId, answers);
  Future<ScreeningEvaluationEntity> evaluateScreening(
    String moduleId,
    Map<String, dynamic> answers,
  ) => _evaluateScreeningUseCase.execute(moduleId, answers);
  Future<List<ScreeningRecordEntity>> getScreeningHistory({
    String? moduleId,
    String? category,
  }) => _getScreeningHistoryUseCase.execute(
    moduleId: moduleId,
    category: category,
  );
  Future<ScreeningRecordEntity?> getScreeningRecordDetail(String recordId) =>
      _getScreeningRecordDetailUseCase.execute(recordId);
  Future<bool> deleteScreeningRecord(String recordId) =>
      _deleteScreeningRecordUseCase.execute(recordId);
  Future<DoctorHandshakeStatusEntity> pollDoctorHandshakeStatus(
    String handshakeId,
  ) async {
    return await _getHandshakeStatusUseCase.execute(handshakeId: handshakeId);
  }

  Future<Map<String, dynamic>> claimHandshakeSession({
    required String handshakeId,
    required String pin,
  }) async {
    return await _handshakeRepository.claimSession(
      handshakeId: handshakeId,
      pin: pin,
    );
  }

  Future<Map<String, dynamic>> completeHandshakeSession({
    required String handshakeId,
    required String sessionToken,
    required List<Map<String, dynamic>> prescribedMedications,
    String? doctorNotes,
  }) async {
    return await _handshakeRepository.completeSession(
      handshakeId: handshakeId,
      sessionToken: sessionToken,
      prescribedMedications: prescribedMedications,
      doctorNotes: doctorNotes,
    );
  }

  Future<List<ReminderEntity>> applyDoctorHandshakePrescriptions(
    List<PrescribedMedicationEntity> prescriptions,
  ) async {
    final patientId = await _requireCurrentPatientId();
    final created = await _autoConvertPrescriptionsUseCase.execute(
      patientId: patientId,
      prescriptions: prescriptions,
    );
    await loadReminders();
    return created;
  }
}
