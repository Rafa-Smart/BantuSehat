import 'dart:io';
import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';

class MedicalRemoteDataSource {
  final ApiClient _apiClient;

  MedicalRemoteDataSource({ApiClient? apiClient}) : _apiClient = apiClient ?? ApiClient();

  Future<Map<String, dynamic>> postChatMessage({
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
    return await _apiClient.post(ApiEndpoints.triageChat, body: payload);
  }

  Future<Map<String, dynamic>> uploadLabDocument({
    required File file,
    String userId = 'guest-patient-01',
    String gender = 'male',
  }) async {
    return await _apiClient.postMultipart(
      url: '${ApiEndpoints.baseUrl}/lab/upload-doc',
      file: file,
      fileField: 'file',
      fields: {
        'user_id': userId,
        'gender': gender,
      },
    );
  }

  Future<Map<String, dynamic>> uploadSkinLesion({
    required File file,
    String userId = 'guest-patient-01',
    String? notes,
  }) async {
    return await _apiClient.postMultipart(
      url: ApiEndpoints.skinAnalyze,
      file: file,
      fileField: 'file',
      fields: {
        'user_id': userId,
        if (notes != null) 'patient_notes': notes,
      },
    );
  }

  Future<Map<String, dynamic>> uploadWoundImage({
    required File file,
    String userId = 'guest-patient-01',
    String? notes,
  }) async {
    return await _apiClient.postMultipart(
      url: ApiEndpoints.woundAnalyze,
      file: file,
      fileField: 'file',
      fields: {
        'user_id': userId,
        if (notes != null) 'patient_notes': notes,
      },
    );
  }

  Future<Map<String, dynamic>> getNearbyFacilities({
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
    return await _apiClient.post(ApiEndpoints.radarNearby, body: payload);
  }

  Future<Map<String, dynamic>> searchMedicines({
    required String query,
    int limit = 10,
    String? drugClass,
  }) async {
    final queryParams = <String, String>{
      'q': query,
      'limit': limit.toString(),
      if (drugClass != null) 'drug_class': drugClass,
    };
    final uri = Uri.parse(ApiEndpoints.pharmacySearch).replace(queryParameters: queryParams);
    return await _apiClient.get(uri.toString());
  }

  Future<Map<String, dynamic>> getSoapPreview({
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
    return await _apiClient.post(ApiEndpoints.soapPreview, body: payload);
  }

  Future<Map<String, dynamic>> exportSoap({
    required String recordId,
    String format = 'html',
  }) async {
    final payload = {
      'record_id': recordId,
      'format': format,
    };
    return await _apiClient.post(ApiEndpoints.soapExport, body: payload);
  }
}
