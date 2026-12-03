import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';

import '../../core/di/service_locator.dart';
import '../../core/network/api_client.dart';
import '../../domain/entities/adherence_log_entity.dart';
import '../../domain/entities/chat_entity.dart';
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
import '../../domain/usecases/analyze_lab_document_usecase.dart';
import '../../domain/usecases/analyze_skin_lesion_usecase.dart';
import '../../domain/usecases/analyze_wound_usecase.dart';
import '../../domain/usecases/auto_convert_handshake_prescriptions_usecase.dart';
import '../../domain/usecases/conduct_clinical_chat_usecase.dart';
import '../../domain/usecases/create_doctor_handshake_usecase.dart';
import '../../domain/usecases/delete_screening_record_usecase.dart';
import '../../domain/usecases/evaluate_screening_usecase.dart';
import '../../domain/usecases/export_soap_record_usecase.dart';
import '../../domain/usecases/find_nearby_facilities_usecase.dart';
import '../../domain/usecases/generate_soap_rme_usecase.dart';
import '../../domain/usecases/get_active_reminders_usecase.dart';
import '../../domain/usecases/get_adherence_logs_usecase.dart';
import '../../domain/usecases/get_doctor_handshake_status_usecase.dart';
import '../../domain/usecases/get_next_screening_question_usecase.dart';
import '../../domain/usecases/get_screening_history_usecase.dart';
import '../../domain/usecases/get_screening_modules_usecase.dart';
import '../../domain/usecases/record_adherence_usecase.dart';
import '../../domain/usecases/schedule_medication_reminder_usecase.dart';
import '../../domain/usecases/schedule_wound_care_reminder_usecase.dart';
import '../../domain/usecases/search_medicines_usecase.dart';
import '../../domain/usecases/sync_reminders_usecase.dart';

class HealtyAppState extends ChangeNotifier {
  bool _disposed = false;

  String _scanErrorMessage(Object error, {required String fallback}) =>
      error is ApiException ? error.message : fallback;

  @override
  void dispose() {
    _disposed = true;
    _currentTabIndexNotifier.dispose();
    super.dispose();
  }

  @override
  void notifyListeners() {
    if (!_disposed) super.notifyListeners();
  }

  // --- Clean Architecture Use Cases (Ponytail Fat Services) ---
  final ConductClinicalChatUseCase _chatUseCase;
  final AnalyzeLabDocumentUseCase _labUseCase;
  final AnalyzeSkinLesionUseCase _skinUseCase;
  final AnalyzeWoundUseCase _woundUseCase;
  final FindNearbyFacilitiesUseCase _radarUseCase;
  final SearchMedicinesUseCase _medicineUseCase;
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
  final IReminderNotificationService _alarmService;
  final Future<String> Function()? accessTokenProvider;
  late final ICommunityRepository communityRepository;
  late final INotificationCenterRepository _notificationCenterRepository;
  NotificationCenterSnapshot _notificationSnapshot =
      const NotificationCenterSnapshot(
        items: [],
        prefs: NotificationPreferencesEntity(),
        activity: FeatureActivitySnapshot(),
      );

