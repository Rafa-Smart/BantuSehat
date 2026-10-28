import 'dart:io';
import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../models/chat_message_model.dart';
import '../models/derma_model.dart';
import '../models/facility_model.dart';
import '../models/lab_report_model.dart';
import '../models/soap_model.dart';
import '../models/wound_model.dart';

class MedicalRepository {
  final ApiClient _apiClient;

  MedicalRepository({ApiClient? apiClient}) : _apiClient = apiClient ?? ApiClient();

  Future<ChatMessageModel> sendChatMessage({
    required String message,
    String? consultationId,
    String userId = 'guest-patient-01',
    int durationDays = 1,
    int painScale = 0,
  }) async {
    final payload = {
      'user_id': userId,
      'message': message,
      'consultation_id': consultationId,
      'duration_days': durationDays,
      'pain_scale': painScale,
    };

    final res = await _apiClient.post(ApiEndpoints.triageChat, body: payload);
    final rawCitations = res['citations'] as List<dynamic>? ?? [];
    final citationsList = rawCitations.map((c) {
      if (c is Map) {
        return '${c['source_title'] ?? ''} (${c['source_chapter'] ?? ''}, Hal. ${c['page_number'] ?? ''})';
      }
      return c.toString();
    }).toList();

    return ChatMessageModel(
      sender: 'ai',
      text: res['reply'] ?? '',
      urgency: res['urgency'] ?? 'green',
      isEmergency: res['is_emergency'] ?? false,
      citations: citationsList,
    );
  }

  Future<LabScanResultModel> uploadLabDocument({
    required File file,
    String userId = 'guest-patient-01',
    String gender = 'male',
  }) async {
    final res = await _apiClient.postMultipart(
      url: '${ApiEndpoints.baseUrl}/lab/upload-doc',
      file: file,
      fileField: 'file',
      fields: {
        'user_id': userId,
        'gender': gender,
      },
    );
    return LabScanResultModel.fromJson(res);
  }

  Future<SkinScanResultModel> uploadSkinLesion({
    required File file,
    String userId = 'guest-patient-01',
    String? notes,
  }) async {
    final res = await _apiClient.postMultipart(
      url: ApiEndpoints.skinAnalyze,
      file: file,
      fileField: 'file',
      fields: {
        'user_id': userId,
        if (notes != null) 'patient_notes': notes,
      },
    );
    return SkinScanResultModel.fromJson(res);
  }

  Future<WoundScanResultModel> uploadWoundImage({
    required File file,
    String userId = 'guest-patient-01',
    String? notes,
  }) async {
    final res = await _apiClient.postMultipart(
      url: ApiEndpoints.woundAnalyze,
      file: file,
      fileField: 'file',
      fields: {
        'user_id': userId,
        if (notes != null) 'patient_notes': notes,
      },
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
    final payload = {
      'latitude': latitude,
      'longitude': longitude,
      'radius_km': radiusKm,
      if (facilityType != null) 'facility_type': facilityType,
      if (medicineKeywords != null) 'medicine_keywords': medicineKeywords,
      'only_open_24h': onlyOpen24h,
      'only_emergency': onlyEmergency,
    };

    final res = await _apiClient.post(ApiEndpoints.radarNearby, body: payload);
    return RadarNearbyResultModel.fromJson(res);
  }

  Future<SoapRecordModel> getSoapPreview({
    String userId = 'guest-patient-01',
    String? consultationId,
    double? latitude,
    double? longitude,
  }) async {
    final payload = {
      'user_id': userId,
      if (consultationId != null) 'consultation_id': consultationId,
      if (latitude != null) 'patient_latitude': latitude,
      if (longitude != null) 'patient_longitude': longitude,
    };

    final res = await _apiClient.post(ApiEndpoints.soapPreview, body: payload);
    return SoapRecordModel.fromJson(res);
  }

  Future<Map<String, dynamic>> exportSoap({
    required String recordId,
    String format = 'html',
  }) async {
    final payload = {
      'record_id': recordId,
      'format': format,
    };

    final res = await _apiClient.post(ApiEndpoints.soapExport, body: payload);
    return Map<String, dynamic>.from(res);
  }
}
