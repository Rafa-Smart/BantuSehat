import 'dart:convert';

import '../../domain/entities/emergency_ice_profile_entity.dart';
import '../services/android_emergency_service.dart';

class LocalEmergencyDataSource {
  static EmergencyIceProfile _cachedProfile = const EmergencyIceProfile();

  final EmergencyIceProfile? initialProfile;
  final AndroidEmergencyService _service;

  const LocalEmergencyDataSource({
    this.initialProfile,
    AndroidEmergencyService? service,
  }) : _service = service ?? const AndroidEmergencyService();

  Future<EmergencyIceProfile> getProfile() async {
    if (initialProfile != null) {
      return initialProfile!;
    }
    final raw = await _service.getSavedIceProfileJson();
    if (raw != null && raw.isNotEmpty) {
      try {
        final decoded = jsonDecode(raw);
        if (decoded is Map<String, dynamic>) {
          _cachedProfile = EmergencyIceProfile.fromJson(decoded);
          return _cachedProfile;
        }
      } catch (_) {}
    }
    return _cachedProfile;
  }

  Future<void> saveProfile(EmergencyIceProfile profile) async {
    _cachedProfile = profile;
    try {
      final jsonStr = jsonEncode(profile.toJson());
      await _service.saveIceProfileJson(jsonStr);
    } catch (_) {}
  }
}
