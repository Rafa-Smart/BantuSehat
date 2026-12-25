part of '../healty_app_state.dart';

extension HealtyAppStateChat on HealtyAppState {
  List<ChatMessageEntity> get chatMessages => List.unmodifiable(_chatMessages);
  List<String> get chatSoapGroupIds => _chatSoapGroupIds;
  List<String> get chatSoapRecordIds => _chatSoapRecordIds;
  void toggleChatSoapGroup(String groupId) {
    _chatSoapGroupIds = toggleSoapGroupSelection(_chatSoapGroupIds, groupId);
    notifyListeners();
  }

  void toggleChatSoapRecord(String recordId) {
    _chatSoapRecordIds = toggleSoapRecordSelection(
      _chatSoapRecordIds,
      recordId,
    );
    notifyListeners();
  }

  void clearChatSoapSelection() {
    _chatSoapGroupIds = const [];
    _chatSoapRecordIds = const [];
    notifyListeners();
  }

  /// Hasil yang dibuka lewat tombol konsultasi; berlaku untuk percakapan ini saja.
  ChatResultContext? get chatResultContext => _chatResultContext;

  /// Dipanggil tombol konsultasi di halaman hasil (juga handoff pemindaian).
  void setChatResultContext(ChatResultContext? context) {
    _chatResultContext = context;
    notifyListeners();
  }

  void releaseChatResultContext() {
    if (_chatResultContext == null) return;
    _chatResultContext = null;
    notifyListeners();
  }

  String? get pendingChatDraft => _pendingChatDraft;

  /// Setiap tombol konsultasi menetapkan konteks hasilnya sendiri; tanpa
  /// [resultContext], konteks hasil sebelumnya dilepas (sama seperti web).
  void prepareChatDraft(
    String draftText, {
    bool sendImmediately = false,
    ChatResultContext? resultContext,
  }) {
    _chatResultContext = resultContext;
    _pendingChatDraft = draftText;
    _pendingChatDraftShouldSend = sendImmediately;
    setTabIndex(1);
    notifyListeners();
  }

  String? consumePendingChatDraft() {
    final draft = _pendingChatDraft;
    _pendingChatDraft = null;
    return draft;
  }

  bool consumePendingChatDraftSendFlag() {
    final shouldSend = _pendingChatDraftShouldSend;
    _pendingChatDraftShouldSend = false;
    return shouldSend;
  }

  bool get isChatLoading => _isChatLoading;
  bool get isLoadingChatHistory => _isLoadingChatHistory;
  String? get chatHistoryErrorMessage => _chatHistoryErrorMessage;
  List<ChatConversationSummaryEntity> get chatHistoryItems =>
      List.unmodifiable(_chatHistoryItems);
  String? get consultationId => _consultationId;
  bool get chatSessionIsEmergency => _chatSessionIsEmergency;
  String? get chatEmergencyInstruction => _chatEmergencyInstruction;
  int? get painScale => _painScale;
  void setPainScale(int? val) {
    _painScale = val?.clamp(0, 10);
    notifyListeners();
  }

  int? get durationDays => _durationDays;
  void setDurationDays(int days) {
    _durationDays = days == -1 ? null : days.clamp(0, 365);
    notifyListeners();
  }

  void _initDefaultState() {
    _chatMessages.add(
      ChatMessageEntity(
        id: 'welcome-001',
        sender: 'ai',
        text: 'Halo, saya asisten AI BantuSehat. Apa yang Anda rasakan hari ini? Ceritakan keluhan dan sejak kapan keluhan mulai muncul.',
        timestamp: DateTime.now(),
        urgency: TriageUrgencyLevel.unknown,
        citations: const [],
      ),
    );
  }

