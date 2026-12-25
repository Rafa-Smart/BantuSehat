import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';

import '../../core/di/service_locator.dart';
import '../../core/network/api_client.dart';
import '../controllers/chat_step_pacer.dart';
import '../../domain/services/chat_send_error.dart';
import '../../domain/services/soap_group_rules.dart';
import '../../domain/entities/adherence_log_entity.dart';
import '../../domain/entities/chat_entity.dart';
import '../../domain/entities/chat_result_context.dart';
import '../../domain/entities/clinical_journey.dart';
import '../../domain/entities/doctor_handshake_entity.dart';
import '../../domain/entities/heart_rate_entity.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/entities/lab_entity.dart';
import '../../domain/entities/medicine_entity.dart';
import '../../domain/entities/multi_account_session.dart';
import '../../domain/entities/notification_entities.dart';
import '../../domain/entities/reminder_entity.dart';
import '../../domain/entities/scanner_history_entity.dart';
import '../../domain/entities/screening_entities.dart';
import '../../domain/entities/skin_entity.dart';
import '../../domain/entities/soap_entity.dart';
import '../../domain/entities/user_location.dart';
import '../../domain/entities/wound_entity.dart';
import '../../domain/errors/account_label_update_failure.dart';
import '../../domain/errors/scan_validation_exception.dart';
import '../../domain/repositories/i_auth_repository.dart';
import '../../domain/repositories/i_community_repository.dart';
import '../../domain/repositories/i_account_label_repository.dart';
import '../../domain/repositories/i_doctor_handshake_repository.dart';
import '../../domain/repositories/i_heart_rate_repository.dart';
import '../../domain/repositories/i_health_measurement_repository.dart';
import '../../domain/repositories/i_location_service.dart';
import '../../domain/repositories/i_multi_account_vault.dart';
import '../../domain/repositories/i_notification_center_repository.dart';
import '../../domain/repositories/i_radar_repository.dart';
import '../../domain/repositories/i_reminder_notification_service.dart';
import '../../domain/repositories/i_reminder_repository.dart';
import '../../domain/repositories/i_screening_repository.dart';
import '../../domain/repositories/i_skin_repository.dart';
import '../../domain/repositories/i_wound_repository.dart';
import '../../domain/services/role_landing_resolver.dart';
import '../../domain/usecases/analyze_lab_document_usecase.dart';
import '../../domain/usecases/analyze_skin_lesion_usecase.dart';
import '../../domain/usecases/analyze_wound_usecase.dart';
import '../../domain/usecases/auto_convert_handshake_prescriptions_usecase.dart';
import '../../domain/usecases/conduct_clinical_chat_usecase.dart';
import '../../domain/usecases/create_doctor_handshake_usecase.dart';
import '../../domain/usecases/delete_screening_record_usecase.dart';
import '../../domain/usecases/evaluate_screening_usecase.dart';
import '../../domain/usecases/export_soap_record_usecase.dart';
import '../../domain/services/radar_query_validation.dart';
import '../../domain/usecases/find_nearby_facilities_usecase.dart';
import '../../domain/usecases/generate_soap_rme_usecase.dart';
import '../../domain/usecases/get_active_reminders_usecase.dart';
import '../../domain/usecases/get_adherence_logs_usecase.dart';
import '../../domain/usecases/get_doctor_handshake_status_usecase.dart';
import '../../domain/usecases/get_next_screening_question_usecase.dart';
import '../../domain/usecases/get_screening_history_usecase.dart';
import '../../domain/usecases/get_screening_record_detail_usecase.dart';
import '../../domain/usecases/get_screening_modules_usecase.dart';
import '../../domain/usecases/record_adherence_usecase.dart';
import '../../domain/usecases/schedule_medication_reminder_usecase.dart';
import '../../domain/usecases/schedule_wound_care_reminder_usecase.dart';
import '../../domain/usecases/get_medicine_detail_usecase.dart';
import '../../domain/usecases/search_medicines_usecase.dart';
import '../../domain/usecases/sync_reminders_usecase.dart';

part 'parts/vault_auth_part.dart';
part 'parts/journey_nav_part.dart';
part 'parts/chat_part.dart';
part 'parts/scanner_part.dart';
part 'parts/radar_medicine_soap_part.dart';
part 'parts/soap_load_part.dart';
part 'parts/screening_part.dart';
part 'parts/reminder_ppg_part.dart';

