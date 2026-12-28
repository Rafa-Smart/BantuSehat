import '../../data/services/journey_storage_repository_impl.dart';
import '../../data/repositories/soap_edit_repository_impl.dart';
import '../../domain/entities/soap_entity.dart';
import '../../presentation/controllers/soap_edit_controller.dart';
import '../../data/datasources/medical_remote_datasource.dart';
import '../../data/datasources/multi_account_vault.dart';
import '../../data/repositories/community_repository.dart';
import '../../core/network/api_client.dart';
import '../../data/repositories/chat_repository_impl.dart';
import '../../data/repositories/account_label_repository_impl.dart';
import '../../data/repositories/demo_scan_repository_impl.dart';
import '../../domain/repositories/i_demo_scan_repository.dart';
import '../../data/repositories/heart_rate_repository_impl.dart';
import '../../data/repositories/health_measurement_repository_impl.dart';
import '../../data/repositories/emergency_sos_repository_impl.dart';
import '../../data/repositories/lab_repository_impl.dart';
import '../../data/repositories/medical_profile_repository.dart';
import '../../data/repositories/medicine_recommendation_repository_impl.dart';
import '../../data/repositories/medicine_repository_impl.dart';
import '../../domain/usecases/recommend_medicines_usecase.dart';
import '../../data/repositories/radar_repository_impl.dart';
import '../../data/repositories/reminder_repository_impl.dart';
import '../../data/repositories/bundled_interview_evidence.dart';
import '../../data/repositories/screening_repository_impl.dart';
import '../../data/repositories/server_health_repository_impl.dart';
import '../../data/repositories/skin_repository_impl.dart';
import '../../data/repositories/soap_repository_impl.dart';
import '../../data/repositories/soap_group_repository_impl.dart';
import '../../data/repositories/soap_sharing_repository.dart';
import '../../data/repositories/shared_soap_repository_impl.dart';
import '../../domain/repositories/i_shared_soap_repository.dart';
import '../../data/repositories/sos_config_repository.dart';
import '../../data/repositories/wound_repository_impl.dart';
import '../../data/services/location_service.dart';
import '../../data/services/notification_center_service.dart';
import '../../data/services/ppg_camera_session.dart';
import '../../data/services/reminder_notification_service.dart';
import '../../domain/repositories/i_community_repository.dart';
import '../../domain/repositories/i_auth_repository.dart';
import '../../domain/repositories/i_account_label_repository.dart';
import '../../domain/repositories/i_heart_rate_repository.dart';
import '../../domain/repositories/i_health_measurement_repository.dart';
import '../../domain/repositories/i_emergency_sos_repository.dart';
import '../../domain/repositories/i_location_service.dart';
import '../../domain/repositories/i_multi_account_vault.dart';
import '../../domain/repositories/i_notification_center_repository.dart';
import '../../domain/repositories/i_reminder_notification_service.dart';
import '../../domain/repositories/i_reminder_repository.dart';
import '../../domain/repositories/i_interview_evidence_repository.dart';
import '../../domain/repositories/i_screening_repository.dart';
import '../../domain/repositories/i_server_health_repository.dart';
import '../../domain/repositories/i_skin_repository.dart';
import '../../domain/repositories/i_wound_repository.dart';
import '../../domain/usecases/analyze_lab_document_usecase.dart';
import '../../domain/usecases/analyze_skin_lesion_usecase.dart';
import '../../domain/usecases/analyze_wound_usecase.dart';
import '../../domain/repositories/i_scan_profile_preference_repository.dart';
import '../../domain/repositories/i_journey_storage_repository.dart';
import '../../data/repositories/scan_profile_preference_repository_impl.dart';
import '../../domain/usecases/conduct_clinical_chat_usecase.dart';
import '../../domain/usecases/export_soap_record_usecase.dart';
import '../../domain/usecases/delete_soap_notes_usecase.dart';
import '../../domain/usecases/manage_soap_groups_usecase.dart';
import '../../domain/usecases/find_nearby_facilities_usecase.dart';
import '../../domain/usecases/generate_soap_rme_usecase.dart';
import '../../domain/usecases/get_medicine_detail_usecase.dart';
import '../../domain/usecases/search_medicines_usecase.dart';
import '../../domain/services/crisis_sos_throttle.dart';
import '../../data/repositories/soap_save_repository_impl.dart';
import '../../domain/entities/soap_save_entities.dart';
import '../../data/services/file_share_service.dart';
import '../../domain/repositories/i_file_share_service.dart';
import '../../data/repositories/medical_profile_repository_impl.dart';
import '../../presentation/controllers/doctor_application_controller.dart';
import '../../presentation/controllers/medical_profile_wizard_controller.dart';
import '../../presentation/controllers/save_to_soap_controller.dart';
import '../../presentation/controllers/soap_document_controller.dart';
import '../../presentation/controllers/soap_groups_controller.dart';
import '../../presentation/controllers/scan_chat_handoff_controller.dart';
import '../../presentation/controllers/sos_countdown_controller.dart';

