part of '../healty_app_state.dart';

extension HealtyAppStateScanner on HealtyAppState {
  int get scannerTab => _scannerTab;
  void setScannerTab(int tab) {
    if (_scannerTab != tab) {
      _scannerTab = tab;
      notifyListeners();
    }
  }

  File? get selectedLabFile => _selectedLabFile;
  LabScanResultEntity? get labResult => _labResult;
  bool get isScanningLab => _isScanningLab;
  String? get labErrorMessage => _labErrorMessage;
  void setSelectedLabFile(File file) {
    _labAnalysisRequestId++;
    _selectedLabFile = file;
    _labResult = null;
    _labErrorMessage = null;
    _isScanningLab = false;
    notifyListeners();
  }

  void clearSelectedScanFile(int tab) {
    if (tab == 0) {
      _labAnalysisRequestId++;
      _selectedLabFile = null;
      _labResult = null;
      _labErrorMessage = null;
      _isScanningLab = false;
    } else if (tab == 1) {
      _skinAnalysisRequestId++;
      _selectedSkinFile = null;
      _skinResult = null;
      _skinErrorMessage = null;
      _isScanningSkin = false;
    } else if (tab == 2) {
      _woundAnalysisRequestId++;
      _selectedWoundFile = null;
      _woundResult = null;
      _woundErrorMessage = null;
      _isScanningWound = false;
    } else {
      return;
    }
    notifyListeners();
  }

  Future<void> analyzeLabReport({
    required String gender,
    int? patientAgeYears,
  }) async {
    if (_selectedLabFile == null) return;
    final requestId = ++_labAnalysisRequestId;
    final file = _selectedLabFile!;
    final consultationId = _consultationId;
    _isScanningLab = true;
    _labResult = null;
    _labErrorMessage = null;
    notifyListeners();

    try {
      final result = await _labUseCase.execute(
        file: file,
        gender: gender,
        patientAgeYears: patientAgeYears,
        consultationId: consultationId,
      );
      if (requestId != _labAnalysisRequestId) return;
      _labResult = result;
      attachScanToJourney(
        tab: 'lab',
        label: result.summary,
        urgency: result.hasPanicValues ? 'urgent' : null,
        recordId: result.recordId,
      );
    } catch (e) {
      if (requestId != _labAnalysisRequestId) return;
      _labErrorMessage = _scanErrorMessage(
        e,
        fallback: 'Dokumen belum dapat dianalisis. Pastikan format didukung, file tidak rusak, dan tulisan terbaca, lalu coba lagi.',
      );
    } finally {
      if (requestId == _labAnalysisRequestId) {
        _isScanningLab = false;
        notifyListeners();
      }
    }
  }

  File? get selectedSkinFile => _selectedSkinFile;
  SkinScanResultEntity? get skinResult => _skinResult;
  bool get isScanningSkin => _isScanningSkin;
  String? get skinErrorMessage => _skinErrorMessage;
  void setSelectedSkinFile(File file) {
    _skinAnalysisRequestId++;
    _selectedSkinFile = file;
    _skinResult = null;
    _skinErrorMessage = null;
    _isScanningSkin = false;
    notifyListeners();
  }

  bool get includeScanProfile => _includeScanProfile;

  Future<void> loadScanProfilePreference() async {
    final value = await ServiceLocator.scanProfilePreferenceRepository()
        .getIncludeProfile();
    if (value == _includeScanProfile) return;
    _includeScanProfile = value;
    notifyListeners();
  }

  Future<void> setIncludeScanProfile(bool value) async {
    if (value == _includeScanProfile) return;
    _includeScanProfile = value;
    notifyListeners();
    await ServiceLocator.scanProfilePreferenceRepository().setIncludeProfile(
      value,
    );
  }

  Future<void> analyzeSkinLesion({String? notes, bool? evolvingSigns}) async {
    if (_selectedSkinFile == null) return;
    final requestId = ++_skinAnalysisRequestId;
    final file = _selectedSkinFile!;
    final consultationId = _consultationId;
    _isScanningSkin = true;
    _skinResult = null;
    _skinErrorMessage = null;
    notifyListeners();

    try {
      final result = await _skinUseCase.execute(
        file: file,
        patientNotes: notes,
        evolvingSigns: evolvingSigns,
        consultationId: consultationId,
        includeProfile: _includeScanProfile,
      );
      if (requestId != _skinAnalysisRequestId) return;
      _skinResult = result;
      attachScanToJourney(
        tab: 'derma',
        label: '${result.label} — ${result.recommendation}',
        urgency: result.riskCategory,
        recordId: result.recordId,
      );
    } catch (e) {
      if (requestId != _skinAnalysisRequestId) return;
      _skinErrorMessage = _scanErrorMessage(
        e,
        fallback: 'Foto belum dapat dianalisis. Pilih foto lesi yang jelas, tanpa filter, lalu coba lagi.',
      );
    } finally {
      if (requestId == _skinAnalysisRequestId) {
        _isScanningSkin = false;
        notifyListeners();
      }
    }
  }

  File? get selectedWoundFile => _selectedWoundFile;
  WoundScanResultEntity? get woundResult => _woundResult;
  bool get isScanningWound => _isScanningWound;
  String? get woundErrorMessage => _woundErrorMessage;
  void setSelectedWoundFile(File file) {
    _woundAnalysisRequestId++;
    _selectedWoundFile = file;
    _woundResult = null;
    _woundErrorMessage = null;
    _isScanningWound = false;
    notifyListeners();
  }

  Future<void> analyzeWound({String? notes}) async {
    if (_selectedWoundFile == null) return;
    final requestId = ++_woundAnalysisRequestId;
    final file = _selectedWoundFile!;
    final consultationId = _consultationId;
    _isScanningWound = true;
    _woundResult = null;
    _woundErrorMessage = null;
    notifyListeners();

    try {
      final result = await _woundUseCase.execute(
        file: file,
        patientNotes: notes,
        consultationId: consultationId,
        includeProfile: _includeScanProfile,
      );
      if (requestId != _woundAnalysisRequestId) return;
      _woundResult = result;
      attachScanToJourney(
        tab: 'wound',
        label: '${result.label} — ${result.recommendation}',
        urgency: result.emergencyLevel,
        recordId: result.recordId,
      );
    } catch (e) {
      if (requestId != _woundAnalysisRequestId) return;
      _woundErrorMessage = _scanErrorMessage(
        e,
        fallback: 'Foto luka belum dapat dianalisis. Pastikan area luka terlihat jelas dan pencahayaan cukup, lalu coba lagi.',
      );
    } finally {
      if (requestId == _woundAnalysisRequestId) {
        _isScanningWound = false;
        notifyListeners();
      }
    }
  }

  Future<List<SkinScanHistoryItem>> fetchSkinScanHistory({int limit = 20}) =>
      _skinRepository.getHistory(limit: limit);
  Future<List<WoundScanHistoryItem>> fetchWoundScanHistory({int limit = 20}) =>
      _woundRepository.getHistory(limit: limit);
}