class HealtyAppState extends ChangeNotifier {
  bool _disposed = false;
  final _effectiveRoleNotifier = ValueNotifier<String>('patient');
  final _highContrastNotifier = ValueNotifier<bool>(false);

  ValueListenable<String> get effectiveRoleListenable => _effectiveRoleNotifier;
  ValueListenable<bool> get highContrastListenable => _highContrastNotifier;

  String _scanErrorMessage(Object error, {required String fallback}) =>
      switch (error) {
        ApiException(:final message) => message,
        ScanValidationException(:final message) => message,
        _ => fallback,
      };

  @override
  void dispose() {
    _disposed = true;
    _effectiveRoleNotifier.dispose();
    _highContrastNotifier.dispose();
    _currentTabIndexNotifier.dispose();
    super.dispose();
  }

  @override
  void notifyListeners() {
    if (_disposed) return;
    _effectiveRoleNotifier.value = effectiveRole;
    _highContrastNotifier.value = highContrastMode;
    super.notifyListeners();
  }

  // --- Clean Architecture Use Cases (Ponytail Fat Services) ---
  final ConductClinicalChatUseCase _chatUseCase;
  final AnalyzeLabDocumentUseCase _labUseCase;
  final AnalyzeSkinLesionUseCase _skinUseCase;
  final AnalyzeWoundUseCase _woundUseCase;
  final FindNearbyFacilitiesUseCase _radarUseCase;
  final SearchMedicinesUseCase _medicineUseCase;
  final GetMedicineDetailUseCase _medicineDetailUseCase;
  final GenerateSoapRmeUseCase _soapUseCase;
  final ExportSoapRecordUseCase _exportSoapUseCase;
  late final ScheduleMedicationReminderUseCase _scheduleMedicationUseCase;
  late final ScheduleWoundCareReminderUseCase _scheduleWoundCareUseCase;
  late final RecordAdherenceUseCase _recordAdherenceUseCase;
  late final SyncRemindersUseCase _syncRemindersUseCase;
  late final GetActiveRemindersUseCase _getActiveRemindersUseCase;
  late final GetAdherenceLogsUseCase _getAdherenceLogsUseCase;
  late final IReminderRepository _reminderRepository;
  final CreateDoctorHandshakeUseCase _createHandshakeUseCase;
  final GetDoctorHandshakeStatusUseCase _getHandshakeStatusUseCase;
  late final AutoConvertHandshakePrescriptionsUseCase
  _autoConvertPrescriptionsUseCase;
  late final IDoctorHandshakeRepository _handshakeRepository;
  late final IScreeningRepository _screeningRepository;
  late final ISkinRepository _skinRepository;
  late final IWoundRepository _woundRepository;
  late final IHeartRateRepository _heartRateRepository;
  late final IHealthMeasurementRepository _healthMeasurementRepository;
  late final GetScreeningModulesUseCase _getScreeningModulesUseCase;
  late final GetNextScreeningQuestionUseCase _getNextScreeningQuestionUseCase;
  late final EvaluateScreeningUseCase _evaluateScreeningUseCase;
  late final GetScreeningHistoryUseCase _getScreeningHistoryUseCase;
  late final GetScreeningRecordDetailUseCase _getScreeningRecordDetailUseCase;
  late final DeleteScreeningRecordUseCase _deleteScreeningRecordUseCase;
  late final IMultiAccountVault _accountVault;
  late final IAccountLabelRepository _accountLabelRepository;
  late final Future<void> _vaultReady;
  late final ILocationService _locationService;
  final IAuthRepository? _authRepository;
  MultiAccountRegistry _accountRegistry = MultiAccountRegistry.empty();
  StoredAccountSession? _activeAccount;
  int _accountLabelSyncGeneration = 0;
  bool _highContrastMode = false;
  ClinicalJourney? _activeJourney;
  String _memberRole = 'patient';
  bool _roleResolved = false;

