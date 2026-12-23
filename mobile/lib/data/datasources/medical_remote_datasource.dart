import '../auth/supabase_auth_repository.dart';

import 'dart:io';

import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/entities/chat_result_context.dart';
import '../../domain/entities/soap_save_entities.dart';

class MedicalRemoteDataSource {
  final ApiClient _apiClient;
  ApiClient get apiClient => _apiClient;

  MedicalRemoteDataSource({ApiClient? apiClient})
    : _apiClient =
          apiClient ?? ApiClient(auth: SupabaseAuthRepository.instance);

  Future<Map<String, dynamic>> getAccountLabel() async {
    final response = await _apiClient.get(
      ApiEndpoints.accountLabel,
      authenticated: true,
    );
    if (response is Map<String, dynamic>) return response;
    throw const FormatException('Respons label akun tidak valid.');
  }

  Future<Map<String, dynamic>> updateAccountLabel(String label) async {
    final response = await _apiClient.put(
      ApiEndpoints.accountLabel,
      body: {'account_label': label},
      authenticated: true,
    );
    if (response is Map<String, dynamic>) return response;
    throw const FormatException('Respons label akun tidak valid.');
  }

  Future<Map<String, dynamic>> postChatMessage({
    required String message,
    String? consultationId,
    int? durationDays,
    int? painScale,
    Map<String, dynamic>? screeningContext,
    String? soapRecordId,
    List<String> soapGroupIds = const [],
    List<String> soapRecordIds = const [],
    SoapSources? resultSources,
    String mode = 'standard',
    int deepenRound = 0,
    List<Map<String, dynamic>> clarificationAnswers = const [],
    bool includeProfile = false,
  }) async {
    final payload = _buildChatPayload(
      message: message,
      consultationId: consultationId,
      durationDays: durationDays,
      painScale: painScale,
      screeningContext: screeningContext,
      soapRecordId: soapRecordId,
      soapGroupIds: soapGroupIds,
      soapRecordIds: soapRecordIds,
      resultSources: resultSources,
      mode: mode,
      deepenRound: deepenRound,
      clarificationAnswers: clarificationAnswers,
      includeProfile: includeProfile,
    );
    return await _apiClient.post(
      ApiEndpoints.triageChat,
      authenticated: true,
      body: payload,
      timeout: ApiClient.aiTimeoutDuration,
    );
  }

  Future<Map<String, dynamic>> postChatMessageStream({
    required String message,
    String? consultationId,
    int? durationDays,
    int? painScale,
    Map<String, dynamic>? screeningContext,
    String? soapRecordId,
    List<String> soapGroupIds = const [],
    List<String> soapRecordIds = const [],
    SoapSources? resultSources,
    String mode = 'standard',
    int deepenRound = 0,
    List<Map<String, dynamic>> clarificationAnswers = const [],
    bool includeProfile = false,
    required void Function(Map<String, dynamic> step) onStep,
  }) async {
    final payload = _buildChatPayload(
      message: message,
      consultationId: consultationId,
      durationDays: durationDays,
      painScale: painScale,
      screeningContext: screeningContext,
      soapRecordId: soapRecordId,
      soapGroupIds: soapGroupIds,
      soapRecordIds: soapRecordIds,
      resultSources: resultSources,
      mode: mode,
      deepenRound: deepenRound,
      clarificationAnswers: clarificationAnswers,
      includeProfile: includeProfile,
    );
    Map<String, dynamic>? finalData;
    String? streamError;
    final supported = await _apiClient.postNdjsonStream(
      '${ApiEndpoints.triageChat}/stream',
      authenticated: true,
      body: payload,
      timeout: ApiClient.aiTimeoutDuration,
      onEvent: (event) {
        final type = event['type'];
        if (type == 'step' && event['step'] is Map<String, dynamic>) {
          onStep(event['step'] as Map<String, dynamic>);
        } else if (type == 'final' && event['data'] is Map<String, dynamic>) {
          finalData = event['data'] as Map<String, dynamic>;
        } else if (type == 'error') {
          streamError =
              (event['detail'] ?? 'Layanan AI sementara tidak tersedia.')
                  .toString();
        }
      },
    );
    if (!supported) {
      return postChatMessage(
        message: message,
        consultationId: consultationId,
        durationDays: durationDays,
        painScale: painScale,
        screeningContext: screeningContext,
        soapRecordId: soapRecordId,
        soapGroupIds: soapGroupIds,
        soapRecordIds: soapRecordIds,
        resultSources: resultSources,
        mode: mode,
        deepenRound: deepenRound,
        clarificationAnswers: clarificationAnswers,
        includeProfile: includeProfile,
      );
    }
    if (streamError != null) {
      throw ApiException(streamError!);
    }
    if (finalData == null) {
      throw ApiException('Respons streaming selesai tanpa data akhir.');
    }
    return finalData!;
  }