/// Composition Root for wiring concrete Data implementations to Domain contracts.
abstract final class ServiceLocator {
  /// Memetakan respons SOAP bersama (QR dokter) ke entitas yang sama dengan tampilan pasien; null bila tidak lengkap.
  static SoapRecordEntity? mapSharedSoapRecord(Map<String, dynamic> raw) {
    try {
      return SoapRepositoryImpl.mapSavedRecord(raw);
    } catch (_) {
      return null;
    }
  }

  static PpgCameraSession ppgCameraSession() => PpgCameraSession();

  static final IInterviewEvidenceRepository interviewEvidence =
      BundledInterviewEvidence();

  static ISharedSoapRepository sharedSoapRepository({IAuthRepository? auth}) =>
      SharedSoapRepositoryImpl(client: ApiClient(auth: auth));

  static ICommunityRepository communityRepository({
    IAuthRepository? auth,
    Future<String> Function()? accessTokenProvider,
  }) => CommunityRepository(
    client: ApiClient(auth: auth),
    accessToken: accessTokenProvider,
  );

  /// Auth sesi aplikasi yang sedang berjalan (didaftarkan `HealtyApp`). Dipakai
  /// bila pemanggil tidak meneruskan sumber data, supaya permintaan memakai
  /// token login yang sama, bukan singleton lain yang tidak punya sesi.
  static IAuthRepository? sessionAuth;

  static MedicalRemoteDataSource _resolveRemote(Object? remoteDataSource) {
    if (remoteDataSource is MedicalRemoteDataSource) {
      return remoteDataSource;
    }
    final auth = sessionAuth;
    if (auth != null) {
      return MedicalRemoteDataSource(apiClient: ApiClient(auth: auth));
    }
    return MedicalRemoteDataSource();
  }

  static IEmergencySosRepository emergencySosRepository({String? patientId}) =>
      EmergencySosRepositoryImpl(patientId: patientId);

  static IServerHealthRepository serverHealthRepository() =>
      const ServerHealthRepositoryImpl();

  static ILocationService locationService({bool preferPrecise = false}) =>
      LocationService(preferPrecise: preferPrecise);

  static IMultiAccountVault multiAccountVault() => MultiAccountVault();

  static IAccountLabelRepository accountLabelRepository([
    Object? remoteDataSource,
  ]) => AccountLabelRepositoryImpl(_resolveRemote(remoteDataSource));

  static IReminderNotificationService reminderNotificationService() =>
      const ReminderNotificationService();

  static ConductClinicalChatUseCase chatUseCase([Object? remoteDataSource]) =>
      ConductClinicalChatUseCase(
        ChatRepositoryImpl(_resolveRemote(remoteDataSource)),
      );

  static AnalyzeLabDocumentUseCase labUseCase([Object? remoteDataSource]) =>
      AnalyzeLabDocumentUseCase(
        LabRepositoryImpl(_resolveRemote(remoteDataSource)),
      );

