import 'dart:io';
import 'package:flutter/foundation.dart';
import '../../data/datasources/medical_remote_datasource.dart';
import '../../data/repositories/chat_repository_impl.dart';
import '../../data/repositories/lab_repository_impl.dart';
import '../../data/repositories/medicine_repository_impl.dart';
import '../../data/repositories/radar_repository_impl.dart';
import '../../data/repositories/skin_repository_impl.dart';
import '../../data/repositories/soap_repository_impl.dart';
import '../../data/repositories/wound_repository_impl.dart';
import '../../domain/entities/chat_entity.dart';
import '../../domain/entities/lab_entity.dart';
import '../../domain/entities/medicine_entity.dart';
import '../../domain/entities/skin_entity.dart';
import '../../domain/entities/soap_entity.dart';
import '../../domain/entities/wound_entity.dart';
import '../../domain/repositories/i_radar_repository.dart';
import '../../domain/usecases/analyze_lab_document_usecase.dart';
import '../../domain/usecases/analyze_skin_lesion_usecase.dart';
import '../../domain/usecases/analyze_wound_usecase.dart';
import '../../domain/usecases/conduct_clinical_chat_usecase.dart';
import '../../domain/usecases/export_soap_record_usecase.dart';
import '../../domain/usecases/find_nearby_facilities_usecase.dart';
import '../../domain/usecases/generate_soap_rme_usecase.dart';
import '../../domain/usecases/search_medicines_usecase.dart';

class HealtyAppState extends ChangeNotifier {
  // --- Clean Architecture Use Cases (Ponytail Fat Services) ---
  final ConductClinicalChatUseCase _chatUseCase;
  final AnalyzeLabDocumentUseCase _labUseCase;
  final AnalyzeSkinLesionUseCase _skinUseCase;
  final AnalyzeWoundUseCase _woundUseCase;
  final FindNearbyFacilitiesUseCase _radarUseCase;
  final SearchMedicinesUseCase _medicineUseCase;
  final GenerateSoapRmeUseCase _soapUseCase;
  final ExportSoapRecordUseCase _exportSoapUseCase;

  HealtyAppState({
    ConductClinicalChatUseCase? chatUseCase,
    AnalyzeLabDocumentUseCase? labUseCase,
    AnalyzeSkinLesionUseCase? skinUseCase,
    AnalyzeWoundUseCase? woundUseCase,
    FindNearbyFacilitiesUseCase? radarUseCase,
    SearchMedicinesUseCase? medicineUseCase,
    GenerateSoapRmeUseCase? soapUseCase,
    ExportSoapRecordUseCase? exportSoapUseCase,
  })  : _chatUseCase = chatUseCase ??
            ConductClinicalChatUseCase(ChatRepositoryImpl(MedicalRemoteDataSource())),
        _labUseCase = labUseCase ??
            AnalyzeLabDocumentUseCase(LabRepositoryImpl(MedicalRemoteDataSource())),
        _skinUseCase = skinUseCase ??
            AnalyzeSkinLesionUseCase(SkinRepositoryImpl(MedicalRemoteDataSource())),
        _woundUseCase = woundUseCase ??
            AnalyzeWoundUseCase(WoundRepositoryImpl(MedicalRemoteDataSource())),
        _radarUseCase = radarUseCase ??
            FindNearbyFacilitiesUseCase(RadarRepositoryImpl(MedicalRemoteDataSource())),
        _medicineUseCase = medicineUseCase ??
            SearchMedicinesUseCase(MedicineRepositoryImpl(MedicalRemoteDataSource())),
        _soapUseCase = soapUseCase ??
            GenerateSoapRmeUseCase(SoapRepositoryImpl(MedicalRemoteDataSource())),
        _exportSoapUseCase = exportSoapUseCase ??
            ExportSoapRecordUseCase(SoapRepositoryImpl(MedicalRemoteDataSource())) {
    _initDefaultState();
  }

  // --- Navigation State ---
  int _currentTabIndex = 0;
  int get currentTabIndex => _currentTabIndex;

  void setTabIndex(int index) {
    if (_currentTabIndex != index) {
      _currentTabIndex = index;
      notifyListeners();
    }
  }

  // --- Feature 1: Clinical Chat Anamnesis & Emergency Triage ---
  final List<ChatMessageEntity> _chatMessages = [];
  List<ChatMessageEntity> get chatMessages => List.unmodifiable(_chatMessages);
  bool _isChatLoading = false;
  bool get isChatLoading => _isChatLoading;
  String? _consultationId;
  String? get consultationId => _consultationId;

  int _painScale = 0;
  int get painScale => _painScale;
  void setPainScale(int val) {
    _painScale = val.clamp(0, 10);
    notifyListeners();
  }