  Map<String, dynamic> _buildChatPayload({
    required String message,
    String? consultationId,
    int? durationDays,
    int? painScale,
    Map<String, dynamic>? screeningContext,
    String? soapRecordId,
    List<String> soapGroupIds = const [],
    List<String> soapRecordIds = const [],
    SoapSources? resultSources,
    String mode = 'standard',
    int deepenRound = 0,
    List<Map<String, dynamic>> clarificationAnswers = const [],
    bool includeProfile = false,
  }) {
    final payload = <String, dynamic>{
      'message': message,
      'consultation_id': consultationId,
      'mode': mode,
      'deepen_round': deepenRound,
    };
    if (durationDays != null) payload['duration_days'] = durationDays;
    if (painScale != null) payload['pain_scale'] = painScale;
    if (screeningContext != null && screeningContext.isNotEmpty) {
      payload['screening_context'] = screeningContext;
    }
    if (soapRecordId != null && soapRecordId.isNotEmpty) {
      payload['soap_record_id'] = soapRecordId;
    }
    if (soapGroupIds.isNotEmpty) payload['soap_group_ids'] = soapGroupIds;
    if (soapRecordIds.isNotEmpty) payload['soap_record_ids'] = soapRecordIds;
    final results = normalizeChatResultSources(resultSources);
    if (results != null) payload['result_sources'] = results.toJson();
    if (clarificationAnswers.isNotEmpty) {
      payload['clarification_answers'] = clarificationAnswers;
    }
    if (includeProfile) payload['include_profile'] = true;
    return payload;
  }

  Future<Map<String, dynamic>> getLatestChatHistory() async {
    return await _apiClient.get(
      '${ApiEndpoints.triageChat}/history/latest',
      authenticated: true,
    );
  }

  Future<Map<String, dynamic>> getChatHistoryList() async {
    final response = await _apiClient.get(
      '${ApiEndpoints.triageChat}/history',
      authenticated: true,
    );
    if (response is Map<String, dynamic>) return response;
    throw const FormatException('Respons daftar riwayat chat tidak valid.');
  }

  Future<Map<String, dynamic>> getChatHistory(String consultationId) async {
    final response = await _apiClient.get(
      '${ApiEndpoints.triageChat}/history/$consultationId',
      authenticated: true,
    );
    if (response is Map<String, dynamic>) return response;
    throw const FormatException('Respons riwayat chat tidak valid.');
  }

  Future<Map<String, dynamic>> uploadLabDocument({
    required File file,
    required String gender,
    int? patientAgeYears,
    String? consultationId,
  }) async {
    final fields = <String, String>{'gender': gender};
    if (patientAgeYears != null) {
      fields['patient_age_years'] = patientAgeYears.toString();
    }
    if (consultationId != null) fields['consultation_id'] = consultationId;
    return await _apiClient.postMultipart(
      url: ApiEndpoints.labUploadDocument,
      file: file,
      fileField: 'file',
      fields: fields,
    );
  }

  Future<Map<String, dynamic>> uploadSkinLesion({
    required File file,
    String? notes,
    bool? evolvingSigns,
    String? consultationId,
    bool includeProfile = false,
  }) async {
    final fields = <String, String>{};
    fields['include_profile'] = includeProfile.toString();
    if (notes != null) fields['patient_notes'] = notes;
    if (consultationId != null) fields['consultation_id'] = consultationId;
    if (evolvingSigns != null) {
      fields['evolving_signs'] = evolvingSigns.toString();
    }

    return await _apiClient.postMultipart(
      url: ApiEndpoints.skinAnalyze,
      file: file,
      fileField: 'file',
      fields: fields,
    );
  }

  Future<Map<String, dynamic>> uploadWoundImage({
    required File file,
    String? notes,
    String? consultationId,
    bool includeProfile = false,
  }) async {
    final fields = <String, String>{};
    fields['include_profile'] = includeProfile.toString();
    if (notes != null) fields['patient_notes'] = notes;
    if (consultationId != null) fields['consultation_id'] = consultationId;

    return await _apiClient.postMultipart(
      url: ApiEndpoints.woundAnalyze,
      file: file,
      fileField: 'file',
      fields: fields,
    );
  }

  Future<List<dynamic>> getSkinHistory({int limit = 20}) async {
    final uri = Uri.parse(ApiEndpoints.skinHistory)
        .replace(queryParameters: {'limit': limit.toString()});
    final res = await _apiClient.get(uri.toString(), authenticated: true);
    return res is List ? res : const [];
  }