  /// Akun yang memilih "Dokter" saat masuk tetapi belum mengirim pengajuan (peran server masih pasien).
  String? _doctorIntentUserId;
  final IReminderNotificationService _alarmService;
  final Future<String> Function()? accessTokenProvider;
  late final ICommunityRepository communityRepository;
  late final INotificationCenterRepository _notificationCenterRepository;
  NotificationCenterSnapshot _notificationSnapshot =
      NotificationCenterSnapshot.empty;

  HealtyAppState({
    Object? remoteDataSource,
    this._authRepository,
    ConductClinicalChatUseCase? chatUseCase,
    AnalyzeLabDocumentUseCase? labUseCase,
    AnalyzeSkinLesionUseCase? skinUseCase,
    AnalyzeWoundUseCase? woundUseCase,
    FindNearbyFacilitiesUseCase? radarUseCase,
    SearchMedicinesUseCase? medicineUseCase,
    GetMedicineDetailUseCase? medicineDetailUseCase,
    GenerateSoapRmeUseCase? soapUseCase,
    ExportSoapRecordUseCase? exportSoapUseCase,
    ScheduleMedicationReminderUseCase? scheduleMedicationUseCase,
    ScheduleWoundCareReminderUseCase? scheduleWoundCareUseCase,
    RecordAdherenceUseCase? recordAdherenceUseCase,
    SyncRemindersUseCase? syncRemindersUseCase,
    GetActiveRemindersUseCase? getActiveRemindersUseCase,
    GetAdherenceLogsUseCase? getAdherenceLogsUseCase,
    IReminderRepository? reminderRepository,
    CreateDoctorHandshakeUseCase? createHandshakeUseCase,
    GetDoctorHandshakeStatusUseCase? getHandshakeStatusUseCase,
    AutoConvertHandshakePrescriptionsUseCase? autoConvertPrescriptionsUseCase,
    IDoctorHandshakeRepository? handshakeRepository,
    IScreeningRepository? screeningRepository,
    IHeartRateRepository? heartRateRepository,
    IHealthMeasurementRepository? healthMeasurementRepository,
    GetScreeningModulesUseCase? getScreeningModulesUseCase,
    GetNextScreeningQuestionUseCase? getNextScreeningQuestionUseCase,
    EvaluateScreeningUseCase? evaluateScreeningUseCase,
    GetScreeningHistoryUseCase? getScreeningHistoryUseCase,
    GetScreeningRecordDetailUseCase? getScreeningRecordDetailUseCase,
    DeleteScreeningRecordUseCase? deleteScreeningRecordUseCase,
    IMultiAccountVault? accountVault,
    IAccountLabelRepository? accountLabelRepository,
    ILocationService? locationService,
    IReminderNotificationService? alarmService,
    this.accessTokenProvider,
    ICommunityRepository? communityRepository,
    INotificationCenterRepository? notificationCenterRepository,
  }) : _alarmService =
           alarmService ?? ServiceLocator.reminderNotificationService(),
       communityRepository =
           communityRepository ??
           ServiceLocator.communityRepository(
             auth: _authRepository,
             accessTokenProvider: accessTokenProvider,
           ),
       _chatUseCase =
           chatUseCase ?? ServiceLocator.chatUseCase(remoteDataSource),
       _labUseCase = labUseCase ?? ServiceLocator.labUseCase(remoteDataSource),
       _skinRepository = ServiceLocator.skinRepository(remoteDataSource),
       _woundRepository = ServiceLocator.woundRepository(remoteDataSource),
       _skinUseCase =
           skinUseCase ?? ServiceLocator.skinUseCase(remoteDataSource),
       _woundUseCase =
           woundUseCase ?? ServiceLocator.woundUseCase(remoteDataSource),
       _radarUseCase =
           radarUseCase ?? ServiceLocator.radarUseCase(remoteDataSource),
       _medicineUseCase =
           medicineUseCase ?? ServiceLocator.medicineUseCase(remoteDataSource),
       _medicineDetailUseCase =
           medicineDetailUseCase ??
           ServiceLocator.medicineDetailUseCase(remoteDataSource),
       _soapUseCase =
           soapUseCase ?? ServiceLocator.soapUseCase(remoteDataSource),
       _exportSoapUseCase =
           exportSoapUseCase ??
           ServiceLocator.exportSoapUseCase(remoteDataSource),
       _createHandshakeUseCase =
           createHandshakeUseCase ??
           CreateDoctorHandshakeUseCase(
             handshakeRepository ??
                 ServiceLocator.handshakeRepository(remoteDataSource),
           ),
       _getHandshakeStatusUseCase =
           getHandshakeStatusUseCase ??
           GetDoctorHandshakeStatusUseCase(
             handshakeRepository ??
                 ServiceLocator.handshakeRepository(remoteDataSource),
           ) {
    _accountLabelRepository =
        accountLabelRepository ??
        ServiceLocator.accountLabelRepository(remoteDataSource);
    // All reminder use cases must share one repository (and therefore one
    // local source of truth). Creating one repository per use case silently
    // split reminders, adherence logs, and sync queues into separate stores.
    _reminderRepository =
        reminderRepository ??
        ServiceLocator.reminderRepository(
          remoteDataSource: remoteDataSource,
          currentPatientIdProvider: _tryGetCurrentPatientId,
        );
    _handshakeRepository =
        handshakeRepository ??
        ServiceLocator.handshakeRepository(remoteDataSource);
    _scheduleMedicationUseCase =
        scheduleMedicationUseCase ??
        ScheduleMedicationReminderUseCase(_reminderRepository);
    _scheduleWoundCareUseCase =
        scheduleWoundCareUseCase ??
        ScheduleWoundCareReminderUseCase(_reminderRepository);
    _recordAdherenceUseCase =
        recordAdherenceUseCase ?? RecordAdherenceUseCase(_reminderRepository);
    _syncRemindersUseCase =
        syncRemindersUseCase ?? SyncRemindersUseCase(_reminderRepository);
    _getActiveRemindersUseCase =
        getActiveRemindersUseCase ??
        GetActiveRemindersUseCase(_reminderRepository);
    _getAdherenceLogsUseCase =
        getAdherenceLogsUseCase ?? GetAdherenceLogsUseCase(_reminderRepository);
    _autoConvertPrescriptionsUseCase =
        autoConvertPrescriptionsUseCase ??
        AutoConvertHandshakePrescriptionsUseCase(_scheduleMedicationUseCase);
    _screeningRepository =
        screeningRepository ??
        ServiceLocator.screeningRepository(remoteDataSource);
    _heartRateRepository =
        heartRateRepository ??
        ServiceLocator.heartRateRepository(remoteDataSource);
    _healthMeasurementRepository =
        healthMeasurementRepository ??
        ServiceLocator.healthMeasurementRepository(remoteDataSource);
    _getScreeningModulesUseCase =
        getScreeningModulesUseCase ??
        GetScreeningModulesUseCase(repository: _screeningRepository);
    _getNextScreeningQuestionUseCase =
        getNextScreeningQuestionUseCase ??
        GetNextScreeningQuestionUseCase(repository: _screeningRepository);
    _evaluateScreeningUseCase =
        evaluateScreeningUseCase ??
        EvaluateScreeningUseCase(repository: _screeningRepository);
    _getScreeningHistoryUseCase =
        getScreeningHistoryUseCase ??
        GetScreeningHistoryUseCase(repository: _screeningRepository);
    _getScreeningRecordDetailUseCase =
        getScreeningRecordDetailUseCase ??
        GetScreeningRecordDetailUseCase(repository: _screeningRepository);
    _deleteScreeningRecordUseCase =
        deleteScreeningRecordUseCase ??
        DeleteScreeningRecordUseCase(repository: _screeningRepository);
    _accountVault = accountVault ?? ServiceLocator.multiAccountVault();
    _notificationCenterRepository =
        notificationCenterRepository ??
        ServiceLocator.notificationCenterRepository(
          accountIdProvider: () => _activeAccount?.userId,
        );
    _locationService =
        locationService ?? ServiceLocator.locationService(preferPrecise: true);
    _initDefaultState();
    _vaultReady = _initVaultState();
  }