  static ISkinRepository skinRepository([Object? remoteDataSource]) =>
      SkinRepositoryImpl(_resolveRemote(remoteDataSource));

  static AnalyzeSkinLesionUseCase skinUseCase([Object? remoteDataSource]) =>
      AnalyzeSkinLesionUseCase(skinRepository(remoteDataSource));

  static IWoundRepository woundRepository([Object? remoteDataSource]) =>
      WoundRepositoryImpl(_resolveRemote(remoteDataSource));

  static AnalyzeWoundUseCase woundUseCase([Object? remoteDataSource]) =>
      AnalyzeWoundUseCase(woundRepository(remoteDataSource));

  static FindNearbyFacilitiesUseCase radarUseCase([Object? remoteDataSource]) =>
      FindNearbyFacilitiesUseCase(
        RadarRepositoryImpl(_resolveRemote(remoteDataSource)),
      );

  static SearchMedicinesUseCase medicineUseCase([Object? remoteDataSource]) =>
      SearchMedicinesUseCase(
        MedicineRepositoryImpl(_resolveRemote(remoteDataSource)),
      );

  static RecommendMedicinesUseCase recommendMedicinesUseCase([
    Object? remoteDataSource,
  ]) => RecommendMedicinesUseCase(
    MedicineRecommendationRepositoryImpl(_resolveRemote(remoteDataSource)),
  );

  static GetMedicineDetailUseCase medicineDetailUseCase([
    Object? remoteDataSource,
  ]) => GetMedicineDetailUseCase(
    MedicineRepositoryImpl(_resolveRemote(remoteDataSource)),
  );

  static GenerateSoapRmeUseCase soapUseCase([Object? remoteDataSource]) =>
      GenerateSoapRmeUseCase(
        SoapRepositoryImpl(_resolveRemote(remoteDataSource)),
      );

  static ExportSoapRecordUseCase exportSoapUseCase([
    Object? remoteDataSource,
  ]) => ExportSoapRecordUseCase(
    SoapRepositoryImpl(_resolveRemote(remoteDataSource)),
  );

  static IReminderRepository reminderRepository({
    Object? remoteDataSource,
    required Future<String?> Function() currentPatientIdProvider,
  }) => ReminderRepositoryImpl(
    remoteDataSource: remoteDataSource is MedicalRemoteDataSource
        ? remoteDataSource
        : null,
    currentPatientIdProvider: currentPatientIdProvider,
  );

  static IScreeningRepository screeningRepository([Object? remoteDataSource]) =>
      ScreeningRepositoryImpl(
        apiClient: _resolveRemote(remoteDataSource).apiClient,
      );

  static IHeartRateRepository heartRateRepository([Object? remoteDataSource]) =>
      HeartRateRepositoryImpl(
        apiClient: _resolveRemote(remoteDataSource).apiClient,
      );

  static IHealthMeasurementRepository healthMeasurementRepository([
    Object? remoteDataSource,
  ]) => HealthMeasurementRepositoryImpl(
    apiClient: _resolveRemote(remoteDataSource).apiClient,
  );

  static INotificationCenterRepository notificationCenterRepository({
    String? Function()? accountIdProvider,
  }) => NotificationCenterService(accountIdProvider: accountIdProvider);

  static MedicalProfileRepository medicalProfileRepository({
    required IAuthRepository auth,
  }) => MedicalProfileRepository(ApiClient(auth: auth));

  static SoapSharingRepository soapSharingRepository({
    required IAuthRepository auth,
  }) => SoapSharingRepository(ApiClient(auth: auth));

  /// Controller grup catatan SOAP: use case validasi di atas repositori REST.
  static SoapGroupsController soapGroupsController({
    required IAuthRepository auth,
  }) {
    final repository = SoapGroupRepositoryImpl(ApiClient(auth: auth));
    return SoapGroupsController(
      useCase: ManageSoapGroupsUseCase(repository),
      deleteNotes: DeleteSoapNotesUseCase(repository),
    );
  }