  Future<List<dynamic>> getWoundHistory({int limit = 20}) async {
    final uri = Uri.parse(ApiEndpoints.woundHistory)
        .replace(queryParameters: {'limit': limit.toString()});
    final res = await _apiClient.get(uri.toString(), authenticated: true);
    return res is List ? res : const [];
  }

  Future<Map<String, dynamic>> getNearbyFacilities({
    required double latitude,
    required double longitude,
    double radiusKm = 5.0,
    String? facilityType,
    List<String>? medicineKeywords,
    bool onlyOpen24h = false,
    bool onlyEmergency = false,
    String? nameQuery,
  }) async {
    final payload = <String, dynamic>{
      'latitude': latitude,
      'longitude': longitude,
      'radius_km': radiusKm,
      'only_open_24h': onlyOpen24h,
      'only_emergency': onlyEmergency,
    };
    if (facilityType != null) payload['facility_type'] = facilityType;
    if (nameQuery != null && nameQuery.isNotEmpty) {
      payload['name_query'] = nameQuery;
    }
    if (medicineKeywords != null) {
      payload['medicine_keywords'] = medicineKeywords;
    }

    return await _apiClient.post(
      ApiEndpoints.radarNearby,
      body: payload,
      authenticated: true,
    );
  }

  Future<Map<String, dynamic>> geocodeAddress(String query) async {
    final uri = Uri.parse(ApiEndpoints.radarGeocode)
        .replace(queryParameters: {'q': query});
    return await _apiClient.get(uri.toString(), authenticated: true);
  }

  Future<Map<String, dynamic>> searchMedicines({
    required String query,
    int limit = 10,
    String? drugClass,
  }) async {
    final queryParams = <String, String>{'q': query, 'limit': limit.toString()};
    if (drugClass != null) queryParams['drug_class'] = drugClass;

    final uri = Uri.parse(ApiEndpoints.pharmacySearch)
        .replace(queryParameters: queryParams);
    return await _apiClient.get(uri.toString(), authenticated: true);
  }

  Future<Map<String, dynamic>> recommendMedicines({
    required String question,
  }) async {
    return await _apiClient.post(
      ApiEndpoints.pharmacyRecommendations,
      authenticated: true,
      body: {'question': question},
      timeout: ApiClient.aiTimeoutDuration,
    );
  }

  Future<Map<String, dynamic>> getMedicineDetail({required String ref}) async {
    return await _apiClient.get(
      ApiEndpoints.pharmacyMedicineDetail(ref),
      authenticated: true,
    );
  }

  Future<Map<String, dynamic>> getSoapPreview({
    String? consultationId,
    double? latitude,
    double? longitude,
    String? manualNote,
  }) async {
    final payload = <String, dynamic>{};
    if (consultationId != null) payload['consultation_id'] = consultationId;
    if (manualNote != null) payload['manual_note'] = manualNote;
    if (latitude != null) payload['patient_latitude'] = latitude;
    if (longitude != null) payload['patient_longitude'] = longitude;

    return await _apiClient.post(
      ApiEndpoints.soapPreview,
      body: payload,
      authenticated: true,
      timeout: ApiClient.aiTimeoutDuration,
    );
  }

  Future<Map<String, dynamic>> getSoapHistory() async {
    return await _apiClient.get(ApiEndpoints.soapHistory, authenticated: true)
        as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> getSavedSoapRecord(String recordId) async {
    return await _apiClient.get(
      ApiEndpoints.soapHistoryRecord(recordId),
      authenticated: true,
    ) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> exportSoap({
    required String recordId,
    String format = 'html',
  }) async {
    final payload = {'record_id': recordId, 'format': format};
    return await _apiClient.post(
      ApiEndpoints.soapExport,
      body: payload,
      authenticated: true,
    );
  }

  Future<Map<String, dynamic>> syncReminders({
    required List<Map<String, dynamic>> reminders,
    required List<Map<String, dynamic>> adherenceLogs,
    String? lastSyncedAt,
  }) async {
    final payload = <String, dynamic>{
      'reminders': reminders,
      'adherence_logs': adherenceLogs,
    };
    if (lastSyncedAt != null) payload['last_synced_at'] = lastSyncedAt;

    return await _apiClient.post(
      ApiEndpoints.reminderSync,
      body: payload,
      authenticated: true,
    );
  }

  Future<Map<String, dynamic>> getNotificationStatus() async {
    return await _apiClient.get(
      ApiEndpoints.notificationStatus,
      authenticated: true,
    );
  }

  Future<Map<String, dynamic>> correctDose({
    required String reminderId,
    required String scheduledDate,
    required String scheduledTime,
  }) async {
    return await _apiClient.post(
      ApiEndpoints.reminderDoseCorrect,
      body: {
        'reminder_id': reminderId,
        'scheduled_date': scheduledDate,
        'scheduled_time': scheduledTime,
      },
      authenticated: true,
    );
  }
}