  void _clearPatientScopedState() {
    _patientContextGeneration++;
    _activeJourney = null;
    _memberRole = 'patient';
    _roleResolved = false;
    _notificationSnapshot = NotificationCenterSnapshot.empty;
    _chatMessages.clear();
    _initDefaultState();
    _chatHistoryItems = const [];
    _pendingChatDraft = null;
    _pendingChatDraftShouldSend = false;
    _chatResultContext = null;
    _isChatLoading = false;
    _isLoadingChatHistory = false;
    _chatHistoryErrorMessage = null;
    _consultationId = null;
    _chatSessionIsEmergency = false;
    _chatEmergencyInstruction = null;
    _painScale = null;
    _durationDays = null;
    _activeThinkingSteps = const [];
    _revealingMessageId = null;

    _labAnalysisRequestId++;
    _selectedLabFile = null;
    _labResult = null;
    _isScanningLab = false;
    _labErrorMessage = null;
    _skinAnalysisRequestId++;
    _selectedSkinFile = null;
    _skinResult = null;
    _isScanningSkin = false;
    _skinErrorMessage = null;
    _woundAnalysisRequestId++;
    _selectedWoundFile = null;
    _woundResult = null;
    _isScanningWound = false;
    _woundErrorMessage = null;

    _radarRequestId++;
    _radarResult = null;
    _isLoadingRadar = false;
    _radarErrorMessage = null;
    _medicineSearchRequestId++;
    _medicineSearchQuery = '';
    _searchedMedicines = [];
    _isSearchingMedicines = false;
    _medicineSearchErrorMessage = null;
    _selectedMedicineGuard = null;

    _invalidateSoapPreview();
    _soapRecord = null;
    _soapErrorMessage = null;
    _soapHistoryItems = const [];
    _isLoadingSoapHistory = false;
    _soapHistoryErrorMessage = null;
    _exportedHtml = null;
    _isExportingSoap = false;

    _reminders = const [];
    _adherenceLogs = const [];
    _remindersLoadRequestId++;
    _isLoadingReminders = false;
    _remindersLoadError = null;
    _isSyncingReminders = false;
    _latestHeartRate = null;
    _heartRateHistoryError = null;
    _updateNativeWidgetWithNextReminder();
  }

  Future<void> restoreLatestChatHistory() async {
    if (_isLoadingChatHistory || _isChatLoading) return;
    final contextGeneration = _patientContextGeneration;
    _isLoadingChatHistory = true;
    _chatHistoryErrorMessage = null;
    notifyListeners();
    try {
      final history = await _chatUseCase.loadLatestHistory();
      if (contextGeneration != _patientContextGeneration) return;
      if (history != null && history.messages.isNotEmpty) {
        _invalidateSoapPreview();
        _consultationId = history.consultationId;
        _chatSessionIsEmergency = history.isEmergency;
        _chatEmergencyInstruction = history.emergencyInstruction;
        _chatMessages
          ..clear()
          ..addAll(history.messages);
      }
    } catch (_) {
      if (contextGeneration != _patientContextGeneration) return;
      _chatHistoryErrorMessage = 'Riwayat percakapan belum dapat dimuat. Pesan lama belum dipulihkan; coba lagi saat koneksi tersedia.';
    } finally {
      if (contextGeneration == _patientContextGeneration) {
        _isLoadingChatHistory = false;
        notifyListeners();
      }
    }
  }

  Future<void> loadChatHistoryList() async {
    final contextGeneration = _patientContextGeneration;
    _isLoadingChatHistory = true;
    _chatHistoryErrorMessage = null;
    notifyListeners();
    try {
      final historyItems = await _chatUseCase.loadConversationList();
      if (contextGeneration != _patientContextGeneration) return;
      _chatHistoryItems = historyItems;
    } catch (_) {
      if (contextGeneration != _patientContextGeneration) return;
      _chatHistoryErrorMessage = 'Riwayat percakapan belum dapat dimuat.';
    } finally {
      if (contextGeneration == _patientContextGeneration) {
        _isLoadingChatHistory = false;
        notifyListeners();
      }
    }
  }

  Future<void> openChatConversation(String consultationId) async {
    if (_isChatLoading || _isLoadingChatHistory) return;
    final contextGeneration = _patientContextGeneration;
    _isLoadingChatHistory = true;
    _chatHistoryErrorMessage = null;
    notifyListeners();
    try {
      final history = await _chatUseCase.loadConversation(consultationId);
      if (contextGeneration != _patientContextGeneration) return;
      if (history == null || history.messages.isEmpty) {
        throw StateError('Percakapan tidak memiliki pesan tersimpan.');
      }
      _consultationId = history.consultationId;
      _chatResultContext = null;
      _chatSessionIsEmergency = history.isEmergency;
      _chatEmergencyInstruction = history.emergencyInstruction;
      _chatMessages
        ..clear()
        ..addAll(history.messages);
    } catch (_) {
      if (contextGeneration != _patientContextGeneration) return;
      _chatHistoryErrorMessage = 'Percakapan ini belum dapat dimuat.';
    } finally {
      if (contextGeneration == _patientContextGeneration) {
        _isLoadingChatHistory = false;
        notifyListeners();
      }
    }
  }

