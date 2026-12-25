part of '../healty_app_state.dart';

extension HealtyAppStateRadarMedicineSoap on HealtyAppState {
  RadarNearbyResultEntity? get radarResult => _radarResult;
  bool get isLoadingRadar => _isLoadingRadar;
  String get radarNameQuery => _radarNameQuery;

  /// Cari faskes berdasarkan nama pada lokasi yang sedang dipakai; kosong = tampilkan semua.
  Future<void> setRadarNameQuery(String value) {
    _radarNameQuery = value.trim();
    return loadRadarNearby();
  }

  String? get radarErrorMessage => _radarErrorMessage;
  String get medicineSearchQuery => _medicineSearchQuery;
  List<MedicineEntity> get searchedMedicines =>
      List.unmodifiable(_searchedMedicines);
  bool get isSearchingMedicines => _isSearchingMedicines;
  String? get medicineSearchErrorMessage => _medicineSearchErrorMessage;
  MedicineEntity? get selectedMedicineGuard => _selectedMedicineGuard;
  void selectMedicineForGuard(MedicineEntity? med) {
    _selectedMedicineGuard = med;
    notifyListeners();
  }

  UserLocation get userLocation => _userLocation;
  Future<void> loadRadarNearby({
    double? lat,
    double? lng,
    String? locationLabel,
    bool isApproximate = false,
    bool forceCurrentLocation = false,
    double radiusKm = radarRadiusDefaultKm,
    String? facilityType,
  }) async {
    final requestId = ++_radarRequestId;
    _isLoadingRadar = true;
    _radarErrorMessage = null;
    notifyListeners();

    try {
      await _performRadarLoad(
        requestId,
        latitude: lat,
        longitude: lng,
        locationLabel: locationLabel,
        isApproximate: isApproximate,
        forceCurrentLocation: forceCurrentLocation,
        radiusKm: radiusKm,
        facilityType: facilityType,
      );
    } catch (e) {
      if (requestId == _radarRequestId) {
        _radarResult = null;
        _radarErrorMessage = e.toString();
      }
    } finally {
      if (requestId == _radarRequestId) {
        _isLoadingRadar = false;
        notifyListeners();
      }
    }
  }

  Future<void> _performRadarLoad(
    int requestId, {
    double? latitude,
    double? longitude,
    String? locationLabel,
    bool isApproximate = false,
    bool forceCurrentLocation = false,
    double radiusKm = radarRadiusDefaultKm,
    String? facilityType,
  }) async {
    if ((latitude == null) != (longitude == null)) {
      throw const FormatException(
        'Koordinat lokasi harus dikirim berpasangan.',
      );
    }
    if (latitude != null && longitude != null) {
      _userLocation = UserLocation(
        latitude,
        longitude,
        label: locationLabel,
        isApproximate: isApproximate,
      );
    } else if (_userLocation.isFallback || forceCurrentLocation) {
      final currentLocation = await _locationService.getCurrent();
      if (requestId != _radarRequestId) return;
      if (currentLocation.isFallback) {
        _radarResult = null;
        _radarErrorMessage = 'Posisi perangkat belum tersedia. Aktifkan izin lokasi atau cari kota/alamat.';
        return;
      }
      _userLocation = currentLocation;
    }
    if (requestId != _radarRequestId) return;
    final result = await _radarUseCase.executeNearestFirst(
      latitude: _userLocation.latitude,
      longitude: _userLocation.longitude,
      radiusKm: radiusKm,
      facilityType: _normalizeFacilityType(facilityType),
      nameQuery: _radarNameQuery.isEmpty ? null : _radarNameQuery,
    );
    if (requestId != _radarRequestId) return;
    _radarResult = result;
  }

  Future<void> searchRadarLocation(
    String query, {
    String? facilityType,
    double radiusKm = radarRadiusDefaultKm,
  }) async {
    final requestId = ++_radarRequestId;
    _isLoadingRadar = true;
    _radarErrorMessage = null;
    notifyListeners();
    try {
      final place = await _radarUseCase.geocodeAddress(query);
      if (requestId != _radarRequestId) return;
      final approximate = place.displayName.toLowerCase().contains('perkiraan');
      await _performRadarLoad(
        requestId,
        latitude: place.latitude,
        longitude: place.longitude,
        locationLabel: place.displayName,
        isApproximate: approximate,
        radiusKm: radiusKm,
        facilityType: facilityType,
      );
    } catch (error) {
      if (requestId == _radarRequestId) {
        _radarErrorMessage = error.toString();
        _radarResult = null;
      }
    } finally {
      if (requestId == _radarRequestId) {
        _isLoadingRadar = false;
        notifyListeners();
      }
    }
  }

  String? _normalizeFacilityType(String? value) {
    final normalized = value?.trim().toLowerCase();
    switch (normalized) {
      case null:
      case '':
      case 'semua':
        return null;
      case 'rumah sakit':
      case 'hospital':
        return 'hospital';
      case 'puskesmas':
        return 'puskesmas';
      case 'klinik':
      case 'clinic':
        return 'clinic';
      case 'apotek':
      case 'pharmacy':
        return 'pharmacy';
      default:
        return value;
    }
  }

