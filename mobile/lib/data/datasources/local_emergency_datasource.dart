import 'dart:convert';

import '../../domain/entities/emergency_ice_profile_entity.dart';
import '../services/android_emergency_service.dart';

class LocalEmergencyDataSource {
  final EmergencyIceProfile? initialProfile;
  final String? patientId;
  final AndroidEmergencyService _service;

  const LocalEmergencyDataSource({
    this.initialProfile,
    this.patientId,
    AndroidEmergencyService? service,
  }) : _service = service ?? const AndroidEmergencyService();

  Future<EmergencyIceProfile> getProfile() async {
    if (initialProfile != null) {
      return initialProfile!;
    }
    final raw = await _service.getSavedIceProfileJson(patientId);
    if (raw != null && raw.isNotEmpty) {
      try {
        final decoded = jsonDecode(raw);
        if (decoded is Map<String, dynamic>) {
          return EmergencyIceProfile.fromJson(decoded);
        }
      } catch (error) {
        throw StateError('Profil ICE tersimpan tidak dapat dibaca: $error');
      }
      throw StateError('Format profil ICE tersimpan tidak valid.');
    }
    return const EmergencyIceProfile();
  }

  Future<void> saveProfile(EmergencyIceProfile profile) async {
    try {
      final jsonStr = jsonEncode(profile.toJson());
      final saved = await _service.saveIceProfileJson(jsonStr, patientId);
      if (!saved) throw StateError('Penyimpanan aman profil ICE gagal.');
    } catch (error) {
      throw StateError('Profil ICE gagal disimpan: $error');
    }
  }
}
