import '../../domain/entities/emergency_ice_profile_entity.dart';

class LocalEmergencyDataSource {
  static EmergencyIceProfile _cachedProfile = const EmergencyIceProfile();

  final EmergencyIceProfile? initialProfile;

  const LocalEmergencyDataSource({this.initialProfile});

  Future<EmergencyIceProfile> getProfile() async {
    if (initialProfile != null) {
      return initialProfile!;
    }
    return _cachedProfile;
  }

  Future<void> saveProfile(EmergencyIceProfile profile) async {
    _cachedProfile = profile;
  }
}