  HealtyAppState({
    Object? remoteDataSource,
    this._authRepository,
    ConductClinicalChatUseCase? chatUseCase,
    AnalyzeLabDocumentUseCase? labUseCase,
    AnalyzeSkinLesionUseCase? skinUseCase,
    AnalyzeWoundUseCase? woundUseCase,
    FindNearbyFacilitiesUseCase? radarUseCase,
    SearchMedicinesUseCase? medicineUseCase,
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
       _notificationCenterRepository =
           notificationCenterRepository ??
           ServiceLocator.notificationCenterRepository(),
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
    _deleteScreeningRecordUseCase =
        deleteScreeningRecordUseCase ??
        DeleteScreeningRecordUseCase(repository: _screeningRepository);
    _accountVault = accountVault ?? ServiceLocator.multiAccountVault();
    _locationService = locationService ?? ServiceLocator.locationService();
    _initDefaultState();
    _vaultReady = _initVaultState();
  }

  // --- Multi-Account Vault & Accessibility State ---
  IMultiAccountVault get accountVault => _accountVault;
  MultiAccountRegistry get accountRegistry => _accountRegistry;
  StoredAccountSession? get activeAccount => _activeAccount;
  IAuthRepository? get authRepository => _authRepository;
  bool get canLoadScreeningCatalog => _authRepository is ISessionVaultAuth;
  bool get highContrastMode => _highContrastMode;
  ClinicalJourney? get activeJourney => _activeJourney;
  String get memberRole => _memberRole;
  bool get isRoleResolved => _roleResolved;
  bool get isAdminRole => _memberRole == 'admin';
  bool get isDoctorRole =>
      _memberRole == 'doctor' || _memberRole == 'doctor_applicant';

  Future<void> refreshMemberRole() async {
    if (!canLoadScreeningCatalog || _activeAccount == null) return;
    try {
      final profile = await communityRepository.fetchMeTyped();
      final nextRole = profile.role.isNotEmpty ? profile.role : 'patient';
      if (_memberRole != nextRole || !_roleResolved) {
        _memberRole = nextRole;
        _roleResolved = true;
        notifyListeners();
      }
    } catch (_) {
      // Keep safe default ('patient') when offline or unauthenticated.
    }
  }

  List<InAppNotificationEntity> get notifications =>
      List.unmodifiable(_notificationSnapshot.items);
  int get unreadNotificationCount =>
      _notificationSnapshot.items.where((n) => !n.read).length;
  NotificationPreferencesEntity get notificationPreferences =>
      _notificationSnapshot.prefs;

  Future<void> loadNotificationCenter() async {
    final loaded = await _notificationCenterRepository.load();
    _notificationSnapshot = _notificationCenterRepository
        .mergeInactivitySuggestions(loaded);
    notifyListeners();
  }

  Future<void> runSmartInactivityCheck() async {
    final merged = _notificationCenterRepository.mergeInactivitySuggestions(
      _notificationSnapshot,
    );
    if (!identical(merged, _notificationSnapshot)) {
      _notificationSnapshot = merged;
      await _notificationCenterRepository.save(merged);
      notifyListeners();
    }
  }

  Future<void> markNotificationRead(String id) async {
    final updated = _notificationSnapshot.items
        .map((n) => n.id == id ? n.copyWith(read: true) : n)
        .toList(growable: false);
    _notificationSnapshot = NotificationCenterSnapshot(
      items: updated,
      prefs: _notificationSnapshot.prefs,
      activity: _notificationSnapshot.activity,
    );
    await _notificationCenterRepository.save(_notificationSnapshot);
    notifyListeners();
  }

  Future<void> markAllNotificationsRead() async {
    final updated = _notificationSnapshot.items
        .map((n) => n.copyWith(read: true))
        .toList(growable: false);
    _notificationSnapshot = NotificationCenterSnapshot(
      items: updated,
      prefs: _notificationSnapshot.prefs,
      activity: _notificationSnapshot.activity,
    );
    await _notificationCenterRepository.save(_notificationSnapshot);
    notifyListeners();
  }

  Future<void> updateNotificationPreferences(
    NotificationPreferencesEntity prefs,
  ) async {
    _notificationSnapshot = NotificationCenterSnapshot(
      items: _notificationSnapshot.items,
      prefs: prefs,
      activity: _notificationSnapshot.activity,
    );
    await _notificationCenterRepository.save(_notificationSnapshot);
    notifyListeners();
  }

  Future<void> recordFeatureActivity(String featureKey) async {
    final now = DateTime.now().toUtc();
    final act = _notificationSnapshot.activity;
    final nextActivity = FeatureActivitySnapshot(
      lastScreeningAt:
          featureKey == 'screening' ? now : act.lastScreeningAt,
      lastEarlyDetectionAt:
          featureKey == 'early_detection' ? now : act.lastEarlyDetectionAt,
      lastSoapAt: featureKey == 'soap' ? now : act.lastSoapAt,
      lastReminderSyncAt:
          featureKey == 'reminders' ? now : act.lastReminderSyncAt,
    );
    _notificationSnapshot = NotificationCenterSnapshot(
      items: _notificationSnapshot.items,
      prefs: _notificationSnapshot.prefs,
      activity: nextActivity,
    );
    await _notificationCenterRepository.save(_notificationSnapshot);
  }

  void toggleHighContrastMode() {
    _highContrastMode = !_highContrastMode;
    notifyListeners();
  }

  Future<void> _initVaultState() async {
    _accountRegistry = await _accountVault.loadRegistry();
    _activeAccount = _accountRegistry.getActiveAccount();
    notifyListeners();
    unawaited(loadNotificationCenter());
    final active = _activeAccount;
    if (active != null) {
      unawaited(_syncServerAccountLabel(active.userId));
      unawaited(refreshMemberRole());
    }
  }

  Future<void> _syncServerAccountLabel(String userId) async {
    final generation = ++_accountLabelSyncGeneration;
    try {
      final serverLabel = await _accountLabelRepository.getAccountLabel();
      if (generation != _accountLabelSyncGeneration ||
          _activeAccount?.userId != userId) {
        return;
      }
      final latestRegistry = await _accountVault.loadRegistry();
      StoredAccountSession? current;
      for (final account in latestRegistry.accounts) {
        if (account.userId == userId) {
          current = account;
          break;
        }
      }
      if (current == null || current.nickname == serverLabel) return;
      await _accountVault.addAccount(
        current.copyWith(nickname: serverLabel),
        setActive: latestRegistry.activeUserId == userId,
      );
      if (generation != _accountLabelSyncGeneration ||
          _activeAccount?.userId != userId) {
        return;
      }
      _accountRegistry = await _accountVault.loadRegistry();
      _activeAccount = _accountRegistry.getActiveAccount();
      notifyListeners();
    } catch (_) {
      // Labels are display metadata. Keep the last local value while offline.
    }
  }

  Future<void> syncActiveAuthSession([IAuthRepository? authOverride]) async {
    await _vaultReady;
    final auth = authOverride ?? _authRepository;
    if (auth is ISessionVaultAuth) {
      final session = (auth as ISessionVaultAuth).currentAccountSession;
      if (session != null) {
        if (_accountVault.ownerUserId == null) {
          _accountVault.setOwner(session.userId);
        }
        await addAccountToVault(session, setActive: true);
      }
    }
  }

  Future<void> addGoogleAccount([IAuthRepository? authOverride]) async {
    await _vaultReady;
    final auth = authOverride ?? _authRepository;
    if (auth == null) {
      throw StateError('Layanan autentikasi belum tersedia.');
    }
    final ISessionVaultAuth? sessionAuth = auth is ISessionVaultAuth
        ? auth as ISessionVaultAuth
        : null;
    final previousSession = sessionAuth?.currentAccountSession;
    await auth.signInWithGoogle();
    if (!auth.isSignedIn) return;

    if (sessionAuth == null) {
      throw StateError('Identitas akun Google tidak dapat diverifikasi.');
    }
    final nextSession = sessionAuth.currentAccountSession;
    if (nextSession == null) {
      throw StateError('Sesi akun Google tidak tersedia setelah login.');
    }
    // OAuth cancellation leaves the prior session active. Treat that as no-op
    // and preserve the current patient context.
    if (previousSession?.userId == nextSession.userId) {
      await addAccountToVault(nextSession, setActive: true);
      return;
    }

    try {
      await _accountVault.addAccount(nextSession, setActive: true);
      _accountRegistry = await _accountVault.loadRegistry();
    } catch (error) {
      try {
        if (previousSession != null &&
            previousSession.refreshToken.isNotEmpty) {
          await sessionAuth.activateStoredSession(
            refreshToken: previousSession.refreshToken,
          );
        } else {
          await auth.signOut();
        }
      } catch (_) {
        await auth.signOut();
      }
      rethrow;
    }

    _clearPatientScopedState();
    _activeAccount = nextSession;
    await restoreLatestChatHistory();
    await loadReminders();
    notifyListeners();
  }

  Future<void> addAccountToVault(
    StoredAccountSession session, {
    bool setActive = true,
  }) async {
    await _vaultReady;
    await _accountVault.addAccount(session, setActive: setActive);
    _accountRegistry = await _accountVault.loadRegistry();
    if (setActive) {
      _activeAccount = session;
    }
    notifyListeners();
  }

  Future<void> removeAccountFromVault(String userId) async {
    await _vaultReady;
    await _accountVault.removeAccount(userId);
    _accountRegistry = await _accountVault.loadRegistry();
    _activeAccount = _accountRegistry.getActiveAccount();
    notifyListeners();
  }

  Future<void> setAccountNickname(String userId, String nickname) async {
    await _vaultReady;
    _accountLabelSyncGeneration++;
    final normalized = nickname.trim();
    if (normalized.length > 32) {
      throw ArgumentError('Nama panggilan maksimal 32 karakter.');
    }
    final account = _accountRegistry.accounts.firstWhere(
      (entry) => entry.userId == userId,
      orElse: () => throw ArgumentError('Akun tidak ditemukan di perangkat.'),
    );
    final isActive = userId == _activeAccount?.userId;
    final StoredAccountSession updated;
    if (isActive) {
      final savedLabel = await _accountLabelRepository
          .updateCurrentAccountLabel(normalized);
      final auth = _authRepository;
      final currentSession = auth is ISessionVaultAuth
          ? (auth as ISessionVaultAuth).currentAccountSession
          : null;
      if (currentSession != null && currentSession.userId != userId) {
        throw StateError('Sesi aktif berubah saat label akun disimpan.');
      }
      updated = (currentSession ?? account).copyWith(nickname: savedLabel);
    } else {
      if (account.refreshToken.trim().isEmpty) {
        throw StateError(
          'Akun ini perlu dihubungkan ulang sebelum label disinkronkan.',
        );
      }
      try {
        updated = await _accountLabelRepository.updateStoredAccountLabel(
          account,
          normalized,
        );
      } on AccountLabelUpdateFailure catch (error) {
        await _accountVault.addAccount(
          error.refreshedSession,
          setActive: false,
        );
        _accountRegistry = await _accountVault.loadRegistry();
        rethrow;
      }
      if (updated.userId != userId || updated.refreshToken.isEmpty) {
        throw StateError(
          'Sesi yang diperbarui tidak cocok dengan akun terpilih.',
        );
      }
    }
    await _accountVault.addAccount(updated, setActive: isActive);
    _accountRegistry = await _accountVault.loadRegistry();
    if (isActive) _activeAccount = updated;
    notifyListeners();
  }

  Future<void> switchAccount(String targetUserId) async {
    await _vaultReady;
    _accountLabelSyncGeneration++;
    final target = _accountRegistry.accounts.firstWhere(
      (a) => a.userId == targetUserId,
      orElse: () => throw ArgumentError('Akun tidak ditemukan di vault'),
    );

    if (targetUserId == _activeAccount?.userId) return;
    final auth = _authRepository;
    final previousAccount = _activeAccount;
    if (auth is! ISessionVaultAuth) {
      throw StateError(
        'Pergantian akun aman belum tersedia. Silakan masuk ulang.',
      );
    }
    if (target.refreshToken.trim().isEmpty) {
      throw StateError(
        'Sesi akun ini sudah tidak tersimpan. Silakan masuk ulang.',
      );
    }
    final authRepository = auth!;
    final sessionAuth = authRepository as ISessionVaultAuth;

    // Activate and validate the target before touching the current patient's state.
    // A failed/expired refresh token must leave the current account usable.
    await sessionAuth.activateStoredSession(refreshToken: target.refreshToken);
    final activatedSession = sessionAuth.currentAccountSession;
    if (activatedSession == null || activatedSession.userId != target.userId) {
      try {
        if (previousAccount != null &&
            previousAccount.refreshToken.isNotEmpty) {
          await sessionAuth.activateStoredSession(
            refreshToken: previousAccount.refreshToken,
          );
        } else {
          await authRepository.signOut();
        }
      } catch (_) {
        await authRepository.signOut();
      }
      throw StateError(
        'Sesi yang dibuka tidak cocok dengan akun yang dipilih.',
      );
    }
    final updatedSession = activatedSession.copyWith(
      nickname: target.nickname,
      lastActiveAt: DateTime.now(),
    );

    try {
      await _accountVault.addAccount(updatedSession, setActive: true);
      _accountRegistry = await _accountVault.loadRegistry();
    } catch (error) {
      // Keep auth and the account registry aligned if secure persistence fails.
      try {
        if (previousAccount != null &&
            previousAccount.refreshToken.isNotEmpty) {
          await sessionAuth.activateStoredSession(
            refreshToken: previousAccount.refreshToken,
          );
        } else {
          await authRepository.signOut();
        }
      } catch (_) {
        await authRepository.signOut();
      }
      rethrow;
    }

    // Purge patient-scoped memory only after authentication and vault writes succeed.
    _clearPatientScopedState();
    _activeJourney = null;

    _activeAccount = updatedSession;

    // 4. Reload latest chat for the newly active account
    await restoreLatestChatHistory();
    await loadReminders();
    await syncReminders();
    unawaited(refreshMemberRole());

    notifyListeners();
  }

  // --- Active Clinical Journey Context (Screening/Scanner -> Chat -> SOAP) ---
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

  // --- Navigation State ---
  int _currentTabIndex = 0;
  final ValueNotifier<int> _currentTabIndexNotifier = ValueNotifier(0);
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

  // --- Feature 1: Clinical Chat Anamnesis & Emergency Triage ---
  final List<ChatMessageEntity> _chatMessages = [];
  List<ChatMessageEntity> get chatMessages => List.unmodifiable(_chatMessages);
  String? _pendingChatDraft;
  String? get pendingChatDraft => _pendingChatDraft;
  bool _pendingChatDraftShouldSend = false;

  void prepareChatDraft(String draftText, {bool sendImmediately = false}) {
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

  bool _isChatLoading = false;
  bool get isChatLoading => _isChatLoading;
  bool _isLoadingChatHistory = false;
  bool get isLoadingChatHistory => _isLoadingChatHistory;
  String? _chatHistoryErrorMessage;
  String? get chatHistoryErrorMessage => _chatHistoryErrorMessage;
  List<ChatConversationSummaryEntity> _chatHistoryItems = const [];
  List<ChatConversationSummaryEntity> get chatHistoryItems =>
      List.unmodifiable(_chatHistoryItems);
  String? _consultationId;
  String? get consultationId => _consultationId;
  bool _chatSessionIsEmergency = false;
  bool get chatSessionIsEmergency => _chatSessionIsEmergency;
  String? _chatEmergencyInstruction;
  String? get chatEmergencyInstruction => _chatEmergencyInstruction;

  int? _painScale;
  int? get painScale => _painScale;
  void setPainScale(int? val) {
    _painScale = val?.clamp(0, 10);
    notifyListeners();
  }

  int? _durationDays;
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
        text: 'Halo, saya asisten AI Healty. Apa yang Anda rasakan hari ini? Ceritakan keluhan dan sejak kapan keluhan mulai muncul.',
        timestamp: DateTime.now(),
        urgency: TriageUrgencyLevel.unknown,
        citations: const [],
      ),
    );
  }

  int _patientContextGeneration = 0;

  void _clearPatientScopedState() {
    _patientContextGeneration++;
    _activeJourney = null;
    _memberRole = 'patient';
    _roleResolved = false;
    _notificationSnapshot = const NotificationCenterSnapshot(
      items: [],
      prefs: NotificationPreferencesEntity(),
      activity: FeatureActivitySnapshot(),
    );
    _chatMessages.clear();
    _initDefaultState();
    _chatHistoryItems = const [];
    _pendingChatDraft = null;
    _pendingChatDraftShouldSend = false;
    _isChatLoading = false;
    _isLoadingChatHistory = false;
    _chatHistoryErrorMessage = null;
    _consultationId = null;
    _chatSessionIsEmergency = false;
    _chatEmergencyInstruction = null;
    _painScale = null;
    _durationDays = null;
    _activeThinkingSteps = const [];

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

  /// Starts a fresh local consultation without altering saved history.
  /// The next message is sent without the previous consultation ID.
  void startNewConsultation() {
    if (_isChatLoading || _isLoadingChatHistory) return;
    _consultationId = null;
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
          text: 'Halo, saya asisten AI Healty. Apa yang Anda rasakan hari ini? Ceritakan keluhan dan sejak kapan keluhan mulai muncul.',
          timestamp: DateTime.now(),
          urgency: TriageUrgencyLevel.unknown,
          citations: const [],
        ),
      );
    _invalidateSoapPreview();
    notifyListeners();
  }

  List<ChatThinkingStepEntity> _activeThinkingSteps = const [];
  List<ChatThinkingStepEntity> get activeThinkingSteps =>
      List.unmodifiable(_activeThinkingSteps);

  void _upsertThinkingStep(ChatThinkingStepEntity step) {
    final next = List<ChatThinkingStepEntity>.from(_activeThinkingSteps);
    final idx = next.indexWhere((s) => s.id == step.id);
    if (idx == -1) {
      next.add(step);
    } else {
      next[idx] = step;
    }
    _activeThinkingSteps = next;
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
    var sent = false;

    try {
      final aiMsg = await _chatUseCase.execute(
        message: trimmed,
        consultationId: _consultationId,
        painScale: _painScale,
        durationDays: _durationDays,
        screeningContext: _activeJourney?.toScreeningContextPayload(),
        mode: mode,
        deepenRound: deepenRound,
        clarificationAnswers: clarificationAnswers,
        onThinkingStep: (step) {
          if (contextGeneration == _patientContextGeneration) {
            _upsertThinkingStep(step);
          }
        },
      );
      if (contextGeneration != _patientContextGeneration) return false;
      _consultationId = aiMsg.consultationId;
      _invalidateSoapPreview();
      _chatMessages.add(aiMsg);
      sent = true;
      if (aiMsg.isEmergency) {
        _chatSessionIsEmergency = true;
        _chatEmergencyInstruction = aiMsg.emergencyInstruction;
      }
    } catch (e) {
      if (contextGeneration != _patientContextGeneration) return false;
      final messageText = e is ApiException
          ? e.message
          : 'Maaf, analisis keluhan belum selesai. Periksa koneksi internet lalu coba kirim kembali. Pesan Anda tetap ada di percakapan ini.';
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
  int _labAnalysisRequestId = 0;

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

  Future<void> analyzeLabReport({required String gender}) async {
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
        consultationId: consultationId,
      );
      if (requestId != _labAnalysisRequestId) return;
      _labResult = result;
      attachScanToJourney(
        tab: 'lab',
        label: result.summary,
        urgency: result.hasPanicValues ? 'urgent' : null,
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

  // DermaScan State
  File? _selectedSkinFile;
  File? get selectedSkinFile => _selectedSkinFile;
  SkinScanResultEntity? _skinResult;
  SkinScanResultEntity? get skinResult => _skinResult;
  bool _isScanningSkin = false;
  bool get isScanningSkin => _isScanningSkin;
  String? _skinErrorMessage;
  String? get skinErrorMessage => _skinErrorMessage;
  int _skinAnalysisRequestId = 0;

  void setSelectedSkinFile(File file) {
    _skinAnalysisRequestId++;
    _selectedSkinFile = file;
    _skinResult = null;
    _skinErrorMessage = null;
    _isScanningSkin = false;
    notifyListeners();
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
      );
      if (requestId != _skinAnalysisRequestId) return;
      _skinResult = result;
      attachScanToJourney(
        tab: 'derma',
        label: '${result.label} — ${result.recommendation}',
        urgency: result.riskCategory,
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

  // WoundScan State
  File? _selectedWoundFile;
  File? get selectedWoundFile => _selectedWoundFile;
  WoundScanResultEntity? _woundResult;
  WoundScanResultEntity? get woundResult => _woundResult;
  bool _isScanningWound = false;
  bool get isScanningWound => _isScanningWound;
  String? _woundErrorMessage;
  String? get woundErrorMessage => _woundErrorMessage;
  int _woundAnalysisRequestId = 0;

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
      );
      if (requestId != _woundAnalysisRequestId) return;
      _woundResult = result;
      attachScanToJourney(
        tab: 'wound',
        label: '${result.label} — ${result.recommendation}',
        urgency: result.emergencyLevel,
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

  // --- Feature 5: Radar Faskes & BPOM Medicine Directory ---
  RadarNearbyResultEntity? _radarResult;
  RadarNearbyResultEntity? get radarResult => _radarResult;
  bool _isLoadingRadar = false;
  bool get isLoadingRadar => _isLoadingRadar;
  String? _radarErrorMessage;
  String? get radarErrorMessage => _radarErrorMessage;
  int _radarRequestId = 0;

  // Medicine Catalog Search (FTS & Hybrid)
  String _medicineSearchQuery = '';
  String get medicineSearchQuery => _medicineSearchQuery;
  List<MedicineEntity> _searchedMedicines = [];
  List<MedicineEntity> get searchedMedicines =>
      List.unmodifiable(_searchedMedicines);
  bool _isSearchingMedicines = false;
  bool get isSearchingMedicines => _isSearchingMedicines;
  String? _medicineSearchErrorMessage;
  String? get medicineSearchErrorMessage => _medicineSearchErrorMessage;
  int _medicineSearchRequestId = 0;
  MedicineEntity? _selectedMedicineGuard;
  MedicineEntity? get selectedMedicineGuard => _selectedMedicineGuard;

  void selectMedicineForGuard(MedicineEntity? med) {
    _selectedMedicineGuard = med;
    notifyListeners();
  }

  UserLocation _userLocation = UserLocation.fallback;
  UserLocation get userLocation => _userLocation;

  Future<void> loadRadarNearby({
    double? lat,
    double? lng,
    String? locationLabel,
    bool isApproximate = false,
    bool forceCurrentLocation = false,
    double radiusKm = 5.0,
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
    double radiusKm = 5.0,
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
      _userLocation = currentLocation;
    }
    if (requestId != _radarRequestId) return;
    if (_userLocation.isFallback) {
      _userLocation = const UserLocation(
        -6.2088,
        106.8456,
        isFallback: true,
        isApproximate: true,
        label: 'DKI Jakarta (Pusat)',
      );
    }
    final result = await _radarUseCase.execute(
      latitude: _userLocation.latitude,
      longitude: _userLocation.longitude,
      radiusKm: radiusKm,
      facilityType: _normalizeFacilityType(facilityType),
    );
    if (requestId != _radarRequestId) return;
    _radarResult = result;
  }

  Future<void> searchRadarLocation(
    String query, {
    String? facilityType,
    double radiusKm = 5.0,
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
    if (query.trim().isEmpty) {
      _searchedMedicines = [];
      _medicineSearchErrorMessage = null;
      _isSearchingMedicines = false;
      notifyListeners();
      return;
    }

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

  // --- Feature 6: Permenkes No. 24/2022 SOAP RME & Surat Rujukan ---
  SoapRecordEntity? _soapRecord;
  SoapRecordEntity? get soapRecord => _soapRecord;
  bool _isLoadingSoap = false;
  bool get isLoadingSoap => _isLoadingSoap;
  String? _soapErrorMessage;
  String? get soapErrorMessage => _soapErrorMessage;
  List<SoapHistoryItemEntity> _soapHistoryItems = const [];
  List<SoapHistoryItemEntity> get soapHistoryItems =>
      List.unmodifiable(_soapHistoryItems);
  bool _isLoadingSoapHistory = false;
  bool get isLoadingSoapHistory => _isLoadingSoapHistory;
  String? _soapHistoryErrorMessage;
  String? get soapHistoryErrorMessage => _soapHistoryErrorMessage;
  bool get hasSoapSource =>
      _consultationId != null || _activeJourney?.hasContext == true;
  String? _exportedHtml;
  String? get exportedHtml => _exportedHtml;
  bool _isExportingSoap = false;
  bool get isExportingSoap => _isExportingSoap;
  int _soapPreviewRequestId = 0;
  int _soapExportRequestId = 0;

  void _invalidateSoapPreview() {
    _soapPreviewRequestId++;
    _soapExportRequestId++;
    _soapRecord = null;
    _isLoadingSoap = false;
    _soapErrorMessage = null;
    _exportedHtml = null;
    _isExportingSoap = false;
  }

  Future<void> loadSoapPreview() async {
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
      );
      if (requestId == _soapPreviewRequestId) _soapRecord = record;
    } catch (e) {
      if (requestId == _soapPreviewRequestId) {
        _soapErrorMessage = e.toString();
      }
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

  // --- Feature 8: Doctor Handshake (Zero-Login Ephemeral Handshake) ---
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

  // --- Feature 9: Guided Screening Cards & Doctor-Style Interview ---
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

  // --- Feature 7: Android Native Reminders & Adherence Sync ---
  List<ReminderEntity> _reminders = [];
  List<ReminderEntity> get reminders => List.unmodifiable(_reminders);
  bool _isLoadingReminders = false;
  bool get isLoadingReminders => _isLoadingReminders;
  String? _remindersLoadError;
  String? get remindersLoadError => _remindersLoadError;
  int _remindersLoadRequestId = 0;
  List<ReminderEntity> get activeReminders =>
      _reminders.where((r) => r.isActive).toList();
  bool _isSyncingReminders = false;
  bool get isSyncingReminders => _isSyncingReminders;

  List<AdherenceLogEntity> _adherenceLogs = [];
  List<AdherenceLogEntity> get adherenceLogs =>
      List.unmodifiable(_adherenceLogs);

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
    ReminderSource source = ReminderSource.manual,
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

  // --- Feature: Contact PPG Heart Rate State ---
  HeartRateResult? _latestHeartRate;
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

  String? _heartRateHistoryError;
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