  int _durationDays = 1;
  int get durationDays => _durationDays;
  void setDurationDays(int days) {
    _durationDays = days < 1 ? 1 : days;
    notifyListeners();
  }

  void _initDefaultState() {
    _chatMessages.add(
      ChatMessageEntity(
        id: 'welcome-001',
        sender: 'ai',
        text:
            'Halo! Saya MediCore AI Healty, asisten anamnesis klinis multi-spesialisasi tervalidasi Kemenkes RI (KMK 1186 & PNPK). Ada keluhan kesehatan yang sedang Anda rasakan saat ini?',
        timestamp: DateTime.now(),
        urgency: TriageUrgencyLevel.green,
        citations: const [
          ClinicalCitationEntity(
            sourceTitle: 'KMK No. HK.01.07/MENKES/1186/2022',
            sourceChapter: 'Panduan Praktik Klinis Dokter di Fasilitas Kesehatan Tingkat Pertama',
            pageNumber: 1,
            sourceUrl: 'https://jdih.kemkes.go.id',
          )
        ],
      ),
    );
  }

  Future<void> sendChatMessage(String message) async {
    final trimmed = message.trim();
    if (trimmed.isEmpty) return;

    final userMsg = ChatMessageEntity(
      id: DateTime.now().millisecondsSinceEpoch.toString(),
      sender: 'user',
      text: trimmed,
      timestamp: DateTime.now(),
      urgency: TriageUrgencyLevel.green,
    );
    _chatMessages.add(userMsg);
    _isChatLoading = true;
    notifyListeners();

    try {
      final aiMsg = await _chatUseCase.execute(
        message: trimmed,
        consultationId: _consultationId,
        painScale: _painScale,
        durationDays: _durationDays,
      );
      _consultationId = aiMsg.id;
      _chatMessages.add(aiMsg);
    } catch (e) {
      _chatMessages.add(
        ChatMessageEntity(
          id: DateTime.now().millisecondsSinceEpoch.toString(),
          sender: 'ai',
          text:
              '⚠️ Maaf, terjadi gangguan saat menganalisis keluhan Anda. Pastikan koneksi internet stabil. Pesan: ${e.toString()}',
          timestamp: DateTime.now(),
          urgency: TriageUrgencyLevel.yellow,
        ),
      );
    } finally {
      _isChatLoading = false;
      notifyListeners();
    }
  }

  // --- Feature 2, 3, 4: Scanner Hub State ---
  int _scannerTab = 0; // 0: LabScan, 1: DermaScan, 2: WoundScan
  int get scannerTab => _scannerTab;
  void setScannerTab(int tab) {
    if (_scannerTab != tab) {
      _scannerTab = tab;
      notifyListeners();
    }
  }

  // LabScan State
  File? _selectedLabFile;
  File? get selectedLabFile => _selectedLabFile;
  LabScanResultEntity? _labResult;
  LabScanResultEntity? get labResult => _labResult;
  bool _isScanningLab = false;
  bool get isScanningLab => _isScanningLab;
  String? _labErrorMessage;
  String? get labErrorMessage => _labErrorMessage;

  void setSelectedLabFile(File file) {
    _selectedLabFile = file;
    _labErrorMessage = null;
    notifyListeners();
  }

  Future<void> analyzeLabReport() async {
    if (_selectedLabFile == null) return;
    _isScanningLab = true;
    _labErrorMessage = null;
    notifyListeners();

    try {
      _labResult = await _labUseCase.execute(file: _selectedLabFile!);
    } catch (e) {
      _labErrorMessage = e.toString();
    } finally {
      _isScanningLab = false;
      notifyListeners();
    }
  }

  // DermaScan State
  File? _selectedSkinFile;
  File? get selectedSkinFile => _selectedSkinFile;
  SkinScanResultEntity? _skinResult;
  SkinScanResultEntity? get skinResult => _skinResult;
  bool _isScanningSkin = false;
  bool get isScanningSkin => _isScanningSkin;
  String? _skinErrorMessage;
  String? get skinErrorMessage => _skinErrorMessage;

  void setSelectedSkinFile(File file) {
    _selectedSkinFile = file;
    _skinErrorMessage = null;
    notifyListeners();
  }

  Future<void> analyzeSkinLesion({String? notes}) async {
    if (_selectedSkinFile == null) return;
    _isScanningSkin = true;
    _skinErrorMessage = null;
    notifyListeners();

    try {
      _skinResult = await _skinUseCase.execute(
        file: _selectedSkinFile!,
        patientNotes: notes,
      );
    } catch (e) {
      _skinErrorMessage = e.toString();
    } finally {
      _isScanningSkin = false;
      notifyListeners();
    }
  }