  // --- Multi-Account Vault & Accessibility State ---

  // --- Active Clinical Journey Context (Screening/Scanner -> Chat -> SOAP) ---

  // --- Navigation State ---
  int _currentTabIndex = 0;
  final ValueNotifier<int> _currentTabIndexNotifier = ValueNotifier(0);

  /// Tab yang pernah dibuka sebelum tab aktif; dipakai tombol kembali.
  final List<int> _tabHistory = [];

  // --- Feature 1: Clinical Chat Anamnesis & Emergency Triage ---
  final List<ChatMessageEntity> _chatMessages = [];
  // Grup catatan SOAP yang dipilih pengguna sebagai konteks chat (maksimal soapGroupsChatLimit).
  List<String> _chatSoapGroupIds = const [];
  List<String> _chatSoapRecordIds = const [];
  ChatResultContext? _chatResultContext;
  String? _pendingChatDraft;
  bool _pendingChatDraftShouldSend = false;

  bool _isChatLoading = false;
  bool _isLoadingChatHistory = false;
  String? _chatHistoryErrorMessage;
  List<ChatConversationSummaryEntity> _chatHistoryItems = const [];
  String? _consultationId;
  bool _chatSessionIsEmergency = false;
  String? _chatEmergencyInstruction;

  int? _painScale;

