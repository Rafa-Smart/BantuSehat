import '../entities/emergency_ice_profile_entity.dart';

abstract interface class IEmergencySosRepository {
  Future<EmergencyIceProfile> getProfile();

  Future<void> saveProfile(EmergencyIceProfile profile);

  Future<bool> dialEmergency119();
}
