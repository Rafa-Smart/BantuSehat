part of '../healty_app_state.dart';

extension HealtyAppStateJourneyNav on HealtyAppState {
  void startOrUpdateJourneyFromScreening({
    required String moduleId,
    required String moduleTitle,
    required String riskLevel,
    required int score,
    required String summaryHighlight,
    List<String> triggeredRules = const [],
    String? recordId,
  }) {
    final existingScans = _activeJourney?.scans ?? const <JourneyScanItem>[];
    _activeJourney = ClinicalJourney(
      id:
          _activeJourney?.id ??
          'journey-${DateTime.now().millisecondsSinceEpoch}',
      status: 'active',
      screening: JourneyScreeningContext(
        moduleId: moduleId,
        moduleTitle: moduleTitle,
        riskLevel: riskLevel,
        score: score,
        summaryHighlight: summaryHighlight,
        triggeredRules: triggeredRules,
        recordId: recordId,
      ),
      scans: existingScans,
      updatedAt: DateTime.now(),
    );
    notifyListeners();
  }
  void attachScanToJourney({
    required String tab,
    required String label,
    String? urgency,
  }) {
    final current = _activeJourney;
    final nextScans = [
      ...(current?.scans ?? const <JourneyScanItem>[]).where(
        (s) => s.tab != tab,
      ),
      JourneyScanItem(
        tab: tab,
        label: label,
        urgency: urgency,
        recordedAt: DateTime.now(),
      ),
    ];
    _activeJourney = ClinicalJourney(
      id: current?.id ?? 'journey-${DateTime.now().millisecondsSinceEpoch}',
      status: 'active',
      screening: current?.screening,
      scans: nextScans,
      updatedAt: DateTime.now(),
    );
    notifyListeners();
  }
  void clearActiveJourney() {
    _activeJourney = null;
    notifyListeners();
  }
  String buildMedicalCopyJson() {
    final payload = <String, dynamic>{
      'exported_at': DateTime.now().toUtc().toIso8601String(),
      'compliance': 'Permenkes No. 24/2022 & UU PDP No. 27/2022',
      'patient': activeAccount == null
          ? null
          : {
              'user_id': activeAccount!.userId,
              'display_name': activeAccount!.displayName,
              'email': activeAccount!.email,
              'provider': activeAccount!.provider,
            },
      'active_journey': _activeJourney?.toScreeningContextPayload(),
      'consultation_id': _consultationId,
      'chat_messages': _chatMessages
          .map(
            (m) => {
              'id': m.id,
              'sender': m.sender,
              'text': m.text,
              'urgency': m.urgency.name,
              'timestamp': m.timestamp.toIso8601String(),
            },
          )
          .toList(growable: false),
      'soap_record': _soapRecord?.toJsonBundle(),
    };
    return const JsonEncoder.withIndent('  ').convert(payload);
  }
  int get currentTabIndex => _currentTabIndex;
  ValueListenable<int> get currentTabIndexListenable =>
      _currentTabIndexNotifier;
  void setTabIndex(int index) {
    if (_currentTabIndex != index) {
      _currentTabIndex = index;
      _currentTabIndexNotifier.value = index;
      notifyListeners();
    }
    if (index == 4 && _soapRecord == null && !_isLoadingSoap && hasSoapSource) {
      unawaited(loadSoapPreview());
    }
  }
}