  /// Edit isi catatan SOAP; [onUpdated] menerima catatan hasil server.
  static SoapEditController soapEditController({
    required IAuthRepository auth,
    required void Function(SoapRecordEntity) onUpdated,
  }) => SoapEditController(
    repository: SoapEditRepositoryImpl(ApiClient(auth: auth)),
    onUpdated: onUpdated,
  );

  static ISosConfigRepository sosConfigRepository([Object? remoteDataSource]) =>
      SosConfigRepository(
        apiClient: _resolveRemote(remoteDataSource).apiClient,
      );

  static IDemoScanRepository demoScanRepository() => DemoScanRepositoryImpl();

  static IScanProfilePreferenceRepository scanProfilePreferenceRepository() =>
      ScanProfilePreferenceRepositoryImpl();

  static IJourneyStorageRepository journeyStorageRepository() =>
      JourneyStorageRepositoryImpl();

  // --- Controller fitur paritas web (satu ChangeNotifier per fitur) ---
  static ScanChatHandoffController? _scanChatHandoffController;

  /// Satu instance per proses: rujukan scan→chat hidup di memori.
  static ScanChatHandoffController scanChatHandoffController() =>
      _scanChatHandoffController ??= ScanChatHandoffController();

  static CrisisSosThrottle? _crisisSosThrottle;

  /// Satu jendela 15 menit per proses untuk panel SOS otomatis dari chat krisis.
  static CrisisSosThrottle crisisSosThrottle() =>
      _crisisSosThrottle ??= CrisisSosThrottle();

  /// Controller baru per panel SOS (hitung mundur tidak dibagi antar panel).
  static SosCountdownController sosCountdownController({
    required String triggerSource,
  }) => SosCountdownController(
    repository: sosConfigRepository(),
    triggerSource: triggerSource,
    readLocation: () async {
      try {
        final location = await locationService().getCurrent();
        // Lokasi cadangan (bukan GPS nyata) tidak dikirim ke kontak darurat.
        if (location.isFallback) return (lat: null, lng: null, accuracy: null);
        return (
          lat: location.latitude,
          lng: location.longitude,
          accuracy: null,
        );
      } catch (_) {
        return (lat: null, lng: null, accuracy: null);
      }
    },
  );

  /// Controller baru per sheet "Simpan ke SOAP".
  static SaveToSoapController saveToSoapController({
    required SoapSources sources,
    Object? remoteDataSource,
    void Function(String recordId)? onSaved,
  }) {
    final apiClient = _resolveRemote(remoteDataSource).apiClient;
    return SaveToSoapController(
      repository: SoapSaveRepositoryImpl(apiClient),
      groupRepository: SoapGroupRepositoryImpl(apiClient),
      sources: sources,
      onSaved: onSaved,
    );
  }

  /// Penyedia berbagi berkas (teks/.ics) lewat menu berbagi Android.
  static IFileShareService fileShareService() => FileShareService();

  /// Bagikan dokumen SOAP (HTML) sebagai berkas lewat menu berbagi Android.
  static SoapDocumentController soapDocumentController([
    Object? remoteDataSource,
  ]) => SoapDocumentController(
    exportUseCase: exportSoapUseCase(remoteDataSource),
    share: FileShareService(),
  );

  /// Controller status & pengajuan ulang dokter (satu per dashboard dokter).
  static DoctorApplicationController doctorApplicationController({
    required ICommunityRepository repository,
    required Future<void> Function() reload,
  }) => DoctorApplicationController(
    applyProfile: repository.applyDoctor,
    applyCredentials: (specialty, license, professionType, legalName) =>
        repository.applyDoctor(
          specialty,
          license,
          professionType: professionType,
          legalName: legalName,
        ),
    uploadProof: repository.uploadDoctorProof,
    reload: reload,
  );

  /// Controller wizard profil medis (satu per tampilan wizard).
  static MedicalProfileWizardController medicalProfileWizardController({
    required IAuthRepository auth,
  }) => MedicalProfileWizardController(
    repository: MedicalProfileRepositoryImpl(ApiClient(auth: auth)),
  );
}
