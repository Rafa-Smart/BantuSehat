import '../auth/supabase_auth_repository.dart';

import 'dart:io';

import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../models/chat_message_model.dart';
import '../mappers/clinical_citation_mapper.dart';
import '../models/derma_model.dart';
import '../models/facility_model.dart';
import '../models/lab_report_model.dart';
import '../models/soap_model.dart';
import '../models/wound_model.dart';

class MedicalRepository {
  final ApiClient _apiClient;

  MedicalRepository({ApiClient? apiClient})
    : _apiClient =
          apiClient ?? ApiClient(auth: SupabaseAuthRepository.instance);

  Future<ChatMessageModel> sendChatMessage({
    required String message,
    String? consultationId,
    int? durationDays,
    int? painScale,
  }) async {
    final payload = <String, dynamic>{
      'message': message,
      'consultation_id': consultationId,
    };
    if (durationDays != null) payload['duration_days'] = durationDays;
    if (painScale != null) payload['pain_scale'] = painScale;

    final res = await _apiClient.post(
      ApiEndpoints.triageChat,
      body: payload,
      authenticated: true,
    );
    final rawCitations = res['citations'];
    if (rawCitations != null && rawCitations is! List) {
      throw const FormatException('Daftar sitasi chatbot tidak valid.');
    }
    final citationsList = (rawCitations as List? ?? [])
        .map(mapClinicalCitation)
        .map((citation) => citation.formatted)
        .toList(growable: false);
    final reply = res['reply'];
    final urgency = res['urgency'];
    final isEmergency = res['is_emergency'];
    if (reply is! String ||
        reply.trim().isEmpty ||
        urgency is! String ||
        isEmergency is! bool) {
      throw const FormatException(
        'Respons chatbot tidak lengkap atau tidak valid.',
      );
    }

    return ChatMessageModel(
      sender: 'ai',
      text: reply,
      urgency: urgency,
      isEmergency: isEmergency,
      citations: citationsList,
    );
  }

  Future<LabScanResultModel> uploadLabDocument({
    required File file,
    required String gender,
  }) async {
    final res = await _apiClient.postMultipart(
      url: ApiEndpoints.labUploadDocument,
      file: file,
      fileField: 'file',
      fields: {'gender': gender},
    );
    return LabScanResultModel.fromJson(res);
  }

  Future<SkinScanResultModel> uploadSkinLesion({
    required File file,
    String? notes,
    bool? evolvingSigns,
  }) async {
    final fields = <String, String>{};
    if (notes != null) fields['patient_notes'] = notes;
    if (evolvingSigns != null) {
      fields['evolving_signs'] = evolvingSigns.toString();
    }

    final res = await _apiClient.postMultipart(
      url: ApiEndpoints.skinAnalyze,
      file: file,
      fileField: 'file',
      fields: fields,
    );
    return SkinScanResultModel.fromJson(res);
  }

  Future<WoundScanResultModel> uploadWoundImage({
    required File file,
    String? notes,
  }) async {
    final fields = <String, String>{};
    if (notes != null) fields['patient_notes'] = notes;

    final res = await _apiClient.postMultipart(
      url: ApiEndpoints.woundAnalyze,
      file: file,
      fileField: 'file',
      fields: fields,
    );
    return WoundScanResultModel.fromJson(res);
  }

  Future<RadarNearbyResultModel> getNearbyFacilities({
    required double latitude,
    required double longitude,
    double radiusKm = 5.0,
    String? facilityType,
    List<String>? medicineKeywords,
    bool onlyOpen24h = false,
    bool onlyEmergency = false,
  }) async {
    final payload = <String, dynamic>{
      'latitude': latitude,
      'longitude': longitude,
      'radius_km': radiusKm,
      'only_open_24h': onlyOpen24h,
      'only_emergency': onlyEmergency,
    };
    if (facilityType != null) payload['facility_type'] = facilityType;
    if (medicineKeywords != null) {
      payload['medicine_keywords'] = medicineKeywords;
    }

    final res = await _apiClient.post(ApiEndpoints.radarNearby, body: payload);
    return RadarNearbyResultModel.fromJson(res);
  }

  Future<SoapRecordModel> getSoapPreview({
    String? consultationId,
    double? latitude,
    double? longitude,
  }) async {
    final payload = <String, dynamic>{};
    if (consultationId != null) payload['consultation_id'] = consultationId;
    if (latitude != null) payload['patient_latitude'] = latitude;
    if (longitude != null) payload['patient_longitude'] = longitude;

    final res = await _apiClient.post(
      ApiEndpoints.soapPreview,
      body: payload,
      timeout: ApiClient.aiTimeoutDuration,
      authenticated: true,
    );
    return SoapRecordModel.fromJson(res);
  }

  Future<Map<String, dynamic>> exportSoap({
    required String recordId,
    String format = 'html',
  }) async {
    final payload = {'record_id': recordId, 'format': format};

    final res = await _apiClient.post(
      ApiEndpoints.soapExport,
      body: payload,
      authenticated: true,
    );
    return Map<String, dynamic>.from(res);
  }
}