  int? _durationDays;

  int _patientContextGeneration = 0;

  /// Starts a fresh local consultation without altering saved history.
  /// The next message is sent without the previous consultation ID.

  List<ChatThinkingStepEntity> _activeThinkingSteps = const [];
  String? _revealingMessageId;

  /// Lama minimum tiap langkah proses AI terlihat; Duration.zero mematikan jeda (dipakai tes).
  static Duration chatStepActiveDuration = const Duration(milliseconds: 550);
  static Duration chatStepDoneDuration = const Duration(milliseconds: 220);

  // --- Feature 2, 3, 4: Scanner Hub State ---
  // 0: LabScan, 1: DermaScan, 2: WoundScan, 3: Detak Jantung (PPG)
  int _scannerTab = 0;

  // LabScan State
  File? _selectedLabFile;
  LabScanResultEntity? _labResult;
  bool _isScanningLab = false;
  String? _labErrorMessage;
  int _labAnalysisRequestId = 0;

  // DermaScan State
  File? _selectedSkinFile;
  SkinScanResultEntity? _skinResult;
  bool _isScanningSkin = false;
  String? _skinErrorMessage;
  int _skinAnalysisRequestId = 0;
  bool _includeScanProfile = false;

  // WoundScan State
  File? _selectedWoundFile;
  WoundScanResultEntity? _woundResult;
  bool _isScanningWound = false;
  String? _woundErrorMessage;
  int _woundAnalysisRequestId = 0;

  // --- Feature 5: Radar Faskes & BPOM Medicine Directory ---
  RadarNearbyResultEntity? _radarResult;
  bool _isLoadingRadar = false;
  String? _radarErrorMessage;
  int _radarRequestId = 0;
  String _radarNameQuery = '';

  // Medicine Catalog Search (FTS & Hybrid)
  String _medicineSearchQuery = '';
  List<MedicineEntity> _searchedMedicines = [];
  bool _isSearchingMedicines = false;
  String? _medicineSearchErrorMessage;
  int _medicineSearchRequestId = 0;
  MedicineEntity? _selectedMedicineGuard;

  UserLocation _userLocation = UserLocation.fallback;

  // --- Feature 6: Permenkes No. 24/2022 SOAP RME & Surat Rujukan ---
  SoapRecordEntity? _soapRecord;
  bool _isLoadingSoap = false;
  String? _soapErrorMessage;
  List<SoapHistoryItemEntity> _soapHistoryItems = const [];
  bool _isLoadingSoapHistory = false;
  String? _soapHistoryErrorMessage;
  String? _exportedHtml;
  bool _isExportingSoap = false;
  int _soapPreviewRequestId = 0;
  int _soapExportRequestId = 0;

  // --- Feature 8: Doctor Handshake (Zero-Login Ephemeral Handshake) ---

  // --- Feature 9: Guided Screening Cards & Doctor-Style Interview ---

  // --- Feature 7: Android Native Reminders & Adherence Sync ---
  List<ReminderEntity> _reminders = [];
  bool _isLoadingReminders = false;
  String? _remindersLoadError;
  int _remindersLoadRequestId = 0;
  bool _isSyncingReminders = false;

  List<AdherenceLogEntity> _adherenceLogs = [];

  // --- Feature: Contact PPG Heart Rate State ---
  HeartRateResult? _latestHeartRate;

  String? _heartRateHistoryError;
}
