part of '../healty_app_state.dart';

/// Path web untuk setiap indeks tab pasien di `MainShell` (0 Beranda … 6 Konsultasi).
const List<String> _patientTabPaths = [
  '/app',
  '/app/chat',
  '/app/pindai',
  '/app/radar',
  '/app/catatan',
  '/app/komunitas',
  '/app/konsultasi',
];

const int _maxTabHistory = 20;

extension HealtyAppStateJourneyNav on HealtyAppState {
  void startOrUpdateJourneyFromScreening({
    required String moduleId,
    required String moduleTitle,
    required String riskLevel,
    required int score,
    required String summaryHighlight,
    List<String> triggeredRules = const [],
    String? recordId,
    List<String> redFlags = const [],
    List<String> handoffTriggers = const [],
    List<JourneyAnsweredFact> answeredFacts = const [],
    int? knownDurationDays,
    int? knownPainScale,
  }) {
    final current = _activeJourney;
    _activeJourney = ClinicalJourney(
      id: current?.id ?? 'journey-${DateTime.now().millisecondsSinceEpoch}',
      status: 'active',
      screening: JourneyScreeningContext(
        moduleId: moduleId,
        moduleTitle: moduleTitle,
        riskLevel: riskLevel,
        score: score,
        summaryHighlight: summaryHighlight,
        triggeredRules: triggeredRules,
        recordId: recordId,
        redFlags: redFlags,
        handoffTriggers: handoffTriggers,
        answeredFacts: answeredFacts,
        knownDurationDays: knownDurationDays,
        knownPainScale: knownPainScale,
      ),
      scans: current?.scans ?? const <JourneyScanItem>[],
      chatConsultationId: current?.chatConsultationId,
      soapRecordId: current?.soapRecordId,
      updatedAt: DateTime.now(),
    );
    _persistActiveJourney();
    notifyListeners();
  }

  /// Menautkan sesi chat ke perjalanan aktif (paritas `applyAiReply` di web).
  void linkChatConsultationToJourney(String? consultationId) {
    final current = _activeJourney;
    if (current == null || consultationId == null || consultationId.isEmpty) {
      return;
    }
    if (current.chatConsultationId == consultationId) return;
    _activeJourney = current.copyWith(
      chatConsultationId: consultationId,
      updatedAt: DateTime.now(),
    );
    _persistActiveJourney();
    notifyListeners();
  }

  /// Menautkan rekam SOAP yang baru disimpan agar chat berikutnya ikut membacanya.
  void linkSoapRecordToJourney(String? soapRecordId) {
    final current = _activeJourney;
    if (current == null || soapRecordId == null || soapRecordId.isEmpty) return;
    if (current.soapRecordId == soapRecordId) return;
    _activeJourney = current.copyWith(
      soapRecordId: soapRecordId,
      updatedAt: DateTime.now(),
    );
    _persistActiveJourney();
    notifyListeners();
  }

  void attachScanToJourney({
    required String tab,
    required String label,
    String? urgency,
    String? recordId,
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
        recordId: recordId,
      ),
    ];
    _activeJourney = ClinicalJourney(
      id: current?.id ?? 'journey-${DateTime.now().millisecondsSinceEpoch}',
      status: 'active',
      screening: current?.screening,
      scans: nextScans,
      chatConsultationId: current?.chatConsultationId,
      soapRecordId: current?.soapRecordId,
      updatedAt: DateTime.now(),
    );
    _persistActiveJourney();
    notifyListeners();
  }

  void clearActiveJourney() {
    _activeJourney = null;
    _persistActiveJourney();
    notifyListeners();
  }

  /// Memuat perjalanan tersimpan milik akun aktif (paritas `readActiveJourney` web).
  /// Tidak menimpa perjalanan yang sudah ada di sesi ini.
  Future<void> restoreActiveJourney() async {
    final userId = _activeAccount?.userId;
    if (userId == null) return;
    final restored = await ServiceLocator.journeyStorageRepository().read(
      userId,
    );
    if (restored == null || _activeJourney != null) return;
    _activeJourney = restored;
    notifyListeners();
  }

  void _persistActiveJourney() {
    final userId = _activeAccount?.userId;
    if (userId == null) return;
    final repository = ServiceLocator.journeyStorageRepository();
    final journey = _activeJourney;
    if (journey == null) {
      unawaited(repository.clear(userId));
    } else {
      unawaited(repository.write(userId, journey));
    }
  }

  /// Salinan rekam medis (paritas web `use-patient-data-rights.ts`): riwayat
  /// chat dan skrining diambil dari server, bukan hanya state lokal. Jika
  /// pengambilan gagal, error diteruskan agar file tidak dibuat setengah jadi.
  Future<String> buildMedicalCopyJson() async {
    final conversations = await _chatUseCase.loadConversationList();
    final screeningRecords = await _getScreeningHistoryUseCase.execute();
    final payload = <String, dynamic>{
      'exported_at': DateTime.now().toUtc().toIso8601String(),
      'chat_history': {
        'conversations': conversations
            .map((c) => c.toJson())
            .toList(growable: false),
      },
      'screening_history': {
        'records': screeningRecords
            .map((r) => r.toJson())
            .toList(growable: false),
      },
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
  bool get hasTabHistory => _tabHistory.isNotEmpty;

  /// Kembali ke tab sebelumnya. Mengembalikan false bila tidak ada riwayat.
  bool goBackTab() {
    if (_tabHistory.isEmpty) return false;
    setTabIndex(_tabHistory.removeLast(), remember: false);
    return true;
  }

  void setTabIndex(int index, {bool remember = true}) {
    if (_currentTabIndex != index) {
      if (remember) {
        _tabHistory.add(_currentTabIndex);
        if (_tabHistory.length > _maxTabHistory) _tabHistory.removeAt(0);
      }
      _currentTabIndex = index;
      _currentTabIndexNotifier.value = index;
      notifyListeners();
      // Samakan dengan web: setiap pindah halaman pasien dicatat sebagai kunjungan.
      if (index >= 0 && index < _patientTabPaths.length) {
        unawaited(recordPatientVisit(_patientTabPaths[index]));
      }
    }
    if (index == 4 && _soapRecord == null && !_isLoadingSoap) {
      unawaited(openLatestSoap());
    }
  }
}