  void startNewConsultation() {
    if (_isChatLoading || _isLoadingChatHistory) return;
    _consultationId = null;
    _chatResultContext = null;
    _chatSessionIsEmergency = false;
    _chatEmergencyInstruction = null;
    _painScale = null;
    _durationDays = null;
    _chatHistoryErrorMessage = null;
    _chatMessages
      ..clear()
      ..add(
        ChatMessageEntity(
          id: 'welcome-${DateTime.now().microsecondsSinceEpoch}',
          sender: 'ai',
          text: 'Halo, saya asisten AI BantuSehat. Apa yang Anda rasakan hari ini? Ceritakan keluhan dan sejak kapan keluhan mulai muncul.',
          timestamp: DateTime.now(),
          urgency: TriageUrgencyLevel.unknown,
          citations: const [],
        ),
      );
    _invalidateSoapPreview();
    notifyListeners();
  }

  List<ChatThinkingStepEntity> get activeThinkingSteps =>
      List.unmodifiable(_activeThinkingSteps);
  void _setActiveThinkingSteps(List<ChatThinkingStepEntity> steps) {
    _activeThinkingSteps = steps;
    notifyListeners();
  }

  /// Jawaban AI yang sedang ditampilkan bertahap; null bila tidak ada.
  String? get revealingMessageId => _revealingMessageId;

  void finishReveal() {
    if (_revealingMessageId == null) return;
    _revealingMessageId = null;
    notifyListeners();
  }

  Future<bool> sendChatMessage(
    String message, {
    String mode = 'standard',
    int deepenRound = 0,
    List<ChatClarificationAnswerEntity> clarificationAnswers = const [],
  }) async {
    final trimmed = message.trim();
    if (trimmed.isEmpty || _isChatLoading || _isLoadingChatHistory) {
      return false;
    }
    final contextGeneration = _patientContextGeneration;

    final userMsg = ChatMessageEntity(
      id: DateTime.now().millisecondsSinceEpoch.toString(),
      sender: 'user',
      text: trimmed,
      timestamp: DateTime.now(),
      urgency: TriageUrgencyLevel.unknown,
    );
    _chatMessages.add(userMsg);
    _isChatLoading = true;
    _activeThinkingSteps = const [
      ChatThinkingStepEntity(
        id: 'context',
        label: 'Membaca konteks keluhan & hasil skrining',
        status: 'active',
        detail: 'Menyiapkan data klinis agar tidak mengulang pertanyaan.',
      ),
    ];
    notifyListeners();
    final pacer = ChatStepPacer(
      (steps) {
        if (contextGeneration == _patientContextGeneration) {
          _setActiveThinkingSteps(steps);
        }
      },
      activeFor: HealtyAppState.chatStepActiveDuration,
      doneFor: HealtyAppState.chatStepDoneDuration,
    )..push(_activeThinkingSteps.first);
    var sent = false;

    try {
      final aiMsg = await _chatUseCase.execute(
        message: trimmed,
        consultationId: _consultationId,
        painScale: _painScale,
        durationDays: _durationDays,
        soapGroupIds: _chatSoapGroupIds,
        soapRecordIds: _chatSoapRecordIds,
        resultSources: _chatResultContext?.sources,
        mode: mode,
        deepenRound: deepenRound,
        clarificationAnswers: clarificationAnswers,
        includeProfile: _includeScanProfile,
        onThinkingStep: pacer.push,
      );
      // Semua langkah sempat terlihat (loading lalu centang) sebelum jawaban muncul.
      if (pacer.isBusy) await pacer.drain();
      if (contextGeneration != _patientContextGeneration) return false;
      _consultationId = aiMsg.consultationId;
      linkChatConsultationToJourney(aiMsg.consultationId);
      _invalidateSoapPreview();
      _revealingMessageId = aiMsg.id;
      _chatMessages.add(aiMsg);
      sent = true;
      if (aiMsg.isEmergency) {
        _chatSessionIsEmergency = true;
        _chatEmergencyInstruction = aiMsg.emergencyInstruction;
      }
    } catch (e) {
      pacer.cancel();
      if (contextGeneration != _patientContextGeneration) return false;
      final messageText = resolveChatSendErrorText(
        e is ApiException ? e.message : null,
      );
      _chatMessages.add(
        ChatMessageEntity(
          id: DateTime.now().millisecondsSinceEpoch.toString(),
          sender: 'ai',
          text: messageText,
          timestamp: DateTime.now(),
          urgency: TriageUrgencyLevel.unknown,
          isError: true,
        ),
      );
    } finally {
      if (contextGeneration == _patientContextGeneration) {
        _isChatLoading = false;
        _activeThinkingSteps = const [];
        notifyListeners();
      }
    }
    return sent;
  }
}