  Future<void> searchMedicines(String query, {String? drugClass}) async {
    _medicineSearchQuery = query;
    final requestId = ++_medicineSearchRequestId;
    _isSearchingMedicines = true;
    _medicineSearchErrorMessage = null;
    notifyListeners();

    try {
      final res = await _medicineUseCase.execute(
        query: query,
        limit: 20,
        drugClass: drugClass,
      );
      if (requestId != _medicineSearchRequestId) return;
      _searchedMedicines = res.items;
    } catch (e) {
      if (requestId != _medicineSearchRequestId) return;
      _searchedMedicines = [];
      _medicineSearchErrorMessage = e.toString();
    } finally {
      if (requestId == _medicineSearchRequestId) {
        _isSearchingMedicines = false;
        notifyListeners();
      }
    }
  }

  /// Detail satu produk katalog live; null bila produk tidak lagi tersedia.
  Future<MedicineEntity?> loadMedicineDetail(String ref) =>
      _medicineDetailUseCase.execute(ref);

  SoapRecordEntity? get soapRecord => _soapRecord;
  bool get isLoadingSoap => _isLoadingSoap;
  String? get soapErrorMessage => _soapErrorMessage;
  List<SoapHistoryItemEntity> get soapHistoryItems =>
      List.unmodifiable(_soapHistoryItems);
  bool get isLoadingSoapHistory => _isLoadingSoapHistory;
  String? get soapHistoryErrorMessage => _soapHistoryErrorMessage;
  bool get hasSoapSource =>
      _consultationId != null || _activeJourney?.hasContext == true;
  String? get exportedHtml => _exportedHtml;
  bool get isExportingSoap => _isExportingSoap;
  void _invalidateSoapPreview() {
    _soapPreviewRequestId++;
    _soapExportRequestId++;
    _soapRecord = null;
    _isLoadingSoap = false;
    _soapErrorMessage = null;
    _exportedHtml = null;
    _isExportingSoap = false;
  }

  /// [manualNote] = catatan keluhan/observasi baru (form "Simpan ke Riwayat SOAP" web).
  /// Mengembalikan true bila dokumen berhasil dimuat.
  Future<bool> loadSoapPreview({String? manualNote}) async {
    final requestId = ++_soapPreviewRequestId;
    _soapExportRequestId++;
    _isLoadingSoap = true;
    _soapErrorMessage = null;
    _soapRecord = null;
    _exportedHtml = null;
    _isExportingSoap = false;
    notifyListeners();

    try {
      final consultationId = _consultationId;
      final location = _userLocation;
      final record = await _soapUseCase.execute(
        consultationId: consultationId,
        latitude: location.isFallback ? null : location.latitude,
        longitude: location.isFallback ? null : location.longitude,
        manualNote: manualNote,
      );
      if (requestId == _soapPreviewRequestId) _soapRecord = record;
      return requestId == _soapPreviewRequestId;
    } catch (e) {
      if (requestId == _soapPreviewRequestId) {
        _soapErrorMessage = e.toString();
      }
      return false;
    } finally {
      if (requestId == _soapPreviewRequestId) {
        _isLoadingSoap = false;
        notifyListeners();
      }
    }
  }

  Future<void> loadSoapHistory() async {
    _isLoadingSoapHistory = true;
    _soapHistoryErrorMessage = null;
    notifyListeners();
    try {
      _soapHistoryItems = await _soapUseCase.loadHistory();
    } catch (_) {
      _soapHistoryErrorMessage = 'Riwayat SOAP belum dapat dimuat.';
    } finally {
      _isLoadingSoapHistory = false;
      notifyListeners();
    }
  }

  Future<void> openSavedSoapRecord(String recordId) async {
    _isLoadingSoap = true;
    _soapErrorMessage = null;
    notifyListeners();
    try {
      _soapRecord = await _soapUseCase.loadSavedRecord(recordId);
    } catch (_) {
      _soapErrorMessage = 'Dokumen SOAP ini belum dapat dibuka.';
    } finally {
      _isLoadingSoap = false;
      notifyListeners();
    }
  }

  Future<void> exportSoapRecord() async {
    final record = _soapRecord;
    if (record == null || _isExportingSoap) return;
    final requestId = ++_soapExportRequestId;
    _isExportingSoap = true;
    _exportedHtml = null;
    notifyListeners();
    try {
      final res = await _exportSoapUseCase.execute(recordId: record.recordId);
      final content = res['content'];
      if (requestId == _soapExportRequestId &&
          _soapRecord?.recordId == record.recordId) {
        if (content is! String || content.trim().isEmpty) {
          throw const FormatException(
            'Dokumen hasil ekspor kosong atau tidak valid.',
          );
        }
        _exportedHtml = content;
      }
    } catch (_) {
      // Export errors are surfaced by the export action. Keep a valid preview
      // visible instead of replacing it with the preview-load error state.
    } finally {
      if (requestId == _soapExportRequestId) {
        _isExportingSoap = false;
        notifyListeners();
      }
    }
  }

  IDoctorHandshakeRepository get handshakeRepository => _handshakeRepository;
  CreateDoctorHandshakeUseCase get createHandshakeUseCase =>
      _createHandshakeUseCase;
  GetDoctorHandshakeStatusUseCase get getHandshakeStatusUseCase =>
      _getHandshakeStatusUseCase;
  AutoConvertHandshakePrescriptionsUseCase
  get autoConvertPrescriptionsUseCase => _autoConvertPrescriptionsUseCase;
  Future<DoctorHandshakeSessionEntity> createDoctorHandshake(
    Map<String, dynamic> soapBundle,
  ) async {
    return await _createHandshakeUseCase.execute(soapBundle: soapBundle);
  }
}