  // WoundScan State
  File? _selectedWoundFile;
  File? get selectedWoundFile => _selectedWoundFile;
  WoundScanResultEntity? _woundResult;
  WoundScanResultEntity? get woundResult => _woundResult;
  bool _isScanningWound = false;
  bool get isScanningWound => _isScanningWound;
  String? _woundErrorMessage;
  String? get woundErrorMessage => _woundErrorMessage;

  void setSelectedWoundFile(File file) {
    _selectedWoundFile = file;
    _woundErrorMessage = null;
    notifyListeners();
  }

  Future<void> analyzeWound({String? notes}) async {
    if (_selectedWoundFile == null) return;
    _isScanningWound = true;
    _woundErrorMessage = null;
    notifyListeners();

    try {
      _woundResult = await _woundUseCase.execute(
        file: _selectedWoundFile!,
        patientNotes: notes,
      );
    } catch (e) {
      _woundErrorMessage = e.toString();
    } finally {
      _isScanningWound = false;
      notifyListeners();
    }
  }

  // --- Feature 5: Radar Faskes & BPOM Medicine Directory ---
  RadarNearbyResultEntity? _radarResult;
  RadarNearbyResultEntity? get radarResult => _radarResult;
  bool _isLoadingRadar = false;
  bool get isLoadingRadar => _isLoadingRadar;
  String? _radarErrorMessage;
  String? get radarErrorMessage => _radarErrorMessage;

  // Medicine Catalog Search (FTS & Hybrid)
  String _medicineSearchQuery = '';
  String get medicineSearchQuery => _medicineSearchQuery;
  List<MedicineEntity> _searchedMedicines = [];
  List<MedicineEntity> get searchedMedicines => List.unmodifiable(_searchedMedicines);
  bool _isSearchingMedicines = false;
  bool get isSearchingMedicines => _isSearchingMedicines;
  MedicineEntity? _selectedMedicineGuard;
  MedicineEntity? get selectedMedicineGuard => _selectedMedicineGuard;

  void selectMedicineForGuard(MedicineEntity? med) {
    _selectedMedicineGuard = med;
    notifyListeners();
  }

  Future<void> loadRadarNearby({
    double lat = -6.2088,
    double lng = 106.8456,
    double radiusKm = 5.0,
    String? facilityType,
  }) async {
    _isLoadingRadar = true;
    _radarErrorMessage = null;
    notifyListeners();

    try {
      _radarResult = await _radarUseCase.execute(
        latitude: lat,
        longitude: lng,
        radiusKm: radiusKm,
        facilityType: facilityType,
      );
    } catch (e) {
      _radarErrorMessage = e.toString();
    } finally {
      _isLoadingRadar = false;
      notifyListeners();
    }
  }

  Future<void> searchMedicines(String query, {String? drugClass}) async {
    _medicineSearchQuery = query;
    if (query.trim().isEmpty) {
      _searchedMedicines = [];
      notifyListeners();
      return;
    }

    _isSearchingMedicines = true;
    notifyListeners();

    try {
      final res = await _medicineUseCase.execute(
        query: query,
        limit: 20,
        drugClass: drugClass,
      );
      _searchedMedicines = res.items;
    } catch (e) {
      _searchedMedicines = [];
    } finally {
      _isSearchingMedicines = false;
      notifyListeners();
    }
  }

  // --- Feature 6: Permenkes No. 24/2022 SOAP RME & Surat Rujukan ---
  SoapRecordEntity? _soapRecord;
  SoapRecordEntity? get soapRecord => _soapRecord;
  bool _isLoadingSoap = false;
  bool get isLoadingSoap => _isLoadingSoap;
  String? _soapErrorMessage;
  String? get soapErrorMessage => _soapErrorMessage;
  String? _exportedHtml;
  String? get exportedHtml => _exportedHtml;

  Future<void> loadSoapPreview() async {
    _isLoadingSoap = true;
    _soapErrorMessage = null;
    notifyListeners();

    try {
      _soapRecord = await _soapUseCase.execute(
        userId: 'guest-patient-01',
        consultationId: _consultationId,
        latitude: -6.2088,
        longitude: 106.8456,
      );
    } catch (e) {
      _soapErrorMessage = e.toString();
    } finally {
      _isLoadingSoap = false;
      notifyListeners();
    }
  }

  Future<void> exportSoapRecord() async {
    if (_soapRecord == null) return;
    try {
      final res = await _exportSoapUseCase.execute(recordId: _soapRecord!.recordId);
      _exportedHtml = res['rendered_content'];
      notifyListeners();
    } catch (e) {
      _soapErrorMessage = 'Gagal mengekspor RME: $e';
      notifyListeners();
    }
  }
}
